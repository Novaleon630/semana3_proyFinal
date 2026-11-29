import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import type {
  AppTab,
  CaseSlug,
  OverviewResponse,
  ScenarioType,
  TaskStatus,
} from './types';
import {
  ScenarioCoverageMatrix,
  TaskProgressTimelineChart,
} from './components/InteractiveCharts';
import { Week3Dashboard } from './components/Week3Dashboard';
import { ModuleWorkbench } from './components/ModuleWorkbench';
import { HistoryView } from './components/HistoryView';
import { DatabaseSchemaView } from './components/DatabaseSchemaView';

const MODULE_META: Record<
  CaseSlug,
  { number: string; shortTitle: string; methods: string; question: string }
> = {
  detencion: {
    number: '01',
    shortTitle: 'Detención de emergencia',
    methods: 'RK2 Heun · RK4 · Trapecio · Simpson 1/3 · Romberg · Raíces',
    question: '¿Cómo varían tiempo y distancia de detención frente a cambios de velocidad, reacción y frenado?',
  },
  deterioro: {
    number: '02',
    shortTitle: 'Deterioro mecánico',
    methods: 'Jacobi · Gauss-Seidel · LU · Gradiente Conjugado · Bisección · Newton · Secante',
    question: '¿Cuándo alcanzaría un indicador hipotético de deterioro el umbral de inspección?',
  },
  oscilaciones: {
    number: '03',
    shortTitle: 'Oscilaciones por viento',
    methods: 'RK2 Heun · RK4 · Trapecio · Simpson 1/3 · Romberg',
    question: '¿Cómo se modifica la oscilación ante cambios de fuerza externa, amortiguamiento y paso temporal?',
  },
  sensores: {
    number: '04',
    shortTitle: 'Reconstrucción de sensores',
    methods: 'Lagrange · Newton (Dif. Divididas) · Splines Cúbicos · Raíces de cruce',
    question: '¿Cómo reconstruir registros faltantes y medir la distorsión producida por ruido y nodos desfavorables?',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('progreso');
  const [selectedCase, setSelectedCase] = useState<CaseSlug>('detencion');
  const [selectedScenario, setSelectedScenario] = useState<ScenarioType>('NORMAL');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('simtele-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const fetchOverview = useCallback(async () => {
    try {
      const resp = await fetch('/api/overview');
      if (!resp.ok) throw new Error('No se pudo cargar el estado desde la base de datos.');
      const data: OverviewResponse = await resp.json();
      setOverview(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleOpenModule = (slug: CaseSlug, scenario: ScenarioType = 'NORMAL') => {
    setSelectedCase(slug);
    setSelectedScenario(scenario);
    setActiveTab('simulador');
  };

  const handleUpdateTask = async (
    id: number,
    patch: { estado?: TaskStatus; progreso_pct?: number; evidencia_nota?: string }
  ) => {
    const resp = await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      await fetchOverview();
    }
  };

  const handleCreateTask = async (payload: {
    semana: number;
    titulo: string;
    criterio_rubrica: string;
    puntos: number;
    caso_slug: string;
    fecha_objetivo: string;
    evidencia_nota: string;
  }) => {
    const resp = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      await fetchOverview();
    }
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'inicio', label: 'Inicio' },
    { id: 'progreso', label: 'Progreso S3' },
    { id: 'simulador', label: 'Simulador' },
    { id: 'historial', label: 'Historial' },
    { id: 'bd', label: 'Base de Datos' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zonas exactas separadas por gap-8 */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('inicio');
            }}
            className="font-display text-base sm:text-lg font-extrabold tracking-[0.14em] text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            SIMTELE-RISK
          </a>

          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto text-sm font-medium text-slate-600 dark:text-slate-400">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'text-slate-900 dark:text-white border-blue-600 dark:border-blue-500 font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('simulador')}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-md hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Ejecutar Simulación
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        {loading && !overview ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-lg p-6 text-sm text-red-700 dark:text-red-400">
            {error}
          </div>
        ) : overview ? (
          <>
            {/* Encabezado contextual compacto + selector de tema Claro / Oscuro */}
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <div className="text-[13px] font-normal tracking-wide text-slate-500 dark:text-slate-400">
                  Métodos Numéricos · Semana 3 de 3 · Validación, conclusiones y defensa · 25 puntos
                </div>
                <h1 className="text-2xl sm:text-[30px] leading-tight text-slate-900 dark:text-slate-100 mt-1.5 text-balance">
                  {activeTab === 'inicio' && (
                    <>
                      <span className="font-sans font-light text-slate-600 dark:text-slate-400">Panel general </span>
                      <span className="font-display font-bold">de casos y avance</span>
                    </>
                  )}
                  {activeTab === 'progreso' && (
                    <>
                      <span className="font-sans font-light text-slate-600 dark:text-slate-400">Seguimiento interactivo </span>
                      <span className="font-display font-bold">Semana 3</span>
                    </>
                  )}
                  {activeTab === 'simulador' && (
                    <>
                      <span className="font-sans font-light text-slate-600 dark:text-slate-400">Laboratorio numérico </span>
                      <span className="font-display font-bold">de cuatro módulos</span>
                    </>
                  )}
                  {activeTab === 'historial' && (
                    <>
                      <span className="font-sans font-light text-slate-600 dark:text-slate-400">Historial y </span>
                      <span className="font-display font-bold">verificación SQLite</span>
                    </>
                  )}
                  {activeTab === 'bd' && (
                    <>
                      <span className="font-sans font-light text-slate-600 dark:text-slate-400">Modelo relacional </span>
                      <span className="font-display font-bold">y esquema SQL</span>
                    </>
                  )}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="text-[13px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {overview.summary.earnedPoints.toFixed(1)} / {overview.summary.totalPointsMax.toFixed(0)} pts ·{' '}
                  {overview.summary.completedTasks}/{overview.summary.totalTasks} tareas ·{' '}
                  {overview.summary.scenariosCompleted}/{overview.summary.scenariosTotal} escenarios
                </div>

                <div
                  role="group"
                  aria-label="Seleccionar tema visual"
                  className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                >
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      theme === 'light'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Claro
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      theme === 'dark'
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Oscuro
                  </button>
                </div>
              </div>
            </div>

            {activeTab === 'inicio' && (
              <div className="space-y-8">
                {/* Cuatro tarjetas obligatorias de los módulos */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Cuatro módulos obligatorios del sistema
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Escenarios sintéticos educativos · Teoría de errores transversal
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {overview.cases.map((c) => {
                      const meta = MODULE_META[c.slug];
                      const validatedForCase = overview.scenarioMatrix.filter(
                        (m) => m.caso_slug === c.slug && m.total_ejecuciones > 0
                      ).length;
                      return (
                        <div
                          key={c.slug}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                        >
                          <div>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-display text-xl font-bold text-slate-300 dark:text-slate-600 tabular-nums">
                                {meta.number}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {validatedForCase}/3 escenarios validados
                              </span>
                            </div>
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1.5 tracking-tight">
                              {meta.shortTitle}
                            </h3>
                            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                              {meta.question}
                            </p>
                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {meta.methods}
                            </div>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {(['NORMAL', 'ESTRES', 'MAL_CONDICIONADO'] as ScenarioType[]).map((sc) => (
                                <button
                                  key={sc}
                                  type="button"
                                  onClick={() => handleOpenModule(c.slug, sc)}
                                  className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors whitespace-nowrap"
                                >
                                  {sc === 'MAL_CONDICIONADO' ? 'Mal cond.' : sc === 'ESTRES' ? 'Estrés' : 'Normal'}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenModule(c.slug, 'NORMAL')}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap"
                            >
                              Abrir módulo <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Vista rápida de gráficas interactivas de progreso Semana 3 */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7">
                    <TaskProgressTimelineChart
                      timeline={overview.historyTimeline}
                      totalPointsMax={overview.summary.totalPointsMax}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <ScenarioCoverageMatrix
                      matrix={overview.scenarioMatrix}
                      onRunScenario={handleOpenModule}
                    />
                  </div>
                </section>

                {/* Conclusión integradora global */}
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    Conclusión integradora transversal (Semana 3)
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                    La verificación conjunta de los cuatro casos demuestra la distinción entre complejidad física y mal condicionamiento numérico: un escenario físicamente exigente (Estrés) puede resolverse con precisión si el sistema mantiene buen condicionamiento y paso adecuado, mientras que una matriz SPD con κ₂(A) elevado, nodos de interpolación agrupados o una derivada cercana a cero degradan la estabilidad incluso con parámetros moderados. La persistencia relacional en SQLite garantiza reproducibilidad exacta de entradas, iteraciones y métricas de error.
                  </p>
                </section>
              </div>
            )}

            {activeTab === 'progreso' && (
              <Week3Dashboard
                overview={overview}
                onUpdateTask={handleUpdateTask}
                onCreateTask={handleCreateTask}
                onNavigateModule={handleOpenModule}
              />
            )}

            {activeTab === 'simulador' && (
              <ModuleWorkbench
                cases={overview.cases}
                selectedCase={selectedCase}
                selectedScenario={selectedScenario}
                onSelectCase={setSelectedCase}
                onSelectScenario={setSelectedScenario}
                onSimulationSaved={fetchOverview}
              />
            )}

            {activeTab === 'historial' && <HistoryView />}

            {activeTab === 'bd' && <DatabaseSchemaView />}
          </>
        ) : null}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-10 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>SIMTELE-RISK · Proyecto Final de Métodos Numéricos</span>
          <span>Datos sintéticos estrictamente educativos sin conexión a equipos reales</span>
        </div>
      </footer>
    </div>
  );
}
