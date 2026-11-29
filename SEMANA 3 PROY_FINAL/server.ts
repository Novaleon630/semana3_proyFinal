import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, recordProgressSnapshot, saveSimulationToDb } from './server/db.ts';
import {
  type CaseSlug,
  type ScenarioType,
  SCENARIO_PRESETS,
  runNumericalSimulation,
} from './server/numerical.ts';

const VALID_CASES = new Set<CaseSlug>(['detencion', 'deterioro', 'oscilaciones', 'sensores']);
const VALID_SCENARIOS = new Set<ScenarioType>(['NORMAL', 'ESTRES', 'MAL_CONDICIONADO']);

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

// ============================================================================
// API ROUTES
// ============================================================================

app.get('/api/overview', (_req, res) => {
  const cases = db
    .prepare('SELECT id, slug, nombre, modelo_version, ecuacion_principal, descripcion FROM caso_estudio ORDER BY id')
    .all() as {
    id: number;
    slug: CaseSlug;
    nombre: string;
    modelo_version: string;
    ecuacion_principal: string;
    descripcion: string;
  }[];

  const tasks = db
    .prepare(
      `SELECT t.*, c.slug AS caso_slug, c.nombre AS caso_nombre
       FROM tarea_semana t
       LEFT JOIN caso_estudio c ON t.caso_id = c.id
       ORDER BY t.semana ASC, t.codigo ASC`
    )
    .all() as {
    id: number;
    semana: number;
    codigo: string;
    titulo: string;
    criterio_rubrica: string;
    puntos: number;
    estado: 'pendiente' | 'en_progreso' | 'completado';
    progreso_pct: number;
    caso_id: number | null;
    caso_slug: string | null;
    caso_nombre: string | null;
    fecha_objetivo: string;
    actualizado_en: string;
    evidencia_nota: string;
  }[];

  const scenarioMatrix = db
    .prepare(
      `SELECT e.id AS escenario_id, c.slug AS caso_slug, c.nombre AS caso_nombre, e.tipo,
              COUNT(s.id) AS total_ejecuciones, MAX(s.fecha) AS ultima_fecha, MAX(s.id) AS ultima_simulacion_id
       FROM escenario e
       JOIN caso_estudio c ON e.caso_id = c.id
       LEFT JOIN simulacion s ON s.escenario_id = e.id
       GROUP BY e.id
       ORDER BY c.id, CASE e.tipo WHEN 'NORMAL' THEN 1 WHEN 'ESTRES' THEN 2 ELSE 3 END`
    )
    .all();

  const historyTimeline = db
    .prepare('SELECT * FROM progreso_historial ORDER BY fecha ASC, id ASC')
    .all();

  const totalPointsMax = tasks.reduce((sum, t) => sum + t.puntos, 0);
  const earnedPoints = Number(
    tasks.reduce((sum, t) => sum + (t.puntos * t.progreso_pct) / 100, 0).toFixed(2)
  );
  const completedCount = tasks.filter((t) => t.estado === 'completado').length;

  res.json({
    cases,
    tasks,
    scenarioMatrix,
    historyTimeline,
    summary: {
      totalTasks: tasks.length,
      completedTasks: completedCount,
      totalPointsMax,
      earnedPoints,
      currentWeek: 3,
      scenariosCompleted: (scenarioMatrix as { total_ejecuciones: number }[]).filter((m) => m.total_ejecuciones > 0).length,
      scenariosTotal: scenarioMatrix.length,
    },
  });
});

app.get('/api/tasks', (_req, res) => {
  const tasks = db
    .prepare(
      `SELECT t.*, c.slug AS caso_slug, c.nombre AS caso_nombre
       FROM tarea_semana t
       LEFT JOIN caso_estudio c ON t.caso_id = c.id
       ORDER BY t.semana ASC, t.codigo ASC`
    )
    .all();
  res.json({ tasks });
});

app.post('/api/tasks', (req, res) => {
  const { semana, titulo, criterio_rubrica, puntos, caso_slug, fecha_objetivo, evidencia_nota } = req.body || {};
  const weekNum = Number(semana);
  if (![1, 2, 3].includes(weekNum) || typeof titulo !== 'string' || titulo.trim().length < 3) {
    res.status(400).json({ error: 'Datos de tarea inválidos.' });
    return;
  }

  let casoId: number | null = null;
  if (typeof caso_slug === 'string' && VALID_CASES.has(caso_slug as CaseSlug)) {
    const cRow = db.prepare('SELECT id FROM caso_estudio WHERE slug = ?').get(caso_slug) as { id: number } | undefined;
    casoId = cRow?.id ?? null;
  }

  const countWeek = db.prepare('SELECT COUNT(*) AS cnt FROM tarea_semana WHERE semana = ?').get(weekNum) as { cnt: number };
  const codigo = `S${weekNum}-${String(countWeek.cnt + 1).padStart(2, '0')}`;
  const now = new Date().toISOString().slice(0, 19);

  const info = db
    .prepare(
      `INSERT INTO tarea_semana
        (semana, codigo, titulo, criterio_rubrica, puntos, estado, progreso_pct, caso_id, fecha_objetivo, actualizado_en, evidencia_nota)
       VALUES (?, ?, ?, ?, ?, 'pendiente', 0, ?, ?, ?, ?)`
    )
    .run(
      weekNum,
      codigo,
      titulo.trim(),
      typeof criterio_rubrica === 'string' && criterio_rubrica.trim() ? criterio_rubrica.trim() : 'Actividad complementaria Semana 3',
      Math.max(0, Math.min(5, Number(puntos) || 0.5)),
      casoId,
      typeof fecha_objetivo === 'string' && fecha_objetivo ? fecha_objetivo : '2026-11-30',
      now,
      typeof evidencia_nota === 'string' ? evidencia_nota.trim() : ''
    );

  recordProgressSnapshot();
  const created = db.prepare('SELECT * FROM tarea_semana WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ task: created });
});

app.patch('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID de tarea inválido.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM tarea_semana WHERE id = ?').get(id) as
    | { id: number; estado: string; progreso_pct: number; evidencia_nota: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Tarea no encontrada.' });
    return;
  }

  const { estado, progreso_pct, evidencia_nota } = req.body || {};
  let nextEstado = existing.estado;
  let nextPct = existing.progreso_pct;

  if (estado === 'pendiente' || estado === 'en_progreso' || estado === 'completado') {
    nextEstado = estado;
    if (progreso_pct === undefined) {
      nextPct = estado === 'completado' ? 100 : estado === 'pendiente' ? 0 : Math.max(10, Math.min(90, existing.progreso_pct || 50));
    }
  }
  if (progreso_pct !== undefined) {
    const numPct = Math.max(0, Math.min(100, Math.round(Number(progreso_pct))));
    if (Number.isFinite(numPct)) {
      nextPct = numPct;
      if (numPct === 100) nextEstado = 'completado';
      else if (numPct === 0) nextEstado = 'pendiente';
      else nextEstado = 'en_progreso';
    }
  }

  const nextNote = typeof evidencia_nota === 'string' ? evidencia_nota : existing.evidencia_nota;
  const now = new Date().toISOString().slice(0, 19);

  db.prepare(
    'UPDATE tarea_semana SET estado = ?, progreso_pct = ?, evidencia_nota = ?, actualizado_en = ? WHERE id = ?'
  ).run(nextEstado, nextPct, nextNote, now, id);

  recordProgressSnapshot();
  const updated = db
    .prepare(
      `SELECT t.*, c.slug AS caso_slug, c.nombre AS caso_nombre
       FROM tarea_semana t
       LEFT JOIN caso_estudio c ON t.caso_id = c.id
       WHERE t.id = ?`
    )
    .get(id);
  res.json({ task: updated });
});

app.get('/api/presets', (_req, res) => {
  res.json({ presets: SCENARIO_PRESETS });
});

app.post('/api/simulate', (req, res) => {
  const { caseSlug, scenario, params, save, usuarioEquipo, nota } = req.body || {};
  if (!VALID_CASES.has(caseSlug) || !VALID_SCENARIOS.has(scenario)) {
    res.status(400).json({ error: 'Caso de estudio o escenario inválido.' });
    return;
  }

  const sanitizedParams: Record<string, number | string> = {};
  if (params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        sanitizedParams[k] = v;
      } else if (typeof v === 'string') {
        const asNum = Number(v);
        sanitizedParams[k] = v !== '' && Number.isFinite(asNum) ? asNum : v;
      }
    }
  }

  const output = runNumericalSimulation(caseSlug as CaseSlug, scenario as ScenarioType, sanitizedParams);

  let savedId: number | null = null;
  if (save !== false) {
    const escRow = db
      .prepare(
        `SELECT e.id
         FROM escenario e
         JOIN caso_estudio c ON e.caso_id = c.id
         WHERE c.slug = ? AND e.tipo = ?`
      )
      .get(caseSlug, scenario) as { id: number } | undefined;

    if (escRow) {
      savedId = saveSimulationToDb(
        escRow.id,
        output,
        typeof usuarioEquipo === 'string' && usuarioEquipo.trim() ? usuarioEquipo.trim() : 'Equipo SIMTELE-RISK',
        typeof nota === 'string' ? nota.trim() : ''
      );
      recordProgressSnapshot();
    }
  }

  res.json({ simulacionId: savedId, result: output });
});

app.get('/api/simulations', (req, res) => {
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const caseFilter = typeof req.query.caseSlug === 'string' ? req.query.caseSlug : '';
  const scenarioFilter = typeof req.query.scenario === 'string' ? req.query.scenario : '';

  const rows = db
    .prepare(
      `SELECT s.id, s.fecha, s.usuario_equipo, s.estado, s.parametros_usados_json, s.nota,
              e.tipo AS escenario_tipo, c.slug AS caso_slug, c.nombre AS caso_nombre,
              COUNT(em.id) AS num_metodos,
              SUM(em.convergio) AS metodos_convergieron
       FROM simulacion s
       JOIN escenario e ON s.escenario_id = e.id
       JOIN caso_estudio c ON e.caso_id = c.id
       LEFT JOIN ejecucion_metodo em ON em.simulacion_id = s.id
       GROUP BY s.id
       ORDER BY s.id DESC`
    )
    .all() as {
    id: number;
    fecha: string;
    usuario_equipo: string;
    estado: string;
    parametros_usados_json: string;
    nota: string;
    escenario_tipo: ScenarioType;
    caso_slug: CaseSlug;
    caso_nombre: string;
    num_metodos: number;
    metodos_convergieron: number;
  }[];

  const filtered = rows.filter((r) => {
    if (caseFilter && r.caso_slug !== caseFilter) return false;
    if (scenarioFilter && r.escenario_tipo !== scenarioFilter) return false;
    if (search) {
      const hay = `${r.caso_nombre} ${r.escenario_tipo} ${r.nota} ${r.usuario_equipo} #${r.id}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  res.json({ simulations: filtered });
});

app.get('/api/simulations/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }

  const sim = db
    .prepare(
      `SELECT s.*, e.tipo AS escenario_tipo, e.fuente_datos, c.slug AS caso_slug, c.nombre AS caso_nombre
       FROM simulacion s
       JOIN escenario e ON s.escenario_id = e.id
       JOIN caso_estudio c ON e.caso_id = c.id
       WHERE s.id = ?`
    )
    .get(id) as
    | {
        id: number;
        escenario_id: number;
        fecha: string;
        usuario_equipo: string;
        estado: string;
        parametros_usados_json: string;
        nota: string;
        escenario_tipo: ScenarioType;
        fuente_datos: string;
        caso_slug: CaseSlug;
        caso_nombre: string;
      }
    | undefined;

  if (!sim) {
    res.status(404).json({ error: 'Simulación no encontrada.' });
    return;
  }

  const ejecucionesDb = db
    .prepare(
      `SELECT em.*, rr.referencia, rr.valor_json, rr.metrica_error_json, rr.conclusion_numerica, rr.conclusion_problema
       FROM ejecucion_metodo em
       LEFT JOIN resultado_resumen rr ON rr.ejecucion_id = em.id
       WHERE em.simulacion_id = ?
       ORDER BY em.id ASC`
    )
    .all(id) as {
    id: number;
    familia: string;
    metodo: string;
    tolerancia: number;
    paso: number;
    max_iter: number;
    convergio: number;
    tiempo_ms: number;
    numero_condicion: number | null;
    referencia: string;
    valor_json: string;
    metrica_error_json: string;
    conclusion_numerica: string;
    conclusion_problema: string;
  }[];

  const getIters = db.prepare(
    'SELECT numero, aproximacion_json, residual, error_abs, error_rel FROM iteracion_resultado WHERE ejecucion_id = ? ORDER BY numero ASC'
  );

  const storedMethods = ejecucionesDb.map((em) => ({
    ...em,
    convergio: Boolean(em.convergio),
    valorFinal: JSON.parse(em.valor_json || '{}'),
    metricas: JSON.parse(em.metrica_error_json || '{}'),
    iteraciones: (getIters.all(em.id) as {
      numero: number;
      aproximacion_json: string;
      residual: number | null;
      error_abs: number | null;
      error_rel: number | null;
    }[]).map((it) => ({
      numero: it.numero,
      aproximacion: JSON.parse(it.aproximacion_json),
      residual: it.residual,
      errorAbs: it.error_abs,
      errorRel: it.error_rel,
    })),
  }));

  // Reconstrucción visual determinista con los parámetros guardados para mostrar gráficos
  const parsedParams = JSON.parse(sim.parametros_usados_json);
  const recomputed = runNumericalSimulation(sim.caso_slug, sim.escenario_tipo, parsedParams);

  res.json({
    simulation: {
      ...sim,
      parametros: parsedParams,
      storedMethods,
      recomputed,
    },
  });
});

app.post('/api/simulations/:id/rerun', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }

  const sim = db
    .prepare(
      `SELECT s.*, e.tipo AS escenario_tipo, c.slug AS caso_slug
       FROM simulacion s
       JOIN escenario e ON s.escenario_id = e.id
       JOIN caso_estudio c ON e.caso_id = c.id
       WHERE s.id = ?`
    )
    .get(id) as
    | { id: number; escenario_id: number; parametros_usados_json: string; escenario_tipo: ScenarioType; caso_slug: CaseSlug }
    | undefined;

  if (!sim) {
    res.status(404).json({ error: 'Simulación no encontrada.' });
    return;
  }

  const savedParams = JSON.parse(sim.parametros_usados_json);
  const recomputed = runNumericalSimulation(sim.caso_slug, sim.escenario_tipo, savedParams);

  const storedSummary = db
    .prepare(
      `SELECT em.metodo, rr.metrica_error_json
       FROM ejecucion_metodo em
       JOIN resultado_resumen rr ON rr.ejecucion_id = em.id
       WHERE em.simulacion_id = ?
       ORDER BY em.id ASC`
    )
    .all(id) as { metodo: string; metrica_error_json: string }[];

  const comparisons = recomputed.ejecuciones.map((ej, idx) => {
    const prev = storedSummary[idx];
    const prevMetric = prev ? JSON.parse(prev.metrica_error_json) : null;
    const prevErr = prevMetric?.errorAbs ?? null;
    const currErr = ej.errorAbs ?? null;
    const diff = prevErr !== null && currErr !== null ? Math.abs(prevErr - currErr) : 0;
    return {
      metodo: ej.metodo,
      errorGuardado: prevErr,
      errorRelanzado: currErr,
      diferencia: diff,
      coincideTolerancia: diff <= 1e-10,
    };
  });

  res.json({
    simulacionIdOriginal: id,
    coincideGlobal: comparisons.every((c) => c.coincideTolerancia),
    toleranciaVerificada: 1e-10,
    comparisons,
    recomputed,
  });
});

app.get('/api/schema', (_req, res) => {
  const sql = fs.readFileSync(path.resolve(process.cwd(), 'server', 'schema.sql'), 'utf-8');
  const tables = [
    'caso_estudio',
    'escenario',
    'simulacion',
    'ejecucion_metodo',
    'iteracion_resultado',
    'resultado_resumen',
    'tarea_semana',
    'progreso_historial',
  ];
  const counts: Record<string, number> = {};
  for (const tbl of tables) {
    const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get() as { cnt: number };
    counts[tbl] = row.cnt;
  }
  res.json({ sql, counts });
});

// ============================================================================
// SERVER BOOTSTRAP (Vite Middleware in Dev / Static dist in Prod)
// ============================================================================
async function startServer() {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIMTELE-RISK server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
