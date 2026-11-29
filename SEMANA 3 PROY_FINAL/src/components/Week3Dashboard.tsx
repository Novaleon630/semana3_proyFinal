import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { CaseSlug, OverviewResponse, ScenarioType, TaskStatus, WeekTask } from '../types';
import {
  RubricBreakdownChart,
  ScenarioCoverageMatrix,
  TaskProgressTimelineChart,
} from './InteractiveCharts';

interface Week3DashboardProps {
  overview: OverviewResponse;
  onUpdateTask: (id: number, patch: { estado?: TaskStatus; progreso_pct?: number; evidencia_nota?: string }) => Promise<void>;
  onCreateTask: (payload: {
    semana: number;
    titulo: string;
    criterio_rubrica: string;
    puntos: number;
    caso_slug: string;
    fecha_objetivo: string;
    evidencia_nota: string;
  }) => Promise<void>;
  onNavigateModule: (slug: CaseSlug, scenario: ScenarioType) => void;
}

const STATUS_DISPLAY: Record<TaskStatus, { glyph: string; label: string; cls: string }> = {
  completado: { glyph: '●', label: 'Completada', cls: 'text-emerald-700 dark:text-emerald-400' },
  en_progreso: { glyph: '◐', label: 'En progreso', cls: 'text-blue-700 dark:text-blue-400' },
  pendiente: { glyph: '○', label: 'Pendiente', cls: 'text-amber-700 dark:text-amber-400' },
};

export const Week3Dashboard: React.FC<Week3DashboardProps> = ({
  overview,
  onUpdateTask,
  onCreateTask,
  onNavigateModule,
}) => {
  const [weekFilter, setWeekFilter] = useState<'all' | 1 | 2 | 3>(3);
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [criterionFilter, setCriterionFilter] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newWeek, setNewWeek] = useState<number>(3);
  const [newCriterion, setNewCriterion] = useState('Escenarios 3 × 4, tablas, gráficos y comparación/validación');
  const [newPoints, setNewPoints] = useState('0.5');
  const [newCase, setNewCase] = useState('');
  const [newNote, setNewNote] = useState('');

  const week3Stats = useMemo(() => {
    const s3 = overview.tasks.filter((t) => t.semana === 3);
    const maxPts = s3.reduce((s, t) => s + t.puntos, 0);
    const earnedPts = s3.reduce((s, t) => s + (t.puntos * t.progreso_pct) / 100, 0);
    const pct = maxPts > 0 ? Math.round((earnedPts / maxPts) * 100) : 0;
    return { count: s3.length, done: s3.filter((t) => t.estado === 'completado').length, maxPts, earnedPts, pct };
  }, [overview.tasks]);

  const filteredTasks = useMemo(() => {
    return overview.tasks.filter((t) => {
      if (weekFilter !== 'all' && t.semana !== weekFilter) return false;
      if (statusFilter !== 'all' && t.estado !== statusFilter) return false;
      if (criterionFilter && t.criterio_rubrica !== criterionFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const text = `${t.codigo} ${t.titulo} ${t.criterio_rubrica} ${t.evidencia_nota}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [overview.tasks, weekFilter, statusFilter, criterionFilter, search]);

  const handleCycleStatus = async (task: WeekTask) => {
    const order: TaskStatus[] = ['pendiente', 'en_progreso', 'completado'];
    const next = order[(order.indexOf(task.estado) + 1) % order.length];
    const nextPct = next === 'completado' ? 100 : next === 'pendiente' ? 0 : 50;
    setSavingId(task.id);
    try {
      await onUpdateTask(task.id, { estado: next, progreso_pct: nextPct });
    } finally {
      setSavingId(null);
    }
  };

  const handleSliderChange = async (task: WeekTask, pct: number) => {
    setSavingId(task.id);
    try {
      await onUpdateTask(task.id, { progreso_pct: pct });
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 3) return;
    await onCreateTask({
      semana: newWeek,
      titulo: newTitle.trim(),
      criterio_rubrica: newCriterion,
      puntos: Number(newPoints) || 0.5,
      caso_slug: newCase,
      fecha_objetivo: '2026-11-30',
      evidencia_nota: newNote.trim(),
    });
    setNewTitle('');
    setNewNote('');
    setShowAddForm(false);
  };

  const globalPct =
    overview.summary.totalPointsMax > 0
      ? Math.round((overview.summary.earnedPoints / overview.summary.totalPointsMax) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Puntaje acumulado total</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
              {overview.summary.earnedPoints.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              / {overview.summary.totalPointsMax.toFixed(0)} pts ({globalPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
            <div className="h-full bg-blue-600 transition-all duration-200" style={{ width: `${globalPct}%` }} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Progreso Semana 3 (en curso)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-blue-700 dark:text-blue-400">
              {week3Stats.pct}%
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {week3Stats.earnedPts.toFixed(1)} / {week3Stats.maxPts.toFixed(0)} pts
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {week3Stats.done} de {week3Stats.count} entregables S3 cerrados
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tareas cerradas (S1–S3)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
              {overview.summary.completedTasks}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              / {overview.summary.totalTasks} tareas
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Sincronizado en tiempo real con SQLite
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Matriz de escenarios 3 × 4</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400">
              {overview.summary.scenariosCompleted}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              / {overview.summary.scenariosTotal} validados
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Normal · Estrés · Mal condicionado
          </div>
        </div>
      </div>

      {/* Gráficas interactivas principales */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <TaskProgressTimelineChart
            timeline={overview.historyTimeline}
            totalPointsMax={overview.summary.totalPointsMax}
          />
        </div>
        <div className="lg:col-span-5">
          <RubricBreakdownChart
            tasks={overview.tasks}
            selectedCriterion={criterionFilter}
            onSelectCriterion={setCriterionFilter}
          />
        </div>
      </div>

      {/* Matriz 3 x 4 interactiva */}
      <ScenarioCoverageMatrix matrix={overview.scenarioMatrix} onRunScenario={onNavigateModule} />

      {/* Lista interactiva de tareas Semana 1 - 3 */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Control de tareas y entregables (Semana 1 – Semana 3)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Actualiza el avance o estado de cada tarea; las gráficas y el puntaje en base de datos se recalculan al instante.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-md hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva tarea
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="mb-5 p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Título de la tarea
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ej. Ensayar defensa presencial de Módulo 4"
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Semana</label>
              <select
                value={newWeek}
                onChange={(e) => setNewWeek(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
              >
                <option value={1}>Semana 1</option>
                <option value={2}>Semana 2</option>
                <option value={3}>Semana 3</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Puntos</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="5"
                value={newPoints}
                onChange={(e) => setNewPoints(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Módulo asociado
              </label>
              <select
                value={newCase}
                onChange={(e) => setNewCase(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
              >
                <option value="">General / Transversal</option>
                <option value="detencion">Módulo 1 · Detención</option>
                <option value="deterioro">Módulo 2 · Deterioro</option>
                <option value="oscilaciones">Módulo 3 · Oscilaciones</option>
                <option value="sensores">Módulo 4 · Sensores</option>
              </select>
            </div>
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Criterio de rúbrica
              </label>
              <input
                type="text"
                value={newCriterion}
                onChange={(e) => setNewCriterion(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
              />
            </div>
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nota o evidencia
              </label>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Detalle verificable..."
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
              />
            </div>
            <div className="md:col-span-2 flex items-end gap-2">
              <button
                type="submit"
                className="w-full px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition-colors"
              >
                Guardar
              </button>
            </div>
          </form>
        )}

        {/* Barra de filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-md">
              {(['all', 1, 2, 3] as const).map((wk) => (
                <button
                  key={String(wk)}
                  type="button"
                  onClick={() => setWeekFilter(wk)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    weekFilter === wk
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {wk === 'all' ? 'Todas' : `Semana ${wk}`}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-md">
              {(['all', 'completado', 'en_progreso', 'pendiente'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {st === 'all' ? 'Todos' : STATUS_DISPLAY[st].label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tarea o código..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-md focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Tabla de tareas */}
        {filteredTasks.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No hay tareas que coincidan con los filtros activos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Código</th>
                  <th className="py-2 px-3 font-medium">Tarea y evidencia</th>
                  <th className="py-2 px-3 font-medium">Estado</th>
                  <th className="py-2 px-3 font-medium">Avance (%)</th>
                  <th className="py-2 pl-3 text-right font-medium">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTasks.map((t) => {
                  const st = STATUS_DISPLAY[t.estado];
                  const earned = ((t.puntos * t.progreso_pct) / 100).toFixed(2);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 pr-3 align-top font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {t.codigo}
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">Sem {t.semana}</div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-md">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{t.titulo}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {t.criterio_rubrica}
                          {t.caso_slug && (
                            <>
                              {' · '}
                              <button
                                type="button"
                                onClick={() => onNavigateModule(t.caso_slug!, 'MAL_CONDICIONADO')}
                                className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
                              >
                                Abrir módulo
                              </button>
                            </>
                          )}
                        </div>
                        {t.evidencia_nota && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{t.evidencia_nota}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <button
                          type="button"
                          disabled={savingId === t.id}
                          onClick={() => handleCycleStatus(t)}
                          title="Clic para cambiar estado"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium ${st.cls}`}
                        >
                          <span>{st.glyph}</span>
                          <span>{st.label}</span>
                        </button>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={t.progreso_pct}
                            onChange={(e) => handleSliderChange(t, Number(e.target.value))}
                            aria-label={`Progreso de ${t.codigo}`}
                            className="w-24 accent-blue-600 cursor-pointer"
                          />
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 w-9 text-right">
                            {t.progreso_pct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pl-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{earned}</span>
                        <span className="text-slate-400 dark:text-slate-500"> / {t.puntos.toFixed(1)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
