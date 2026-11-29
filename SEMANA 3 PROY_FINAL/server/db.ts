import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  type CaseSlug,
  type ScenarioType,
  type SimulationOutput,
  SCENARIO_PRESETS,
  runNumericalSimulation,
} from './numerical.ts';

const DB_PATH = path.resolve(process.cwd(), 'simtele_risk.db');
const SCHEMA_PATH = path.resolve(process.cwd(), 'server', 'schema.sql');

export const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schemaSql);

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM caso_estudio').get() as { cnt: number };
  if (countRow.cnt === 0) {
    seedInitialData();
  }
}

function seedInitialData(): void {
  const cases: {
    slug: CaseSlug;
    nombre: string;
    modelo_version: string;
    ecuacion_principal: string;
    descripcion: string;
  }[] = [
    {
      slug: 'detencion',
      nombre: 'Módulo 1 · Detención de emergencia de cabinas',
      modelo_version: 'v1.0-EDO-Int-Raiz',
      ecuacion_principal: 'dx/dt = v, dv/dt = -(a + k_d·v) para t ≥ t_r',
      descripcion:
        'Análisis de tiempo y distancia de detención frente a cambios de velocidad inicial, retardo de reacción y desaceleración.',
    },
    {
      slug: 'deterioro',
      nombre: 'Módulo 2 · Deterioro mecánico y mantenimiento',
      modelo_version: 'v1.0-Lin-Raiz',
      ecuacion_principal: 'D(t) = D₀ + αt + βt² = D_umbral ; A·x* = b (SPD)',
      descripcion:
        'Estimación de tiempo hasta umbral de inspección y calibración mediante sistemas lineales SPD (Jacobi, Gauss-Seidel, LU, Gradiente Conjugado).',
    },
    {
      slug: 'oscilaciones',
      nombre: 'Módulo 3 · Oscilaciones por viento',
      modelo_version: 'v1.0-EDO2-Int',
      ecuacion_principal: 'm·x\'\'(t) + c·x\'(t) + k·x(t) = F₀·sin(ω_f·t)',
      descripcion:
        'Respuesta oscilatoria subamortiguada y forzada de cabina ante ráfagas de viento, integración de energía acumulada y estabilidad RK2 vs RK4.',
    },
    {
      slug: 'sensores',
      nombre: 'Módulo 4 · Reconstrucción de señales de sensores',
      modelo_version: 'v1.0-Interp-Raiz',
      ecuacion_principal: 'P_n(t) vs S_3(t) sobre nodos con ruido σ',
      descripcion:
        'Recuperación de registros faltantes mediante Lagrange, Newton por diferencias divididas y Splines cúbicos naturales con validación en puntos ocultados.',
    },
  ];

  const insertCase = db.prepare(
    'INSERT INTO caso_estudio (slug, nombre, modelo_version, ecuacion_principal, descripcion) VALUES (?, ?, ?, ?, ?)'
  );
  const insertScenario = db.prepare(
    'INSERT INTO escenario (caso_id, tipo, parametros_json, fuente_datos, descripcion) VALUES (?, ?, ?, ?, ?)'
  );

  const caseIdBySlug: Record<string, number> = {};
  const scenarioIdMap: Record<string, number> = {};

  for (const c of cases) {
    const res = insertCase.run(c.slug, c.nombre, c.modelo_version, c.ecuacion_principal, c.descripcion);
    const caseId = Number(res.lastInsertRowid);
    caseIdBySlug[c.slug] = caseId;

    const types: ScenarioType[] = ['NORMAL', 'ESTRES', 'MAL_CONDICIONADO'];
    for (const tipo of types) {
      const preset = SCENARIO_PRESETS[c.slug][tipo];
      const scRes = insertScenario.run(
        caseId,
        tipo,
        JSON.stringify(preset.params),
        preset.fuente,
        preset.descripcion
      );
      scenarioIdMap[`${c.slug}:${tipo}`] = Number(scRes.lastInsertRowid);
    }
  }

  // Tareas de Semana 1, Semana 2 y Semana 3 alineadas a la rúbrica oficial (25 pts)
  const tasks: {
    semana: number;
    codigo: string;
    titulo: string;
    criterio_rubrica: string;
    puntos: number;
    estado: 'pendiente' | 'en_progreso' | 'completado';
    progreso_pct: number;
    caso_slug: CaseSlug | null;
    fecha_objetivo: string;
    actualizado_en: string;
    evidencia_nota: string;
  }[] = [
    // SEMANA 1 (6 pts)
    {
      semana: 1,
      codigo: 'S1-01',
      titulo: 'Planteamiento matemático de los 4 casos y supuestos',
      criterio_rubrica: 'Modelos integrados de los cuatro casos y supuestos',
      puntos: 2.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: null,
      fecha_objetivo: '2026-11-14',
      actualizado_en: '2026-11-14T18:30:00',
      evidencia_nota: 'Variables, unidades, ecuaciones y condiciones iniciales documentadas.',
    },
    {
      semana: 1,
      codigo: 'S1-02',
      titulo: 'Teoría de errores transversal y sistemas lineales SPD (Jacobi, GS, LU, GC)',
      criterio_rubrica: 'Teoría de errores transversal y sistemas lineales',
      puntos: 3.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: 'deterioro',
      fecha_objetivo: '2026-11-15',
      actualizado_en: '2026-11-15T20:10:00',
      evidencia_nota: 'Verificado con matriz SPD conocida Ax*=b y métricas de residual.',
    },
    {
      semana: 1,
      codigo: 'S1-03',
      titulo: 'Prototipo web inicial, DER relacional y repositorio GitHub',
      criterio_rubrica: 'Aplicación web, DER, guardado y recuperación',
      puntos: 1.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: null,
      fecha_objetivo: '2026-11-16',
      actualizado_en: '2026-11-16T19:00:00',
      evidencia_nota: 'Esquema de 6 tablas base + README inicial en repositorio.',
    },
    // SEMANA 2 (9 pts)
    {
      semana: 2,
      codigo: 'S2-01',
      titulo: 'Implementación de Raíces (Bisección, Newton-Raphson, Secante) e Integración (Trapecio, Simpson, Romberg)',
      criterio_rubrica: 'Interpolación, raíces, integración y EDO implementados',
      puntos: 2.5,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: 'detencion',
      fecha_objetivo: '2026-11-20',
      actualizado_en: '2026-11-20T17:45:00',
      evidencia_nota: 'Pruebas analíticas en detención de emergencia y deterioro.',
    },
    {
      semana: 2,
      codigo: 'S2-02',
      titulo: 'Implementación de EDO (RK2 Heun y RK4) e Interpolación (Lagrange, Newton, Splines)',
      criterio_rubrica: 'Interpolación, raíces, integración y EDO implementados',
      puntos: 2.5,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: 'oscilaciones',
      fecha_objetivo: '2026-11-21',
      actualizado_en: '2026-11-21T21:15:00',
      evidencia_nota: 'Curvas superpuestas y puntos ocultados validados en Módulo 3 y 4.',
    },
    {
      semana: 2,
      codigo: 'S2-03',
      titulo: 'Ejecución de escenarios NORMAL + primeras pruebas ESTRÉS y MAL CONDICIONADO',
      criterio_rubrica: 'Escenarios 3 × 4, tablas, gráficos y comparación/validación',
      puntos: 2.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: 'sensores',
      fecha_objetivo: '2026-11-22',
      actualizado_en: '2026-11-22T18:20:00',
      evidencia_nota: 'Tablas de iteraciones y 2 gráficos por módulo integrados.',
    },
    {
      semana: 2,
      codigo: 'S2-04',
      titulo: 'Persistencia SQLite funcional y prueba de recuperación de simulación histórica',
      criterio_rubrica: 'Aplicación web, DER, guardado y recuperación',
      puntos: 2.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: null,
      fecha_objetivo: '2026-11-23',
      actualizado_en: '2026-11-23T19:40:00',
      evidencia_nota: 'Guardado completo en simtele_risk.db con recarga verificada.',
    },
    // SEMANA 3 (10 pts - En curso actualmente!)
    {
      semana: 3,
      codigo: 'S3-01',
      titulo: 'Validar matriz completa 3 × 4 (Módulos 1 y 2 en los 3 escenarios)',
      criterio_rubrica: 'Escenarios 3 × 4, tablas, gráficos y comparación/validación',
      puntos: 2.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: 'detencion',
      fecha_objetivo: '2026-11-26',
      actualizado_en: '2026-11-26T16:10:00',
      evidencia_nota: 'Módulo 1 y 2 ejecutados con contraste analítico y κ(A) documentado.',
    },
    {
      semana: 3,
      codigo: 'S3-02',
      titulo: 'Completar escenarios MAL_CONDICIONADO en Oscilaciones y Sensores + tablas de refinamiento',
      criterio_rubrica: 'Escenarios 3 × 4, tablas, gráficos y comparación/validación',
      puntos: 2.0,
      estado: 'en_progreso',
      progreso_pct: 60,
      caso_slug: 'oscilaciones',
      fecha_objetivo: '2026-11-28',
      actualizado_en: '2026-11-28T14:20:00',
      evidencia_nota: 'Falta ejecutar y guardar última corrida mal condicionada de Sensores/Oscilaciones.',
    },
    {
      semana: 3,
      codigo: 'S3-03',
      titulo: 'Redactar conclusiones dobles (numérica + problema) en los 4 módulos y síntesis global',
      criterio_rubrica: 'Análisis y conclusiones de métodos + problemas resueltos',
      puntos: 3.0,
      estado: 'en_progreso',
      progreso_pct: 70,
      caso_slug: 'sensores',
      fecha_objetivo: '2026-11-29',
      actualizado_en: '2026-11-28T15:00:00',
      evidencia_nota: 'Conclusiones separadas integradas en el simulador; falta revisión final del informe.',
    },
    {
      semana: 3,
      codigo: 'S3-04',
      titulo: 'Prueba obligatoria de persistencia: ejecutar → guardar → recargar → relanzar',
      criterio_rubrica: 'Aplicación web, DER, guardado y recuperación',
      puntos: 1.0,
      estado: 'completado',
      progreso_pct: 100,
      caso_slug: null,
      fecha_objetivo: '2026-11-27',
      actualizado_en: '2026-11-27T19:00:00',
      evidencia_nota: 'Botón de relanzamiento y verificación de tolerancia habilitado en Historial.',
    },
    {
      semana: 3,
      codigo: 'S3-05',
      titulo: 'Video demostrativo ≤ 3 min, repositorio GitHub final y ensayo de defensa presencial',
      criterio_rubrica: 'GitHub, video y defensa de todos los integrantes',
      puntos: 2.0,
      estado: 'pendiente',
      progreso_pct: 25,
      caso_slug: null,
      fecha_objetivo: '2026-11-30',
      actualizado_en: '2026-11-28T11:30:00',
      evidencia_nota: 'Guion de recorrido por los 4 módulos listo; pendiente grabación y entrega.',
    },
  ];

  const insertTask = db.prepare(`
    INSERT INTO tarea_semana
      (semana, codigo, titulo, criterio_rubrica, puntos, estado, progreso_pct, caso_id, fecha_objetivo, actualizado_en, evidencia_nota)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const t of tasks) {
    insertTask.run(
      t.semana,
      t.codigo,
      t.titulo,
      t.criterio_rubrica,
      t.puntos,
      t.estado,
      t.progreso_pct,
      t.caso_slug ? caseIdBySlug[t.caso_slug] : null,
      t.fecha_objetivo,
      t.actualizado_en,
      t.evidencia_nota
    );
  }

  // Sembrar 9 simulaciones iniciales en SQLite (dejando 3 para que el estudiante complete o relance)
  const initialRuns: { slug: CaseSlug; scenario: ScenarioType; fecha: string; nota: string }[] = [
    { slug: 'detencion', scenario: 'NORMAL', fecha: '2026-11-20T16:10:00', nota: 'Validación analítica base v0=6 m/s' },
    { slug: 'detencion', scenario: 'ESTRES', fecha: '2026-11-22T11:20:00', nota: 'Frenado con retardo tr=0.8s y fricción kd=0.08' },
    { slug: 'detencion', scenario: 'MAL_CONDICIONADO', fecha: '2026-11-26T15:40:00', nota: 'Paso grueso h=0.85s y baja desaceleración' },
    { slug: 'deterioro', scenario: 'NORMAL', fecha: '2026-11-18T14:00:00', nota: 'Matriz SPD κ≈4 y raíz cuadrática suave' },
    { slug: 'deterioro', scenario: 'ESTRES', fecha: '2026-11-22T15:05:00', nota: 'Desgaste acelerado sin mantenimiento preventivo' },
    { slug: 'deterioro', scenario: 'MAL_CONDICIONADO', fecha: '2026-11-26T16:05:00', nota: 'Evidencia cuantitativa κ(A)≈8500 y derivada pequeña' },
    { slug: 'oscilaciones', scenario: 'NORMAL', fecha: '2026-11-21T18:30:00', nota: 'Vibración libre subamortiguada F0=0 vs analítica' },
    { slug: 'oscilaciones', scenario: 'ESTRES', fecha: '2026-11-23T10:15:00', nota: 'Excitación periódica cercana a frecuencia natural' },
    { slug: 'sensores', scenario: 'NORMAL', fecha: '2026-11-21T20:00:00', nota: 'Reconstrucción sin(t) con 3 puntos ocultados' },
    { slug: 'sensores', scenario: 'ESTRES', fecha: '2026-11-23T12:45:00', nota: 'Señal exponencial amortiguada con ruido σ=0.045' },
  ];

  for (const run of initialRuns) {
    const out = runNumericalSimulation(run.slug, run.scenario);
    saveSimulationToDb(
      scenarioIdMap[`${run.slug}:${run.scenario}`],
      out,
      'Equipo SIMTELE-RISK',
      run.nota,
      run.fecha
    );
  }

  // Historial temporal de progreso semanal (para gráfica interactiva de evolución S1 -> S2 -> S3)
  const insertHist = db.prepare(`
    INSERT INTO progreso_historial (fecha, semana, tareas_completadas, tareas_totales, puntos_acumulados, escenarios_validados)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const histRows = [
    ['2026-11-12', 1, 1, 12, 2.0, 1],
    ['2026-11-14', 1, 2, 12, 5.0, 2],
    ['2026-11-16', 1, 3, 12, 6.0, 3],
    ['2026-11-19', 2, 5, 12, 11.0, 5],
    ['2026-11-21', 2, 6, 12, 13.0, 7],
    ['2026-11-23', 2, 7, 12, 15.0, 8],
    ['2026-11-26', 3, 9, 12, 18.0, 10],
    ['2026-11-28', 3, 9, 12, 21.8, 10],
  ];
  for (const hr of histRows) {
    insertHist.run(...hr);
  }
}

export function saveSimulationToDb(
  scenarioId: number,
  output: SimulationOutput,
  usuarioEquipo = 'Equipo SIMTELE-RISK',
  nota = '',
  customDate?: string
): number {
  const fecha = customDate ?? new Date().toISOString().slice(0, 19);

  db.exec('BEGIN');
  try {
    const simRes = db
      .prepare(
        'INSERT INTO simulacion (escenario_id, fecha, usuario_equipo, estado, parametros_usados_json, nota) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(scenarioId, fecha, usuarioEquipo, 'VALIDADA', JSON.stringify(output.parametros), nota);
    const simulacionId = Number(simRes.lastInsertRowid);

    const insertEjec = db.prepare(`
      INSERT INTO ejecucion_metodo
        (simulacion_id, familia, metodo, tolerancia, paso, max_iter, convergio, tiempo_ms, numero_condicion)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertIter = db.prepare(`
      INSERT INTO iteracion_resultado
        (ejecucion_id, numero, aproximacion_json, residual, error_abs, error_rel)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertResumen = db.prepare(`
      INSERT INTO resultado_resumen
        (ejecucion_id, referencia, valor_json, metrica_error_json, interpretacion, conclusion_numerica, conclusion_problema)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ej of output.ejecuciones) {
      const ejRes = insertEjec.run(
        simulacionId,
        ej.familia,
        ej.metodo,
        ej.tolerancia,
        ej.paso,
        ej.maxIter,
        ej.convergio ? 1 : 0,
        ej.tiempoMs,
        ej.numeroCondicion
      );
      const ejecucionId = Number(ejRes.lastInsertRowid);

      for (const it of ej.iteraciones) {
        insertIter.run(
          ejecucionId,
          it.numero,
          JSON.stringify(it.aproximacion),
          it.residual,
          it.errorAbs,
          it.errorRel
        );
      }

      insertResumen.run(
        ejecucionId,
        ej.referencia,
        JSON.stringify(ej.valorFinal),
        JSON.stringify({
          errorAbs: ej.errorAbs,
          errorRel: ej.errorRel,
          errorPct: ej.errorPct,
          residual: ej.residual,
          sensibilidad: ej.sensibilidad,
        }),
        ej.sensibilidad,
        output.conclusionNumerica,
        output.conclusionProblema
      );
    }

    db.exec('COMMIT');
    return simulacionId;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function recordProgressSnapshot(): void {
  const tasks = db.prepare('SELECT semana, estado, puntos, progreso_pct FROM tarea_semana').all() as {
    semana: number;
    estado: string;
    puntos: number;
    progreso_pct: number;
  }[];

  const tareasCompletadas = tasks.filter((t) => t.estado === 'completado').length;
  const puntosAcumulados = Number(
    tasks.reduce((sum, t) => sum + (t.puntos * t.progreso_pct) / 100, 0).toFixed(2)
  );
  const escRow = db
    .prepare('SELECT COUNT(DISTINCT escenario_id) AS cnt FROM simulacion')
    .get() as { cnt: number };

  const today = new Date().toISOString().slice(0, 10);
  const existingToday = db
    .prepare('SELECT id FROM progreso_historial WHERE fecha = ?')
    .get(today) as { id: number } | undefined;

  if (existingToday) {
    db.prepare(
      'UPDATE progreso_historial SET tareas_completadas = ?, tareas_totales = ?, puntos_acumulados = ?, escenarios_validados = ? WHERE id = ?'
    ).run(tareasCompletadas, tasks.length, puntosAcumulados, escRow.cnt, existingToday.id);
  } else {
    db.prepare(
      'INSERT INTO progreso_historial (fecha, semana, tareas_completadas, tareas_totales, puntos_acumulados, escenarios_validados) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(today, 3, tareasCompletadas, tasks.length, puntosAcumulados, escRow.cnt);
  }
}
