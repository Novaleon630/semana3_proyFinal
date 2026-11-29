export type CaseSlug = 'detencion' | 'deterioro' | 'oscilaciones' | 'sensores';
export type ScenarioType = 'NORMAL' | 'ESTRES' | 'MAL_CONDICIONADO';
export type TaskStatus = 'pendiente' | 'en_progreso' | 'completado';
export type AppTab = 'inicio' | 'progreso' | 'simulador' | 'historial' | 'bd';

export interface CaseStudy {
  id: number;
  slug: CaseSlug;
  nombre: string;
  modelo_version: string;
  ecuacion_principal: string;
  descripcion: string;
}

export interface WeekTask {
  id: number;
  semana: 1 | 2 | 3;
  codigo: string;
  titulo: string;
  criterio_rubrica: string;
  puntos: number;
  estado: TaskStatus;
  progreso_pct: number;
  caso_id: number | null;
  caso_slug: CaseSlug | null;
  caso_nombre: string | null;
  fecha_objetivo: string;
  actualizado_en: string;
  evidencia_nota: string;
}

export interface ScenarioMatrixCell {
  escenario_id: number;
  caso_slug: CaseSlug;
  caso_nombre: string;
  tipo: ScenarioType;
  total_ejecuciones: number;
  ultima_fecha: string | null;
  ultima_simulacion_id: number | null;
}

export interface ProgressSnapshot {
  id: number;
  fecha: string;
  semana: number;
  tareas_completadas: number;
  tareas_totales: number;
  puntos_acumulados: number;
  escenarios_validados: number;
}

export interface OverviewResponse {
  cases: CaseStudy[];
  tasks: WeekTask[];
  scenarioMatrix: ScenarioMatrixCell[];
  historyTimeline: ProgressSnapshot[];
  summary: {
    totalTasks: number;
    completedTasks: number;
    totalPointsMax: number;
    earnedPoints: number;
    currentWeek: number;
    scenariosCompleted: number;
    scenariosTotal: number;
  };
}

export interface IterationRow {
  numero: number;
  aproximacion: Record<string, number | string>;
  residual: number | null;
  errorAbs: number | null;
  errorRel: number | null;
}

export interface MethodExecutionResult {
  familia: string;
  metodo: string;
  tolerancia: number;
  paso: number;
  maxIter: number;
  convergio: boolean;
  tiempoMs: number;
  numeroCondicion: number | null;
  valorFinal: Record<string, number | string>;
  referencia: string;
  errorAbs: number | null;
  errorRel: number | null;
  errorPct: number | null;
  residual: number | null;
  sensibilidad: string;
  iteraciones: IterationRow[];
}

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  pointsOnly?: boolean;
  data: { x: number; y: number }[];
}

export interface SimulationOutput {
  caseSlug: CaseSlug;
  scenario: ScenarioType;
  parametros: Record<string, number | string>;
  fuenteDatos: string;
  ejecuciones: MethodExecutionResult[];
  charts: {
    solucion: {
      title: string;
      xLabel: string;
      yLabel: string;
      series: ChartSeries[];
      referenceLineY?: { value: number; label: string };
    };
    error: {
      title: string;
      xLabel: string;
      yLabel: string;
      logScale?: boolean;
      series: ChartSeries[];
    };
  };
  conclusionNumerica: string;
  conclusionProblema: string;
  kpis: { label: string; value: string; unit?: string; detail?: string }[];
}

export interface SimulationListItem {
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
}
