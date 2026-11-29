import React, { useMemo, useState } from 'react';
import type {
  CaseSlug,
  ChartSeries,
  ProgressSnapshot,
  ScenarioMatrixCell,
  ScenarioType,
  WeekTask,
} from '../types';

// ============================================================================
// 1. GRÁFICA INTERACTIVA DE PROGRESO SEMANAL (SEMANA 1 -> SEMANA 3)
// ============================================================================
interface TimelineProps {
  timeline: ProgressSnapshot[];
  totalPointsMax: number;
}

export const TaskProgressTimelineChart: React.FC<TimelineProps> = ({ timeline, totalPointsMax }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showTarget, setShowTarget] = useState(true);
  const [showScenarios, setShowScenarios] = useState(true);

  const width = 760;
  const height = 270;
  const pad = { top: 24, right: 56, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const points =
    timeline.length > 0
      ? timeline
      : [
          { id: 1, fecha: '2026-11-16', semana: 1, tareas_completadas: 3, tareas_totales: 12, puntos_acumulados: 6, escenarios_validados: 3 },
          { id: 2, fecha: '2026-11-23', semana: 2, tareas_completadas: 7, tareas_totales: 12, puntos_acumulados: 15, escenarios_validados: 8 },
          { id: 3, fecha: '2026-11-28', semana: 3, tareas_completadas: 9, tareas_totales: 12, puntos_acumulados: 21.8, escenarios_validados: 10 },
        ];

  const xPos = (i: number) =>
    points.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (points.length - 1)) * plotW;
  const yPts = (pts: number) =>
    pad.top + plotH - (Math.min(totalPointsMax, Math.max(0, pts)) / totalPointsMax) * plotH;
  const yScen = (cnt: number) =>
    pad.top + plotH - (Math.min(12, Math.max(0, cnt)) / 12) * plotH;

  const targetValues = points.map((p) => (p.semana === 1 ? 6 : p.semana === 2 ? 15 : totalPointsMax));

  const pathEarned = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPts(p.puntos_acumulados).toFixed(1)}`)
    .join(' ');
  const areaEarned = `${pathEarned} L ${xPos(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const pathTarget = points
    .map((_, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPts(targetValues[i]).toFixed(1)}`)
    .join(' ');

  const pathScenarios = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yScen(p.escenarios_validados).toFixed(1)}`)
    .join(' ');

  const activeIdx = hoverIdx !== null && points[hoverIdx] ? hoverIdx : points.length - 1;
  const activePoint = points[activeIdx];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Trayectoria de avance acumulado (Semanas 1 a 3)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Puntaje acumulado en base de datos frente a meta de rúbrica ({totalPointsMax} pts) y cobertura de 12 escenarios
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTarget((v) => !v)}
            className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              showTarget
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Meta semanal
          </button>
          <button
            type="button"
            onClick={() => setShowScenarios((v) => !v)}
            className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              showScenarios
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Escenarios (3×4)
          </button>
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = pad.top + plotH * (1 - frac);
            const ptLabel = (totalPointsMax * frac).toFixed(0);
            const scLabel = Math.round(12 * frac);
            return (
              <g key={frac}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {ptLabel} pts
                </text>
                {showScenarios && (
                  <text
                    x={pad.left + plotW + 8}
                    y={y + 4}
                    textAnchor="start"
                    className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono tabular-nums"
                  >
                    {scLabel}/12
                  </text>
                )}
              </g>
            );
          })}

          <path d={areaEarned} fill="#3b82f6" fillOpacity={0.12} />

          {showTarget && (
            <path d={pathTarget} fill="none" stroke="#64748b" strokeWidth={1.75} strokeDasharray="5 4" />
          )}

          {showScenarios && (
            <path d={pathScenarios} fill="none" stroke="#10b981" strokeWidth={2} />
          )}

          <path d={pathEarned} fill="none" stroke="#3b82f6" strokeWidth={2.5} />

          <line
            x1={xPos(activeIdx)}
            x2={xPos(activeIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="2 2"
          />

          {points.map((p, i) => {
            const cx = xPos(i);
            const cy = yPts(p.puntos_acumulados);
            const cySc = yScen(p.escenarios_validados);
            const isActive = i === activeIdx;
            return (
              <g key={`${p.fecha}-${i}`}>
                <text
                  x={cx}
                  y={pad.top + plotH + 18}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${
                    isActive
                      ? 'fill-slate-900 dark:fill-slate-100 font-semibold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {p.fecha.slice(5)} (S{p.semana})
                </text>
                {showScenarios && (
                  <circle
                    cx={cx}
                    cy={cySc}
                    r={isActive ? 4.5 : 3}
                    fill="#10b981"
                    className="stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 5.5 : 3.5}
                  fill="#3b82f6"
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth={2}
                />
                <rect
                  x={cx - Math.max(18, plotW / (points.length * 2))}
                  y={pad.top}
                  width={Math.max(36, plotW / points.length)}
                  height={plotH + 24}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-500 inline-block" /> Puntos logrados
          </span>
          {showTarget && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-slate-500 inline-block" /> Meta por semana
            </span>
          )}
          {showScenarios && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Escenarios validados
            </span>
          )}
        </div>
        {activePoint && (
          <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1">
            {activePoint.fecha} · Sem {activePoint.semana} ·{' '}
            <strong className="text-blue-700 dark:text-blue-400">
              {activePoint.puntos_acumulados.toFixed(1)}/{totalPointsMax} pts
            </strong>{' '}
            · <span>{activePoint.tareas_completadas}/{activePoint.tareas_totales} tareas</span> ·{' '}
            <span className="text-emerald-700 dark:text-emerald-400">{activePoint.escenarios_validados}/12 esc.</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. GRÁFICA INTERACTIVA DE RÚBRICA (7 CRITERIOS = 25 PTS)
// ============================================================================
interface RubricProps {
  tasks: WeekTask[];
  selectedCriterion: string | null;
  onSelectCriterion: (criterion: string | null) => void;
}

export const RubricBreakdownChart: React.FC<RubricProps> = ({
  tasks,
  selectedCriterion,
  onSelectCriterion,
}) => {
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { criterion: string; maxPts: number; earnedPts: number; count: number; done: number }
    >();
    for (const t of tasks) {
      const prev = map.get(t.criterio_rubrica) ?? {
        criterion: t.criterio_rubrica,
        maxPts: 0,
        earnedPts: 0,
        count: 0,
        done: 0,
      };
      prev.maxPts += t.puntos;
      prev.earnedPts += (t.puntos * t.progreso_pct) / 100;
      prev.count += 1;
      if (t.estado === 'completado') prev.done += 1;
      map.set(t.criterio_rubrica, prev);
    }
    return Array.from(map.values());
  }, [tasks]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Avance por criterio de rúbrica (25 puntos)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Haz clic en una barra para filtrar la lista de tareas asociada a ese criterio
          </p>
        </div>
        {selectedCriterion && (
          <button
            type="button"
            onClick={() => onSelectCriterion(null)}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Limpiar filtro
          </button>
        )}
      </div>

      <div className="space-y-3">
        {grouped.map((g) => {
          const pct = g.maxPts > 0 ? Math.round((g.earnedPts / g.maxPts) * 100) : 0;
          const isSelected = selectedCriterion === g.criterion;
          return (
            <button
              key={g.criterion}
              type="button"
              onClick={() => onSelectCriterion(isSelected ? null : g.criterion)}
              className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                isSelected
                  ? 'border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40'
                  : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/40 dark:bg-slate-950/50'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{g.criterion}</span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                  {g.earnedPts.toFixed(1)} / {g.maxPts.toFixed(1)} pts ({pct}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden flex">
                <div
                  className={`h-full transition-all duration-200 ${
                    pct === 100 ? 'bg-emerald-600' : pct >= 50 ? 'bg-blue-600' : 'bg-amber-600'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 3. MATRIZ INTERACTIVA 3 × 4 (MÓDULOS × ESCENARIOS)
// ============================================================================
interface MatrixProps {
  matrix: ScenarioMatrixCell[];
  onRunScenario: (slug: CaseSlug, scenario: ScenarioType) => void;
}

export const ScenarioCoverageMatrix: React.FC<MatrixProps> = ({ matrix, onRunScenario }) => {
  const cases: { slug: CaseSlug; label: string }[] = [
    { slug: 'detencion', label: '1. Detención de emergencia' },
    { slug: 'deterioro', label: '2. Deterioro mecánico' },
    { slug: 'oscilaciones', label: '3. Oscilaciones por viento' },
    { slug: 'sensores', label: '4. Reconstrucción sensores' },
  ];
  const scenarios: { tipo: ScenarioType; label: string }[] = [
    { tipo: 'NORMAL', label: 'NORMAL' },
    { tipo: 'ESTRES', label: 'ESTRÉS' },
    { tipo: 'MAL_CONDICIONADO', label: 'MAL CONDICIONADO' },
  ];

  const getCell = (slug: CaseSlug, tipo: ScenarioType) =>
    matrix.find((m) => m.caso_slug === slug && m.tipo === tipo);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Matriz obligatoria 3 × 4 de escenarios validados
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Estado real en SQLite. Selecciona cualquier celda para ejecutar o inspeccionar en el simulador.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <th className="py-2 pr-3 text-left font-medium">Módulo / Caso de estudio</th>
              {scenarios.map((s) => (
                <th key={s.tipo} className="py-2 px-2 text-center font-medium whitespace-nowrap">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {cases.map((c) => (
              <tr key={c.slug}>
                <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {c.label}
                </td>
                {scenarios.map((s) => {
                  const cell = getCell(c.slug, s.tipo);
                  const count = cell?.total_ejecuciones ?? 0;
                  const validated = count > 0;
                  return (
                    <td key={s.tipo} className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => onRunScenario(c.slug, s.tipo)}
                        className={`w-full px-3 py-2 rounded border text-xs font-mono tabular-nums transition-colors ${
                          validated
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                            : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                        }`}
                      >
                        {validated ? `● Validado (${count})` : '○ Pendiente'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 4. GRÁFICA CIENTÍFICA INTERACTIVA GENÉRICA (SOLUCIÓN Y CONVERGENCIA DE ERROR)
// ============================================================================
interface ScientificChartProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: ChartSeries[];
  logScale?: boolean;
  referenceLineY?: { value: number; label: string };
}

export const ScientificInteractiveChart: React.FC<ScientificChartProps> = ({
  title,
  xLabel,
  yLabel,
  series,
  logScale = false,
  referenceLineY,
}) => {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [hoverX, setHoverX] = useState<number | null>(null);

  const visibleSeries = useMemo(
    () => series.filter((s) => !hiddenIds.has(s.id) && s.data.length > 0),
    [series, hiddenIds]
  );

  const width = 680;
  const height = 290;
  const pad = { top: 22, right: 24, bottom: 42, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const transformY = (y: number) => {
    if (!logScale) return y;
    return Math.log10(Math.max(1e-12, Math.abs(y)));
  };

  const bounds = useMemo(() => {
    const allPts = visibleSeries.flatMap((s) => s.data);
    if (allPts.length === 0) {
      return { minX: 0, maxX: 1, minY: 0, maxY: 1 };
    }
    let minX = Math.min(...allPts.map((p) => p.x));
    let maxX = Math.max(...allPts.map((p) => p.x));
    const ys = allPts.map((p) => transformY(p.y));
    if (referenceLineY && !logScale) ys.push(referenceLineY.value);
    let minY = Math.min(...ys);
    let maxY = Math.max(...ys);

    if (maxX - minX < 1e-12) maxX = minX + 1;
    if (maxY - minY < 1e-12) {
      minY -= 0.5;
      maxY += 0.5;
    } else {
      const margin = (maxY - minY) * 0.08;
      minY -= margin;
      maxY += margin;
    }
    return { minX, maxX, minY, maxY };
  }, [visibleSeries, logScale, referenceLineY]);

  const toPxX = (x: number) => pad.left + ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * plotW;
  const toPxY = (yRaw: number) => {
    const y = transformY(yRaw);
    return pad.top + plotH - ((y - bounds.minY) / (bounds.maxY - bounds.minY)) * plotH;
  };

  const toggleSeries = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const snappedReadouts = useMemo(() => {
    if (hoverX === null) return null;
    const xVal = bounds.minX + ((hoverX - pad.left) / plotW) * (bounds.maxX - bounds.minX);
    return visibleSeries.map((s) => {
      let best = s.data[0];
      let bestDist = Infinity;
      for (const p of s.data) {
        const d = Math.abs(p.x - xVal);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return { id: s.id, label: s.label, color: s.color, point: best };
    });
  }, [hoverX, visibleSeries, bounds, plotW]);

  const formatTick = (v: number) => {
    if (logScale) return `1e${v.toFixed(0)}`;
    if (Math.abs(v) > 0 && (Math.abs(v) < 0.01 || Math.abs(v) >= 1000)) return v.toExponential(1);
    return v.toFixed(2);
  };

  const isInkColor = (c: string) => c.toLowerCase() === '#0f172a';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
        <div className="flex flex-wrap items-center gap-1.5">
          {series.map((s) => {
            const hidden = hiddenIds.has(s.id);
            const useAdaptiveInk = isInkColor(s.color);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleSeries(s.id)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                  hidden
                    ? 'bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                    : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-sm inline-block ${
                    !hidden && useAdaptiveInk ? 'bg-slate-900 dark:bg-slate-100' : ''
                  }`}
                  style={hidden ? { backgroundColor: '#64748b' } : useAdaptiveInk ? undefined : { backgroundColor: s.color }}
                />
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto cursor-crosshair select-none"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const svgX = ((e.clientX - rect.left) / rect.width) * width;
          if (svgX >= pad.left && svgX <= pad.left + plotW) setHoverX(svgX);
        }}
        onMouseLeave={() => setHoverX(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const yVal = bounds.minY + frac * (bounds.maxY - bounds.minY);
          const yPx = pad.top + plotH * (1 - frac);
          return (
            <g key={`y-${frac}`}>
              <line x1={pad.left} x2={pad.left + plotW} y1={yPx} y2={yPx} className="stroke-slate-100 dark:stroke-slate-800" />
              <text x={pad.left - 8} y={yPx + 3.5} textAnchor="end" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums">
                {formatTick(yVal)}
              </text>
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const xVal = bounds.minX + frac * (bounds.maxX - bounds.minX);
          const xPx = pad.left + frac * plotW;
          return (
            <g key={`x-${frac}`}>
              <line x1={xPx} x2={xPx} y1={pad.top} y2={pad.top + plotH} className="stroke-slate-100 dark:stroke-slate-800" />
              <text x={xPx} y={pad.top + plotH + 16} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums">
                {xVal.toFixed(2)}
              </text>
            </g>
          );
        })}

        <rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="none" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth={1} />

        {referenceLineY && !logScale && (
          <g>
            <line
              x1={pad.left}
              x2={pad.left + plotW}
              y1={toPxY(referenceLineY.value)}
              y2={toPxY(referenceLineY.value)}
              stroke="#ef4444"
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <text
              x={pad.left + plotW - 6}
              y={toPxY(referenceLineY.value) - 5}
              textAnchor="end"
              className="fill-red-600 dark:fill-red-400 text-[10px] font-mono"
            >
              {referenceLineY.label}
            </text>
          </g>
        )}

        {visibleSeries.map((s) => {
          const useAdaptiveInk = isInkColor(s.color);
          if (s.pointsOnly) {
            return (
              <g key={s.id}>
                {s.data.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={toPxX(p.x)}
                    cy={toPxY(p.y)}
                    r={3.5}
                    fill={useAdaptiveInk ? undefined : s.color}
                    className={`${useAdaptiveInk ? 'fill-slate-900 dark:fill-slate-100' : ''} stroke-white dark:stroke-slate-900`}
                    strokeWidth={1}
                  />
                ))}
              </g>
            );
          }
          const d = s.data
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toPxX(p.x).toFixed(1)} ${toPxY(p.y).toFixed(1)}`)
            .join(' ');
          return (
            <path
              key={s.id}
              d={d}
              fill="none"
              stroke={useAdaptiveInk ? undefined : s.color}
              className={useAdaptiveInk ? 'stroke-slate-900 dark:stroke-slate-100' : undefined}
              strokeWidth={2}
              strokeDasharray={s.dashed ? '5 3' : undefined}
            />
          );
        })}

        {hoverX !== null && (
          <g>
            <line x1={hoverX} x2={hoverX} y1={pad.top} y2={pad.top + plotH} stroke="#64748b" strokeDasharray="3 3" />
            {snappedReadouts?.map((sr) => {
              const useAdaptiveInk = isInkColor(sr.color);
              return (
                <circle
                  key={sr.id}
                  cx={toPxX(sr.point.x)}
                  cy={toPxY(sr.point.y)}
                  r={4}
                  fill={useAdaptiveInk ? undefined : sr.color}
                  className={`${useAdaptiveInk ? 'fill-slate-900 dark:fill-slate-100' : ''} stroke-white dark:stroke-slate-900`}
                  strokeWidth={1.5}
                />
              );
            })}
          </g>
        )}

        <text x={pad.left + plotW / 2} y={height - 6} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium">
          {xLabel}
        </text>
        <text
          x={14}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
          className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium"
        >
          {yLabel}
        </text>
      </svg>

      <div className="mt-2 min-h-[26px] flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded px-2.5 py-1">
        {snappedReadouts && snappedReadouts.length > 0 ? (
          snappedReadouts.map((sr) => {
            const useAdaptiveInk = isInkColor(sr.color);
            return (
              <span key={sr.id} className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full inline-block ${useAdaptiveInk ? 'bg-slate-900 dark:bg-slate-100' : ''}`}
                  style={useAdaptiveInk ? undefined : { backgroundColor: sr.color }}
                />
                <span className="text-slate-500 dark:text-slate-400">{sr.label}:</span>
                <span>
                  ({sr.point.x.toFixed(3)}, {Math.abs(sr.point.y) < 1e-3 && sr.point.y !== 0 ? sr.point.y.toExponential(2) : sr.point.y.toFixed(4)})
                </span>
              </span>
            );
          })
        ) : (
          <span className="text-slate-400 dark:text-slate-500">
            Mueve el cursor sobre la gráfica para inspeccionar valores exactos (x, y)
          </span>
        )}
      </div>
    </div>
  );
};
