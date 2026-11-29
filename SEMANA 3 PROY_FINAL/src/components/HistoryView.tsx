import React, { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { CaseSlug, ScenarioType, SimulationListItem, SimulationOutput } from '../types';
import { ScientificInteractiveChart } from './InteractiveCharts';

interface HistoryDetail {
  id: number;
  fecha: string;
  usuario_equipo: string;
  estado: string;
  nota: string;
  escenario_tipo: ScenarioType;
  fuente_datos: string;
  caso_slug: CaseSlug;
  caso_nombre: string;
  parametros: Record<string, number | string>;
  storedMethods: {
    id: number;
    familia: string;
    metodo: string;
    convergio: boolean;
    referencia: string;
    valorFinal: Record<string, number | string>;
    metricas: { errorAbs?: number | null; errorRel?: number | null; residual?: number | null };
    iteraciones: { numero: number; aproximacion: Record<string, number | string>; residual: number | null; errorAbs: number | null }[];
  }[];
  recomputed: SimulationOutput;
}

interface RerunVerification {
  simulacionIdOriginal: number;
  coincideGlobal: boolean;
  toleranciaVerificada: number;
  comparisons: {
    metodo: string;
    errorGuardado: number | null;
    errorRelanzado: number | null;
    diferencia: number;
    coincideTolerancia: boolean;
  }[];
}

export const HistoryView: React.FC = () => {
  const [items, setItems] = useState<SimulationListItem[]>([]);
  const [search, setSearch] = useState('');
  const [caseFilter, setCaseFilter] = useState('');
  const [scenarioFilter, setScenarioFilter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<HistoryDetail | null>(null);
  const [rerunResult, setRerunResult] = useState<RerunVerification | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const loadList = async () => {
    setLoadingList(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('q', search);
      if (caseFilter) qs.set('caseSlug', caseFilter);
      if (scenarioFilter) qs.set('scenario', scenarioFilter);
      const r = await fetch(`/api/simulations?${qs.toString()}`);
      const d = await r.json();
      setItems(d.simulations || []);
      if (!selectedId && d.simulations?.length > 0) {
        loadDetail(d.simulations[0].id);
      }
    } finally {
      setLoadingList(false);
    }
  };

  const loadDetail = async (id: number) => {
    setSelectedId(id);
    setRerunResult(null);
    const r = await fetch(`/api/simulations/${id}`);
    const d = await r.json();
    if (d.simulation) setDetail(d.simulation);
  };

  useEffect(() => {
    loadList();
  }, [caseFilter, scenarioFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadList();
  };

  const handleRerunVerify = async () => {
    if (!selectedId) return;
    setVerifying(true);
    try {
      const r = await fetch(`/api/simulations/${selectedId}/rerun`, { method: 'POST' });
      const d = await r.json();
      setRerunResult(d);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Historial de simulaciones persistidas en SQLite
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Recupera cualquier corrida guardada tras reiniciar la aplicación y verifica reproducibilidad exacta dentro de la tolerancia.
            </p>
          </div>
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <select
              value={caseFilter}
              onChange={(e) => setCaseFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded"
            >
              <option value="">Todos los módulos</option>
              <option value="detencion">Módulo 1 · Detención</option>
              <option value="deterioro">Módulo 2 · Deterioro</option>
              <option value="oscilaciones">Módulo 3 · Oscilaciones</option>
              <option value="sensores">Módulo 4 · Sensores</option>
            </select>
            <select
              value={scenarioFilter}
              onChange={(e) => setScenarioFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded"
            >
              <option value="">Todos los escenarios</option>
              <option value="NORMAL">NORMAL</option>
              <option value="ESTRES">ESTRÉS</option>
              <option value="MAL_CONDICIONADO">MAL CONDICIONADO</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar ID o nota..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded w-44"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded hover:bg-slate-800 dark:hover:bg-blue-500"
            >
              Filtrar
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Lista de corridas */}
          <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">Cargando simulaciones...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No se encontraron simulaciones guardadas.
              </div>
            ) : (
              items.map((item) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadDetail(item.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      active ? 'bg-blue-50/70 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">#{item.id}</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.fecha.replace('T', ' ')}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-1 truncate">
                      {item.caso_nombre}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.escenario_tipo} · {item.metodos_convergieron}/{item.num_metodos} métodos OK
                    </div>
                    {item.nota && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 truncate">{item.nota}</div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Detalle recuperado */}
          <div className="lg:col-span-8 space-y-5">
            {!detail ? (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Selecciona una simulación de la lista para inspeccionar parámetros, iteraciones y gráficos guardados.
              </div>
            ) : (
              <>
                <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/60 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      Simulación #{detail.id} · {detail.fecha.replace('T', ' ')} · {detail.usuario_equipo}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {detail.caso_nombre} — {detail.escenario_tipo}
                    </h3>
                    <div className="mt-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      Parámetros recuperados:{' '}
                      {Object.entries(detail.parametros)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(' · ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={handleRerunVerify}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                    Relanzar y verificar coincidencia
                  </button>
                </div>

                {rerunResult && (
                  <div className="border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 rounded-md p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                        {rerunResult.coincideGlobal
                          ? `● Verificación superada: coincidencia exacta dentro de tolerancia (${rerunResult.toleranciaVerificada.toExponential(0)})`
                          : '▲ Diferencia detectada respecto al registro histórico'}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-400">
                        Simulación original #{rerunResult.simulacionIdOriginal}
                      </span>
                    </div>
                    <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded">
                      <table className="w-full text-[11px] font-mono tabular-nums">
                        <thead className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-800">
                          <tr>
                            <th className="py-1.5 px-2.5 text-left">Método</th>
                            <th className="py-1.5 px-2.5 text-right">Error guardado</th>
                            <th className="py-1.5 px-2.5 text-right">Error relanzado</th>
                            <th className="py-1.5 px-2.5 text-right">Diferencia |Δ|</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {rerunResult.comparisons.map((c) => (
                            <tr key={c.metodo}>
                              <td className="py-1.5 px-2.5 text-slate-800 dark:text-slate-200">{c.metodo}</td>
                              <td className="py-1.5 px-2.5 text-right text-slate-700 dark:text-slate-300">
                                {c.errorGuardado !== null ? c.errorGuardado.toExponential(2) : '—'}
                              </td>
                              <td className="py-1.5 px-2.5 text-right text-slate-700 dark:text-slate-300">
                                {c.errorRelanzado !== null ? c.errorRelanzado.toExponential(2) : '—'}
                              </td>
                              <td className="py-1.5 px-2.5 text-right text-emerald-700 dark:text-emerald-400 font-semibold">
                                {c.diferencia.toExponential(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4">
                  <ScientificInteractiveChart
                    title={detail.recomputed.charts.solucion.title}
                    xLabel={detail.recomputed.charts.solucion.xLabel}
                    yLabel={detail.recomputed.charts.solucion.yLabel}
                    series={detail.recomputed.charts.solucion.series}
                    referenceLineY={detail.recomputed.charts.solucion.referenceLineY}
                  />
                  <ScientificInteractiveChart
                    title={detail.recomputed.charts.error.title}
                    xLabel={detail.recomputed.charts.error.xLabel}
                    yLabel={detail.recomputed.charts.error.yLabel}
                    series={detail.recomputed.charts.error.series}
                    logScale={detail.recomputed.charts.error.logScale}
                  />
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-950 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Métodos e iteraciones recuperadas de SQLite ({detail.storedMethods.length} registros)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="py-2 px-3 font-medium">Método</th>
                          <th className="py-2 px-3 font-medium">Valor final</th>
                          <th className="py-2 px-3 font-medium text-right">Error abs.</th>
                          <th className="py-2 px-3 font-medium text-right">Iteraciones en BD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detail.storedMethods.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {m.metodo}
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.familia}</div>
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-300">
                              {Object.entries(m.valorFinal)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(' · ')}
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                              {m.metricas.errorAbs != null ? m.metricas.errorAbs.toExponential(2) : '—'}
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                              {m.iteraciones.length}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
