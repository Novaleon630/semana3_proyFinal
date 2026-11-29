import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Play, RotateCcw } from 'lucide-react';
import type { CaseSlug, CaseStudy, ScenarioType, SimulationOutput } from '../types';
import { ScientificInteractiveChart } from './InteractiveCharts';

interface ModuleWorkbenchProps {
  cases: CaseStudy[];
  selectedCase: CaseSlug;
  selectedScenario: ScenarioType;
  onSelectCase: (slug: CaseSlug) => void;
  onSelectScenario: (sc: ScenarioType) => void;
  onSimulationSaved: () => void;
}

const PARAM_METADATA: Record<
  CaseSlug,
  { key: string; label: string; unit: string; step?: string; type?: 'number' | 'select'; options?: string[] }[]
> = {
  detencion: [
    { key: 'v0', label: 'Velocidad inicial v₀', unit: 'm/s', step: '0.1' },
    { key: 'a', label: 'Desaceleración base a', unit: 'm/s²', step: '0.05' },
    { key: 't_reaccion', label: 'Tiempo de reacción t_r', unit: 's', step: '0.1' },
    { key: 'kd', label: 'Coeficiente variable k_d', unit: '1/s', step: '0.01' },
    { key: 'paso_h', label: 'Paso temporal EDO h', unit: 's', step: '0.05' },
    { key: 't_max', label: 'Horizonte t_max', unit: 's', step: '0.5' },
    { key: 'dist_disp', label: 'Distancia disponible', unit: 'm', step: '1' },
  ],
  deterioro: [
    { key: 'D0', label: 'Deterioro inicial D₀', unit: 'pts', step: '0.5' },
    { key: 'alpha', label: 'Tasa lineal α', unit: 'pts/mes', step: '0.05' },
    { key: 'beta', label: 'Aceleración β', unit: 'pts/mes²', step: '0.005' },
    { key: 'D_umbral', label: 'Umbral de inspección', unit: 'pts', step: '1' },
    { key: 'tol', label: 'Tolerancia parada', unit: '', step: '1e-7' },
    { key: 'kappa_target', label: 'Condición SPD κ₂(A)', unit: '', step: '1' },
    { key: 'max_iter', label: 'Máx. iteraciones', unit: '', step: '5' },
  ],
  oscilaciones: [
    { key: 'm', label: 'Masa cabina m', unit: 'kg', step: '50' },
    { key: 'c', label: 'Amortiguamiento c', unit: 'N·s/m', step: '10' },
    { key: 'k', label: 'Rigidez equivalente k', unit: 'N/m', step: '100' },
    { key: 'F0', label: 'Fuerza de viento F₀', unit: 'N', step: '50' },
    { key: 'omega_f', label: 'Frecuencia viento ω_f', unit: 'rad/s', step: '0.05' },
    { key: 'x0', label: 'Desplazamiento inicial x₀', unit: 'm', step: '0.05' },
    { key: 'v0', label: 'Velocidad inicial v₀', unit: 'm/s', step: '0.05' },
    { key: 'paso_h', label: 'Paso temporal EDO h', unit: 's', step: '0.005' },
    { key: 't_max', label: 'Duración t_max', unit: 's', step: '1' },
  ],
  sensores: [
    { key: 'senal_tipo', label: 'Señal de referencia', unit: '', type: 'select', options: ['seno', 'exponencial'] },
    { key: 'n_nodos', label: 'Cantidad de nodos n', unit: 'pts', step: '1' },
    { key: 'ruido_sigma', label: 'Ruido de medición σ', unit: '', step: '0.005' },
    { key: 't_min', label: 'Inicio ventana t_min', unit: 's', step: '0.5' },
    { key: 't_max', label: 'Fin ventana t_max', unit: 's', step: '0.5' },
    { key: 'umbral_cruce', label: 'Umbral de cruce', unit: '', step: '0.1' },
    { key: 'sesgo_nodos', label: 'Sesgo de nodos (Runge)', unit: '0–0.9', step: '0.05' },
  ],
};

const SCENARIO_LABELS: Record<ScenarioType, { label: string; desc: string }> = {
  NORMAL: { label: 'NORMAL', desc: 'Parámetros nominales sintéticos y referencia analítica.' },
  ESTRES: { label: 'ESTRÉS', desc: 'Condiciones exigentes, perturbaciones o paso mayor.' },
  MAL_CONDICIONADO: {
    label: 'MAL CONDICIONADO',
    desc: 'Alta sensibilidad matemática: κ(A) alto, nodos desfavorables o derivada pequeña.',
  },
};

export const ModuleWorkbench: React.FC<ModuleWorkbenchProps> = ({
  cases,
  selectedCase,
  selectedScenario,
  onSelectCase,
  onSelectScenario,
  onSimulationSaved,
}) => {
  const [presets, setPresets] = useState<Record<string, Record<string, { params: Record<string, number | string> }>> | null>(
    null
  );
  const [formParams, setFormParams] = useState<Record<string, number | string>>({});
  const [nota, setNota] = useState('');
  const [result, setResult] = useState<SimulationOutput | null>(null);
  const [lastSavedId, setLastSavedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedMethodIdx, setExpandedMethodIdx] = useState<number | null>(0);

  useEffect(() => {
    fetch('/api/presets')
      .then((r) => r.json())
      .then((data) => setPresets(data.presets))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!presets) return;
    const presetParams = presets[selectedCase]?.[selectedScenario]?.params;
    if (presetParams) {
      setFormParams({ ...presetParams });
      runCalculation(selectedCase, selectedScenario, presetParams, false);
    }
  }, [presets, selectedCase, selectedScenario]);

  const runCalculation = async (
    slug: CaseSlug,
    scenario: ScenarioType,
    params: Record<string, number | string>,
    save: boolean
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseSlug: slug,
          scenario,
          params,
          save,
          nota: nota || `Ejecución ${scenario} desde Simulador`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Error al ejecutar cálculo numérico');
      setResult(data.result);
      if (save && data.simulacionId) {
        setLastSavedId(data.simulacionId);
        onSimulationSaved();
      } else if (!save) {
        setLastSavedId(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const activeCase = cases.find((c) => c.slug === selectedCase);
  const paramFields = PARAM_METADATA[selectedCase];

  return (
    <div className="space-y-6">
      {/* Selector superior de módulo y escenario */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {cases.map((c, idx) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => onSelectCase(c.slug)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                selectedCase === c.slug
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Módulo {idx + 1} ·{' '}
              {c.slug === 'detencion'
                ? 'Detención'
                : c.slug === 'deterioro'
                  ? 'Deterioro'
                  : c.slug === 'oscilaciones'
                    ? 'Oscilaciones'
                    : 'Sensores'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-transparent dark:border-slate-800 rounded-md">
          {(['NORMAL', 'ESTRES', 'MAL_CONDICIONADO'] as ScenarioType[]).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => onSelectScenario(sc)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                selectedScenario === sc
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {SCENARIO_LABELS[sc].label}
            </button>
          ))}
        </div>
      </div>

      {/* Cabecera del modelo matemático */}
      {activeCase && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {activeCase.modelo_version} · Escenario {SCENARIO_LABELS[selectedScenario].label}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">{activeCase.nombre}</h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1">{activeCase.descripcion}</p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200">
              {activeCase.ecuacion_principal}
            </div>
          </div>
          {result && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">Fuente de parámetros:</span> {result.fuenteDatos}.{' '}
              {SCENARIO_LABELS[selectedScenario].desc}
            </div>
          )}
        </div>
      )}

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Parámetros del escenario</h3>
            <button
              type="button"
              onClick={() => {
                const p = presets?.[selectedCase]?.[selectedScenario]?.params;
                if (p) {
                  setFormParams({ ...p });
                  runCalculation(selectedCase, selectedScenario, p, false);
                }
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            >
              <RotateCcw className="w-3 h-3" /> Restablecer
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {paramFields.map((field) => (
              <div key={field.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">{field.label}</label>
                  {field.unit && <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">{field.unit}</span>}
                </div>
                {field.type === 'select' ? (
                  <select
                    value={String(formParams[field.key] ?? '')}
                    onChange={(e) => setFormParams((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {field.options?.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    step={field.step || 'any'}
                    value={formParams[field.key] ?? ''}
                    onChange={(e) => setFormParams((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-600"
                  />
                )}
              </div>
            ))}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nota del experimento
              </label>
              <input
                type="text"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder="Ej. Corrida de verificación Semana 3"
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => runCalculation(selectedCase, selectedScenario, formParams, true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {loading ? 'Calculando y guardando...' : 'Ejecutar y guardar en SQLite'}
            </button>
            {lastSavedId && (
              <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded px-2.5 py-1.5 text-center">
                ● Experimento #{lastSavedId} persistido en base de datos
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {result && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {result.kpis.map((k) => (
                  <div
                    key={k.label}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{k.label}</div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {k.value}
                      </span>
                      {k.unit && <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">{k.unit}</span>}
                    </div>
                    {k.detail && (
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {k.detail}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <ScientificInteractiveChart
                title={result.charts.solucion.title}
                xLabel={result.charts.solucion.xLabel}
                yLabel={result.charts.solucion.yLabel}
                series={result.charts.solucion.series}
                referenceLineY={result.charts.solucion.referenceLineY}
              />

              <ScientificInteractiveChart
                title={result.charts.error.title}
                xLabel={result.charts.error.xLabel}
                yLabel={result.charts.error.yLabel}
                series={result.charts.error.series}
                logScale={result.charts.error.logScale}
              />
            </>
          )}
        </div>
      </div>

      {/* Tabla comparativa */}
      {result && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Comparación de métodos y teoría de errores transversal
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Haz clic en cualquier fila para inspeccionar su tabla completa de iteraciones o refinamiento.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Familia · Método</th>
                  <th className="py-2 px-2 font-medium">Resultado principal</th>
                  <th className="py-2 px-2 font-medium text-right">Error abs.</th>
                  <th className="py-2 px-2 font-medium text-right">Error rel.</th>
                  <th className="py-2 px-2 font-medium text-right">Error %</th>
                  <th className="py-2 px-2 font-medium text-right">Residual</th>
                  <th className="py-2 pl-2 font-medium text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.ejecuciones.map((ej, idx) => {
                  const isOpen = expandedMethodIdx === idx;
                  const mainVal = Object.entries(ej.valorFinal)
                    .slice(0, 2)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' · ');
                  return (
                    <React.Fragment key={`${ej.familia}-${ej.metodo}`}>
                      <tr
                        onClick={() => setExpandedMethodIdx(isOpen ? null : idx)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                          <div className="inline-flex items-center gap-1.5">
                            {isOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span>{ej.metodo}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                            {ej.familia} · {ej.referencia}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-slate-800 dark:text-slate-200">{mainVal}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200">
                          {ej.errorAbs !== null ? ej.errorAbs.toExponential(2) : '—'}
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                          {ej.errorRel !== null ? ej.errorRel.toExponential(2) : '—'}
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                          {ej.errorPct !== null ? `${ej.errorPct.toFixed(4)}%` : '—'}
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                          {ej.residual !== null ? ej.residual.toExponential(2) : '—'}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap font-medium">
                          {ej.convergio ? (
                            <span className="text-emerald-700 dark:text-emerald-400">● Convergió</span>
                          ) : (
                            <span className="text-red-700 dark:text-red-400">✖ No convergió</span>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                          <td colSpan={7} className="p-3">
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 mb-2">
                              <strong>Sensibilidad / Condición:</strong> {ej.sensibilidad}
                              {ej.numeroCondicion !== null && ` · κ₂(A) = ${ej.numeroCondicion}`}
                              {` · Pasos/Iteraciones registradas: ${ej.iteraciones.length}`}
                            </div>
                            {ej.iteraciones.length > 0 && (
                              <div className="max-h-52 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900">
                                <table className="w-full text-[11px] font-mono tabular-nums">
                                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 sticky top-0">
                                    <tr>
                                      <th className="py-1.5 px-2 text-left">k / n</th>
                                      <th className="py-1.5 px-2 text-left">Aproximación</th>
                                      <th className="py-1.5 px-2 text-right">Residual</th>
                                      <th className="py-1.5 px-2 text-right">Error abs.</th>
                                      <th className="py-1.5 px-2 text-right">Error rel.</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {ej.iteraciones.map((it) => (
                                      <tr key={it.numero}>
                                        <td className="py-1 px-2 text-slate-600 dark:text-slate-400">{it.numero}</td>
                                        <td className="py-1 px-2 text-slate-800 dark:text-slate-200">
                                          {Object.entries(it.aproximacion)
                                            .map(([k, v]) => `${k}=${v}`)
                                            .join(', ')}
                                        </td>
                                        <td className="py-1 px-2 text-right text-slate-700 dark:text-slate-300">
                                          {it.residual !== null ? it.residual.toExponential(2) : '—'}
                                        </td>
                                        <td className="py-1 px-2 text-right text-slate-700 dark:text-slate-300">
                                          {it.errorAbs !== null ? it.errorAbs.toExponential(2) : '—'}
                                        </td>
                                        <td className="py-1 px-2 text-right text-slate-700 dark:text-slate-300">
                                          {it.errorRel !== null ? it.errorRel.toExponential(2) : '—'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dos conclusiones diferenciadas obligatorias */}
      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">01. Conclusión Numérica</div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Precisión, convergencia y estabilidad algorítmica
            </h4>
            <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">{result.conclusionNumerica}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">
              02. Conclusión del Problema
            </div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Significado operativo, variables influyentes y alcance
            </h4>
            <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">{result.conclusionProblema}</p>
          </div>
        </div>
      )}
    </div>
  );
};
