import React, { useEffect, useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface SchemaInfo {
  sql: string;
  counts: Record<string, number>;
}

const ENTITIES = [
  {
    name: 'caso_estudio',
    x: 20,
    y: 20,
    fields: ['id (PK)', 'slug (UNIQUE)', 'nombre', 'modelo_version', 'ecuacion_principal'],
  },
  {
    name: 'escenario',
    x: 270,
    y: 20,
    fields: ['id (PK)', 'caso_id (FK)', 'tipo', 'parametros_json', 'fuente_datos'],
  },
  {
    name: 'simulacion',
    x: 520,
    y: 20,
    fields: ['id (PK)', 'escenario_id (FK)', 'fecha', 'usuario_equipo', 'estado', 'parametros_usados_json'],
  },
  {
    name: 'ejecucion_metodo',
    x: 520,
    y: 210,
    fields: ['id (PK)', 'simulacion_id (FK)', 'familia', 'metodo', 'tolerancia', 'paso', 'convergio'],
  },
  {
    name: 'iteracion_resultado',
    x: 270,
    y: 210,
    fields: ['id (PK)', 'ejecucion_id (FK)', 'numero', 'aproximacion_json', 'residual', 'error_abs', 'error_rel'],
  },
  {
    name: 'resultado_resumen',
    x: 20,
    y: 210,
    fields: ['id (PK)', 'ejecucion_id (FK)', 'referencia', 'valor_json', 'metrica_error_json', 'conclusion_numerica', 'conclusion_problema'],
  },
  {
    name: 'tarea_semana',
    x: 20,
    y: 410,
    fields: ['id (PK)', 'semana (1..3)', 'codigo', 'criterio_rubrica', 'puntos', 'estado', 'progreso_pct', 'caso_id (FK)'],
  },
  {
    name: 'progreso_historial',
    x: 340,
    y: 410,
    fields: ['id (PK)', 'fecha', 'semana', 'tareas_completadas', 'puntos_acumulados', 'escenarios_validados'],
  },
];

export const DatabaseSchemaView: React.FC = () => {
  const [schema, setSchema] = useState<SchemaInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/schema')
      .then((r) => r.json())
      .then((d) => setSchema(d))
      .catch(() => {});
  }, []);

  const handleCopy = () => {
    if (!schema?.sql) return;
    navigator.clipboard.writeText(schema.sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Modelo Entidad-Relación (DER) y Base de Datos SQLite
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Conteo de registros activos en <span className="font-mono">simtele_risk.db</span> para las 6 tablas obligatorias y seguimiento semanal.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950 p-3">
          <svg viewBox="0 0 770 575" className="w-full min-w-[680px] h-auto">
            <g className="stroke-slate-500 dark:stroke-slate-600" strokeWidth={1.5} fill="none">
              <path d="M 220 65 L 270 65" />
              <path d="M 470 65 L 520 65" />
              <path d="M 620 155 L 620 210" />
              <path d="M 520 265 L 470 265" />
              <path d="M 520 315 L 495 315 L 495 375 L 120 375 L 120 355" />
              <path d="M 15 95 L 6 95 L 6 460 L 20 460" strokeDasharray="4 3" />
            </g>

            {ENTITIES.map((ent) => {
              const rowCount = schema?.counts?.[ent.name] ?? 0;
              const boxH = 34 + ent.fields.length * 16;
              return (
                <g key={ent.name} transform={`translate(${ent.x}, ${ent.y})`}>
                  <rect
                    width={205}
                    height={boxH}
                    rx={6}
                    className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
                    strokeWidth={1.2}
                  />
                  <rect width={205} height={26} rx={6} className="fill-slate-900 dark:fill-slate-800" />
                  <rect y={16} width={205} height={10} className="fill-slate-900 dark:fill-slate-800" />
                  <text x={10} y={17} className="fill-white text-[11px] font-mono font-semibold">
                    {ent.name}
                  </text>
                  <text x={195} y={17} textAnchor="end" className="fill-blue-300 text-[10px] font-mono tabular-nums">
                    {rowCount} reg.
                  </text>
                  {ent.fields.map((f, idx) => (
                    <text
                      key={f}
                      x={10}
                      y={44 + idx * 16}
                      className={`text-[10px] font-mono ${
                        f.includes('PK')
                          ? 'fill-blue-700 dark:fill-blue-400 font-semibold'
                          : f.includes('FK')
                          ? 'fill-emerald-700 dark:fill-emerald-400'
                          : 'fill-slate-600 dark:fill-slate-300'
                      }`}
                    >
                      {f}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Script DDL relacional (server/schema.sql)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Definición ejecutada automáticamente al iniciar el servidor Express.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded hover:bg-slate-800 dark:hover:bg-blue-500 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'SQL copiado' : 'Copiar SQL'}
          </button>
        </div>
        <pre className="p-4 bg-slate-950 text-slate-100 border border-slate-800 rounded-md text-[11px] font-mono overflow-x-auto max-h-96 leading-relaxed">
          {schema?.sql || 'Cargando script SQL...'}
        </pre>
      </div>
    </div>
  );
};
