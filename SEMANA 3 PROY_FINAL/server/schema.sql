-- SIMTELE-RISK — Modelo Relacional SQLite
-- Proyecto Final de Métodos Numéricos (Sección 8 de la consigna oficial)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS caso_estudio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  modelo_version TEXT NOT NULL,
  ecuacion_principal TEXT NOT NULL,
  descripcion TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS escenario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  caso_id INTEGER NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('NORMAL', 'ESTRES', 'MAL_CONDICIONADO')),
  parametros_json TEXT NOT NULL,
  fuente_datos TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  UNIQUE(caso_id, tipo),
  FOREIGN KEY (caso_id) REFERENCES caso_estudio(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS simulacion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  escenario_id INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  usuario_equipo TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('COMPLETADA', 'VALIDADA', 'OBSERVADA')),
  parametros_usados_json TEXT NOT NULL,
  nota TEXT DEFAULT '',
  FOREIGN KEY (escenario_id) REFERENCES escenario(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ejecucion_metodo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  simulacion_id INTEGER NOT NULL,
  familia TEXT NOT NULL,
  metodo TEXT NOT NULL,
  tolerancia REAL NOT NULL,
  paso REAL NOT NULL,
  max_iter INTEGER NOT NULL,
  convergio INTEGER NOT NULL CHECK (convergio IN (0, 1)),
  tiempo_ms REAL NOT NULL,
  numero_condicion REAL,
  FOREIGN KEY (simulacion_id) REFERENCES simulacion(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS iteracion_resultado (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ejecucion_id INTEGER NOT NULL,
  numero INTEGER NOT NULL,
  aproximacion_json TEXT NOT NULL,
  residual REAL,
  error_abs REAL,
  error_rel REAL,
  FOREIGN KEY (ejecucion_id) REFERENCES ejecucion_metodo(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS resultado_resumen (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ejecucion_id INTEGER NOT NULL,
  referencia TEXT NOT NULL,
  valor_json TEXT NOT NULL,
  metrica_error_json TEXT NOT NULL,
  interpretacion TEXT NOT NULL,
  conclusion_numerica TEXT NOT NULL,
  conclusion_problema TEXT NOT NULL,
  FOREIGN KEY (ejecucion_id) REFERENCES ejecucion_metodo(id) ON DELETE CASCADE
);

-- Tablas para seguimiento de progreso Semana 1 - Semana 3 y rúbrica (25 puntos)
CREATE TABLE IF NOT EXISTS tarea_semana (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  semana INTEGER NOT NULL CHECK (semana IN (1, 2, 3)),
  codigo TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  criterio_rubrica TEXT NOT NULL,
  puntos REAL NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'en_progreso', 'completado')),
  progreso_pct INTEGER NOT NULL CHECK (progreso_pct >= 0 AND progreso_pct <= 100),
  caso_id INTEGER,
  fecha_objetivo TEXT NOT NULL,
  actualizado_en TEXT NOT NULL,
  evidencia_nota TEXT DEFAULT '',
  FOREIGN KEY (caso_id) REFERENCES caso_estudio(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS progreso_historial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL,
  semana INTEGER NOT NULL,
  tareas_completadas INTEGER NOT NULL,
  tareas_totales INTEGER NOT NULL,
  puntos_acumulados REAL NOT NULL,
  escenarios_validados INTEGER NOT NULL
);
