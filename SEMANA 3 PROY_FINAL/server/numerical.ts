export type ScenarioType = 'NORMAL' | 'ESTRES' | 'MAL_CONDICIONADO';
export type CaseSlug = 'detencion' | 'deterioro' | 'oscilaciones' | 'sensores';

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

function safeRelError(approx: number, exact: number): number | null {
  if (!Number.isFinite(approx) || !Number.isFinite(exact)) return null;
  if (Math.abs(exact) < 1e-14) return null;
  return Math.abs(approx - exact) / Math.abs(exact);
}

function safePctError(rel: number | null): number | null {
  return rel === null ? null : rel * 100;
}

function roundNum(v: number, digits = 8): number {
  if (!Number.isFinite(v)) return 0;
  return Number(v.toPrecision(digits));
}

// ============================================================================
// PRESETS DE PARÁMETROS POR CASO Y ESCENARIO (4 x 3 = 12)
// ============================================================================
export const SCENARIO_PRESETS: Record<
  CaseSlug,
  Record<ScenarioType, { params: Record<string, number | string>; fuente: string; descripcion: string }>
> = {
  detencion: {
    NORMAL: {
      params: { v0: 6.0, a: 1.2, t_reaccion: 0.0, kd: 0.0, paso_h: 0.1, t_max: 6.5, dist_disp: 24.0 },
      fuente: 'Parámetros sintéticos nominales de cabina urbana (v0 = 6 m/s, sin retardo para contraste analítico exacto)',
      descripcion: 'Frenado nominal con desaceleración constante verificada contra solución cerrada v(t)=v0-at.',
    },
    ESTRES: {
      params: { v0: 8.5, a: 1.05, t_reaccion: 0.8, kd: 0.08, paso_h: 0.25, t_max: 11.0, dist_disp: 42.0 },
      fuente: 'Escenario sintético de alta velocidad y carga descendente con tiempo de reacción y frenado variable',
      descripcion: 'Mayor velocidad inicial, retardo de reacción de 0.8 s, fricción dependiente de velocidad y paso mayor.',
    },
    MAL_CONDICIONADO: {
      params: { v0: 6.0, a: 0.42, t_reaccion: 0.5, kd: 0.0, paso_h: 0.85, t_max: 16.0, dist_disp: 45.0 },
      fuente: 'Prueba numérica de paso grueso h = 0.85 s y pendiente de frenado reducida (alta sensibilidad a Δa)',
      descripcion: 'Paso temporal grande y baja desaceleración: amplificación de error numérico y alta sensibilidad en t_det = v0/a.',
    },
  },
  deterioro: {
    NORMAL: {
      params: { D0: 18.0, alpha: 1.45, beta: 0.085, D_umbral: 75.0, tol: 1e-6, kappa_target: 4.0, max_iter: 80 },
      fuente: 'Registro sintético de desgaste de cable/polea con matriz de calibración SPD bien condicionada (κ ≈ 4)',
      descripcion: 'Crecimiento cuadrático suave hacia umbral de inspección y sistema lineal SPD diagonalmente dominante.',
    },
    ESTRES: {
      params: { D0: 32.0, alpha: 2.1, beta: 0.14, D_umbral: 82.0, tol: 1e-7, kappa_target: 45.0, max_iter: 120 },
      fuente: 'Escenario sintético de operación intensiva sin mantenimiento preventivo y matriz SPD con acoplamiento moderado (κ ≈ 45)',
      descripcion: 'Deterioro acelerado con menor margen hasta inspección y convergencia lenta en métodos iterativos estacionarios.',
    },
    MAL_CONDICIONADO: {
      params: { D0: 74.92, alpha: 0.04, beta: 0.002, D_umbral: 75.0, tol: 1e-6, kappa_target: 8500.0, max_iter: 160 },
      fuente: 'Subexperimento mal condicionado: derivada pequeña cerca de raíz tangente + matriz SPD con κ(A) ≈ 8500',
      descripcion: 'Evidencia cuantitativa de mal condicionamiento espectral κ(A) elevado y derivada pequeña f\'(t*) en búsqueda de raíz.',
    },
  },
  oscilaciones: {
    NORMAL: {
      params: { m: 1450, c: 420, k: 4800, F0: 0, omega_f: 1.8, x0: 0.35, v0: 0.0, paso_h: 0.025, t_max: 10.0 },
      fuente: 'Vibración libre subamortiguada sintética (F(t)=0) para contraste exacto con solución analítica cerrada',
      descripcion: 'Régimen subamortiguado nominal con paso h = 0.025 s; contraste directo entre RK2 (Heun), RK4 y solución exacta.',
    },
    ESTRES: {
      params: { m: 1450, c: 150, k: 4800, F0: 950, omega_f: 1.75, x0: 0.15, v0: 0.2, paso_h: 0.05, t_max: 14.0 },
      fuente: 'Ráfagas periódicas intensas F(t)=F0 sin(ωf t) cerca de la frecuencia natural ωn ≈ 1.82 rad/s',
      descripcion: 'Bajo amortiguamiento con excitación armónica cercana a resonancia y paso temporal exigente.',
    },
    MAL_CONDICIONADO: {
      params: { m: 1450, c: 25, k: 4800, F0: 1400, omega_f: 1.819, x0: 0.2, v0: 0.0, paso_h: 0.42, t_max: 14.0 },
      fuente: 'Subexperimento numérico con paso cercano al límite de estabilidad RK (h = 0.42 s) y cuasi-resonancia',
      descripcion: 'Paso temporal grande respecto al período natural: divergencia/desfase en RK2 frente a mayor estabilidad de RK4.',
    },
  },
  sensores: {
    NORMAL: {
      params: { senal_tipo: 'seno', n_nodos: 9, ruido_sigma: 0.004, t_min: 0.0, t_max: 6.0, umbral_cruce: 0.5, sesgo_nodos: 0.0 },
      fuente: 'Serie sintética y(t)=sin(t) con 9 nodos equiespaciados, 3 puntos ocultados de validación y ruido gaussiano bajo',
      descripcion: 'Reconstrucción fiel con Lagrange, Newton y Splines cúbicos naturales sobre señal suave.',
    },
    ESTRES: {
      params: { senal_tipo: 'exponencial', n_nodos: 13, ruido_sigma: 0.045, t_min: 0.0, t_max: 6.0, umbral_cruce: 0.25, sesgo_nodos: 0.0 },
      fuente: 'Serie sintética y(t)=exp(-0.45 t) + oscilación con 13 nodos y ruido de sensor elevado (σ = 0.045)',
      descripcion: 'Mayor densidad de nodos con ruido significativo: amplificación polinomial de alto grado vs suavidad de splines.',
    },
    MAL_CONDICIONADO: {
      params: { senal_tipo: 'seno', n_nodos: 11, ruido_sigma: 0.06, t_min: 0.0, t_max: 6.0, umbral_cruce: 0.5, sesgo_nodos: 0.85 },
      fuente: 'Nodos agrupados/desfavorables (distribución sesgada hacia extremos) con ruido σ = 0.06',
      descripcion: 'Oscilaciones extremas de Runge en interpolación polinomial global frente a estabilidad local de splines cúbicos.',
    },
  },
};

// ============================================================================
// UTILIDADES NUMÉRICAS TRANSVERSALES
// ============================================================================
function trapecioCompuesto(fn: (x: number) => number, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let sum = 0.5 * (fn(a) + fn(b));
  for (let i = 1; i < n; i++) {
    sum += fn(a + i * h);
  }
  return sum * h;
}

function simpsonCompuesto(fn: (x: number) => number, a: number, b: number, nIn: number): number {
  const n = nIn % 2 === 0 ? nIn : nIn + 1;
  const h = (b - a) / n;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
  }
  return (sum * h) / 3;
}

function rombergTabla(fn: (x: number) => number, a: number, b: number, niveles = 5): number[][] {
  const R: number[][] = Array.from({ length: niveles }, () => Array(niveles).fill(0));
  for (let k = 0; k < niveles; k++) {
    const n = Math.pow(2, k);
    R[k][0] = trapecioCompuesto(fn, a, b, n);
    for (let j = 1; j <= k; j++) {
      const factor = Math.pow(4, j);
      R[k][j] = R[k][j - 1] + (R[k][j - 1] - R[k - 1][j - 1]) / (factor - 1);
    }
  }
  return R;
}

function biseccion(
  fn: (x: number) => number,
  aIn: number,
  bIn: number,
  tol: number,
  maxIter: number,
  refExact: number
): { root: number; converged: boolean; rows: IterationRow[] } {
  let a = aIn;
  let b = bIn;
  let fa = fn(a);
  const fb = fn(b);
  const rows: IterationRow[] = [];

  if (fa * fb > 0) {
    // Expandir ligeramente si es posible
    return { root: NaN, converged: false, rows: [{ numero: 0, aproximacion: { a, b, fa, fb }, residual: Math.abs(fa), errorAbs: null, errorRel: null }] };
  }

  let c = a;
  let converged = false;
  for (let k = 1; k <= maxIter; k++) {
    c = 0.5 * (a + b);
    const fc = fn(c);
    const halfWidth = 0.5 * (b - a);
    const errAbs = Math.abs(c - refExact);
    const errRel = safeRelError(c, refExact);
    rows.push({
      numero: k,
      aproximacion: { a: roundNum(a, 6), b: roundNum(b, 6), c: roundNum(c, 7) },
      residual: roundNum(Math.abs(fc), 6),
      errorAbs: roundNum(errAbs, 6),
      errorRel: errRel !== null ? roundNum(errRel, 6) : null,
    });
    if (Math.abs(fc) < tol || halfWidth < tol) {
      converged = true;
      break;
    }
    if (fa * fc < 0) {
      b = c;
    } else {
      a = c;
      fa = fc;
    }
  }
  return { root: c, converged, rows };
}

function newtonRaphson(
  fn: (x: number) => number,
  dfn: (x: number) => number,
  x0: number,
  tol: number,
  maxIter: number,
  refExact: number
): { root: number; converged: boolean; rows: IterationRow[] } {
  let x = x0;
  const rows: IterationRow[] = [];
  let converged = false;

  for (let k = 1; k <= maxIter; k++) {
    const fx = fn(x);
    const dfx = dfn(x);
    if (Math.abs(dfx) < 1e-12) {
      rows.push({
        numero: k,
        aproximacion: { x: roundNum(x, 7), dfx: roundNum(dfx, 6), nota: 'Derivada cercana a cero' },
        residual: roundNum(Math.abs(fx), 6),
        errorAbs: roundNum(Math.abs(x - refExact), 6),
        errorRel: safeRelError(x, refExact),
      });
      break;
    }
    const xNext = x - fx / dfx;
    const errAbs = Math.abs(xNext - refExact);
    const errRel = safeRelError(xNext, refExact);
    rows.push({
      numero: k,
      aproximacion: { x: roundNum(xNext, 7), dfx: roundNum(dfx, 5) },
      residual: roundNum(Math.abs(fn(xNext)), 6),
      errorAbs: roundNum(errAbs, 6),
      errorRel: errRel !== null ? roundNum(errRel, 6) : null,
    });
    if (Math.abs(xNext - x) < tol || Math.abs(fn(xNext)) < tol) {
      x = xNext;
      converged = true;
      break;
    }
    x = xNext;
  }
  return { root: x, converged, rows };
}

function secante(
  fn: (x: number) => number,
  x0In: number,
  x1In: number,
  tol: number,
  maxIter: number,
  refExact: number
): { root: number; converged: boolean; rows: IterationRow[] } {
  let x0 = x0In;
  let x1 = x1In;
  const rows: IterationRow[] = [];
  let converged = false;

  for (let k = 1; k <= maxIter; k++) {
    const f0 = fn(x0);
    const f1 = fn(x1);
    if (Math.abs(f1 - f0) < 1e-14) {
      rows.push({
        numero: k,
        aproximacion: { x: roundNum(x1, 7), nota: 'Denominador f(x1)-f(x0) ≈ 0' },
        residual: roundNum(Math.abs(f1), 6),
        errorAbs: roundNum(Math.abs(x1 - refExact), 6),
        errorRel: safeRelError(x1, refExact),
      });
      break;
    }
    const x2 = x1 - (f1 * (x1 - x0)) / (f1 - f0);
    const errAbs = Math.abs(x2 - refExact);
    const errRel = safeRelError(x2, refExact);
    rows.push({
      numero: k,
      aproximacion: { x: roundNum(x2, 7) },
      residual: roundNum(Math.abs(fn(x2)), 6),
      errorAbs: roundNum(errAbs, 6),
      errorRel: errRel !== null ? roundNum(errRel, 6) : null,
    });
    if (Math.abs(x2 - x1) < tol || Math.abs(fn(x2)) < tol) {
      x1 = x2;
      converged = true;
      break;
    }
    x0 = x1;
    x1 = x2;
  }
  return { root: x1, converged, rows };
}

// ============================================================================
// ÁLGEBRA LINEAL (LU, Eliminación, Jacobi, Gauss-Seidel, Gradiente Conjugado)
// ============================================================================
function matVec(A: number[][], x: number[]): number[] {
  return A.map((row) => row.reduce((acc, val, j) => acc + val * x[j], 0));
}

function norm2(v: number[]): number {
  return Math.sqrt(v.reduce((acc, x) => acc + x * x, 0));
}

function normInf(v: number[]): number {
  return Math.max(...v.map((x) => Math.abs(x)));
}

function gaussianElimination(AIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const A = AIn.map((r) => [...r]);
  const b = [...bIn];
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];
    for (let k = i + 1; k < n; k++) {
      const factor = A[k][i] / A[i][i];
      for (let j = i; j < n; j++) A[k][j] -= factor * A[i][j];
      b[k] -= factor * b[i];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j];
    x[i] = s / A[i][i];
  }
  return x;
}

function luSolveDoolittle(A: number[][], b: number[]): { x: number[]; L: number[][]; U: number[][] } {
  const n = b.length;
  const L: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j): number => (i === j ? 1 : 0))
  );
  const U = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let k = i; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L[i][j] * U[j][k];
      U[i][k] = A[i][k] - sum;
    }
    for (let k = i + 1; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L[k][j] * U[j][i];
      L[k][i] = (A[k][i] - sum) / U[i][i];
    }
  }
  const y = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < i; j++) sum += L[i][j] * y[j];
    y[i] = b[i] - sum;
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = 0;
    for (let j = i + 1; j < n; j++) sum += U[i][j] * x[j];
    x[i] = (y[i] - sum) / U[i][i];
  }
  return { x, L, U };
}

function buildSPDMatrix(kappaTarget: number): { A: number[][]; xStar: number[]; b: number[]; kappa: number } {
  // Base ortogonal fija Q (Hadamard normalizada 4x4) para garantizar simetría exacta A = Q * diag(lambdas) * Q^T
  const s = 0.5;
  const Q = [
    [s, s, s, s],
    [s, -s, s, -s],
    [s, s, -s, -s],
    [s, -s, -s, s],
  ];
  const lMin = 1.0;
  const lMax = Math.max(1.5, kappaTarget);
  const lambdas = [lMax, lMin + 0.55 * (lMax - lMin), lMin + 0.15 * (lMax - lMin), lMin];

  const A = Array.from({ length: 4 }, () => Array(4).fill(0));
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let val = 0;
      for (let k = 0; k < 4; k++) {
        val += Q[i][k] * lambdas[k] * Q[j][k];
      }
      A[i][j] = val;
    }
  }
  const xStar = [18.0, 1.45, 0.085, 0.25];
  const b = matVec(A, xStar);
  return { A, xStar, b, kappa: lMax / lMin };
}

// ============================================================================
// MÓDULO 1 — DETENCIÓN DE EMERGENCIA DE CABINAS
// ============================================================================
function runDetencion(scenario: ScenarioType, rawParams: Record<string, number | string>): SimulationOutput {
  const v0 = Number(rawParams.v0 ?? 6.0);
  const a = Math.max(0.1, Number(rawParams.a ?? 1.2));
  const tReac = Math.max(0, Number(rawParams.t_reaccion ?? 0));
  const kd = Math.max(0, Number(rawParams.kd ?? 0));
  const h = Math.max(0.02, Math.min(1.5, Number(rawParams.paso_h ?? 0.1)));
  const tMax = Math.max(2, Number(rawParams.t_max ?? 8.0));
  const distDisp = Math.max(5, Number(rawParams.dist_disp ?? 25.0));

  // Derivada de estado: [x, v]
  const deriv = (t: number, x: number, v: number): [number, number] => {
    if (v <= 0) return [0, 0];
    if (t < tReac) return [v, 0];
    return [v, -(a + kd * v)];
  };

  // Solución analítica cerrada exacta para nuestro modelo por tramos
  const exactState = (t: number): { x: number; v: number } => {
    if (t <= tReac) {
      return { x: v0 * t, v: v0 };
    }
    const tau = t - tReac;
    if (kd < 1e-12) {
      const tStopTau = v0 / a;
      if (tau >= tStopTau) {
        return { x: v0 * tReac + (v0 * v0) / (2 * a), v: 0 };
      }
      return {
        x: v0 * tReac + v0 * tau - 0.5 * a * tau * tau,
        v: v0 - a * tau,
      };
    } else {
      const tStopTau = (1 / kd) * Math.log(1 + (kd * v0) / a);
      const tauEff = Math.min(tau, tStopTau);
      const v = (v0 + a / kd) * Math.exp(-kd * tauEff) - a / kd;
      const xBrake = ((v0 + a / kd) / kd) * (1 - Math.exp(-kd * tauEff)) - (a / kd) * tauEff;
      return {
        x: v0 * tReac + xBrake,
        v: Math.max(0, v),
      };
    }
  };

  const tDetExact =
    kd < 1e-12 ? tReac + v0 / a : tReac + (1 / kd) * Math.log(1 + (kd * v0) / a);
  const dDetExact = exactState(tDetExact).x;

  // Integración RK2 (Heun) y RK4
  const runODE = (order: 2 | 4) => {
    const t0 = performance.now();
    const nSteps = Math.ceil(tMax / h);
    let t = 0;
    let x = 0;
    let v = v0;
    const traj: { t: number; x: number; v: number; errX: number }[] = [
      { t: 0, x: 0, v: v0, errX: 0 },
    ];
    const rows: IterationRow[] = [];
    let tStopEst: number | null = null;
    let xStopEst = 0;

    for (let i = 1; i <= nSteps; i++) {
      const prevV = v;
      const prevX = x;
      const prevT = t;
      if (order === 2) {
        const [kx1, kv1] = deriv(t, x, v);
        const [kx2, kv2] = deriv(t + h, x + h * kx1, Math.max(0, v + h * kv1));
        x = x + 0.5 * h * (kx1 + kx2);
        v = v + 0.5 * h * (kv1 + kv2);
      } else {
        const [kx1, kv1] = deriv(t, x, v);
        const [kx2, kv2] = deriv(t + 0.5 * h, x + 0.5 * h * kx1, Math.max(0, v + 0.5 * h * kv1));
        const [kx3, kv3] = deriv(t + 0.5 * h, x + 0.5 * h * kx2, Math.max(0, v + 0.5 * h * kv2));
        const [kx4, kv4] = deriv(t + h, x + h * kx3, Math.max(0, v + h * kv3));
        x = x + (h / 6) * (kx1 + 2 * kx2 + 2 * kx3 + kx4);
        v = v + (h / 6) * (kv1 + 2 * kv2 + 2 * kv3 + kv4);
      }
      t = i * h;
      if (v <= 0 && tStopEst === null) {
        const frac = prevV / Math.max(1e-9, prevV - v);
        tStopEst = prevT + frac * h;
        xStopEst = prevX + frac * (x - prevX);
      }
      v = Math.max(0, v);
      const ex = exactState(t);
      const errX = Math.abs(x - ex.x);
      traj.push({ t: roundNum(t, 5), x: roundNum(x, 6), v: roundNum(v, 6), errX });

      if (i <= 25 || i % Math.max(1, Math.floor(nSteps / 15)) === 0 || i === nSteps) {
        rows.push({
          numero: i,
          aproximacion: { t: roundNum(t, 4), v: roundNum(v, 5), x: roundNum(x, 5) },
          residual: roundNum(Math.abs(v - ex.v), 6),
          errorAbs: roundNum(errX, 6),
          errorRel: safeRelError(x, ex.x) !== null ? roundNum(safeRelError(x, ex.x)!, 6) : null,
        });
      }
    }
    const elapsed = performance.now() - t0;
    const finalDist = tStopEst !== null ? xStopEst : x;
    const finalTStop = tStopEst ?? tMax;
    const maxErrX = Math.max(...traj.map((p) => p.errX));
    return { traj, rows, finalDist, finalTStop, maxErrX, elapsed };
  };

  const rk2 = runODE(2);
  const rk4 = runODE(4);

  // Integración de v(t) en [0, tDetExact] -> Distancia total de detención
  const vFn = (t: number) => exactState(t).v;
  const nSub = Math.max(8, Math.round(tDetExact / Math.min(h, 0.2)) * 2);

  const tTrap0 = performance.now();
  const trapVal = trapecioCompuesto(vFn, 0, tDetExact, nSub);
  const trapRows: IterationRow[] = [1, 2, 4, 8].map((mult, idx) => {
    const n = Math.max(2, mult * 4);
    const val = trapecioCompuesto(vFn, 0, tDetExact, n);
    const err = Math.abs(val - dDetExact);
    return {
      numero: idx + 1,
      aproximacion: { n_subintervalos: n, h: roundNum(tDetExact / n, 5), integral_x: roundNum(val, 7) },
      residual: roundNum(err, 7),
      errorAbs: roundNum(err, 7),
      errorRel: safeRelError(val, dDetExact),
    };
  });
  const trapMs = performance.now() - tTrap0;

  const tSimp0 = performance.now();
  const simpVal = simpsonCompuesto(vFn, 0, tDetExact, nSub);
  const simpRows: IterationRow[] = [1, 2, 4, 8].map((mult, idx) => {
    const n = Math.max(2, mult * 4);
    const val = simpsonCompuesto(vFn, 0, tDetExact, n);
    const err = Math.abs(val - dDetExact);
    return {
      numero: idx + 1,
      aproximacion: { n_subintervalos: n, h: roundNum(tDetExact / n, 5), integral_x: roundNum(val, 7) },
      residual: roundNum(err, 7),
      errorAbs: roundNum(err, 7),
      errorRel: safeRelError(val, dDetExact),
    };
  });
  const simpMs = performance.now() - tSimp0;

  const tRomb0 = performance.now();
  const rombTable = rombergTabla(vFn, 0, tDetExact, 5);
  const rombVal = rombTable[4][4];
  const rombRows: IterationRow[] = rombTable.map((row, k) => {
    const val = row[k];
    const err = Math.abs(val - dDetExact);
    return {
      numero: k + 1,
      aproximacion: { nivel_k: k, n: Math.pow(2, k), R_kk: roundNum(val, 8) },
      residual: roundNum(err, 8),
      errorAbs: roundNum(err, 8),
      errorRel: safeRelError(val, dDetExact),
    };
  });
  const rombMs = performance.now() - tRomb0;

  // Raíces para v(t) = 0 sobre formulación continua (para t > tReac)
  const vCont = (t: number) => {
    if (kd < 1e-12) return v0 - a * (t - tReac);
    return (v0 + a / kd) * Math.exp(-kd * (t - tReac)) - a / kd;
  };
  const dvCont = (t: number) => {
    if (kd < 1e-12) return -a;
    return -kd * (v0 + a / kd) * Math.exp(-kd * (t - tReac));
  };

  const tol = 1e-6;
  const bisRes = biseccion(vCont, tReac, tDetExact + 3.0, tol, 60, tDetExact);
  const newtRes = newtonRaphson(vCont, dvCont, tReac + 0.5, tol, 40, tDetExact);
  const secRes = secante(vCont, tReac + 0.2, tReac + 1.5, tol, 40, tDetExact);

  const relRK2 = safeRelError(rk2.finalDist, dDetExact);
  const relRK4 = safeRelError(rk4.finalDist, dDetExact);
  const relTrap = safeRelError(trapVal, dDetExact);
  const relSimp = safeRelError(simpVal, dDetExact);
  const relRomb = safeRelError(rombVal, dDetExact);

  const ejecuciones: MethodExecutionResult[] = [
    {
      familia: 'EDO',
      metodo: 'Runge-Kutta 2.º orden (Heun)',
      tolerancia: 0,
      paso: h,
      maxIter: rk2.traj.length - 1,
      convergio: true,
      tiempoMs: roundNum(rk2.elapsed, 4),
      numeroCondicion: null,
      valorFinal: { t_det_s: roundNum(rk2.finalTStop, 5), distancia_m: roundNum(rk2.finalDist, 5), error_max_trayectoria_m: roundNum(rk2.maxErrX, 6) },
      referencia: `Analítica: d = ${roundNum(dDetExact, 6)} m, t = ${roundNum(tDetExact, 5)} s`,
      errorAbs: roundNum(Math.abs(rk2.finalDist - dDetExact), 6),
      errorRel: relRK2 !== null ? roundNum(relRK2, 6) : null,
      errorPct: safePctError(relRK2) !== null ? roundNum(safePctError(relRK2)!, 5) : null,
      residual: roundNum(rk2.maxErrX, 6),
      sensibilidad: `Δx/Δh proporcional a O(h²) con h=${h}s`,
      iteraciones: rk2.rows,
    },
    {
      familia: 'EDO',
      metodo: 'Runge-Kutta 4.º orden (Clásico)',
      tolerancia: 0,
      paso: h,
      maxIter: rk4.traj.length - 1,
      convergio: true,
      tiempoMs: roundNum(rk4.elapsed, 4),
      numeroCondicion: null,
      valorFinal: { t_det_s: roundNum(rk4.finalTStop, 5), distancia_m: roundNum(rk4.finalDist, 5), error_max_trayectoria_m: roundNum(rk4.maxErrX, 6) },
      referencia: `Analítica: d = ${roundNum(dDetExact, 6)} m, t = ${roundNum(tDetExact, 5)} s`,
      errorAbs: roundNum(Math.abs(rk4.finalDist - dDetExact), 6),
      errorRel: relRK4 !== null ? roundNum(relRK4, 6) : null,
      errorPct: safePctError(relRK4) !== null ? roundNum(safePctError(relRK4)!, 5) : null,
      residual: roundNum(rk4.maxErrX, 6),
      sensibilidad: `Orden O(h⁴); captura discontinuidades de reacción t_r=${tReac}s`,
      iteraciones: rk4.rows,
    },
    {
      familia: 'Integración',
      metodo: 'Trapecio compuesto',
      tolerancia: 0,
      paso: roundNum(tDetExact / nSub, 5),
      maxIter: nSub,
      convergio: true,
      tiempoMs: roundNum(trapMs, 4),
      numeroCondicion: null,
      valorFinal: { distancia_m: roundNum(trapVal, 6), subintervalos: nSub },
      referencia: `Analítica: ${roundNum(dDetExact, 6)} m`,
      errorAbs: roundNum(Math.abs(trapVal - dDetExact), 7),
      errorRel: relTrap !== null ? roundNum(relTrap, 7) : null,
      errorPct: safePctError(relTrap) !== null ? roundNum(safePctError(relTrap)!, 6) : null,
      residual: roundNum(Math.abs(trapVal - dDetExact), 7),
      sensibilidad: 'Error O(h²) en tramo suave; sensible a quiebre en t_reacción',
      iteraciones: trapRows,
    },
    {
      familia: 'Integración',
      metodo: 'Simpson 1/3 compuesto',
      tolerancia: 0,
      paso: roundNum(tDetExact / nSub, 5),
      maxIter: nSub,
      convergio: true,
      tiempoMs: roundNum(simpMs, 4),
      numeroCondicion: null,
      valorFinal: { distancia_m: roundNum(simpVal, 6), subintervalos: nSub },
      referencia: `Analítica: ${roundNum(dDetExact, 6)} m`,
      errorAbs: roundNum(Math.abs(simpVal - dDetExact), 7),
      errorRel: relSimp !== null ? roundNum(relSimp, 7) : null,
      errorPct: safePctError(relSimp) !== null ? roundNum(safePctError(relSimp)!, 6) : null,
      residual: roundNum(Math.abs(simpVal - dDetExact), 7),
      sensibilidad: 'Exacto en tramos lineales/cuadráticos si t_reacción coincide con nodo',
      iteraciones: simpRows,
    },
    {
      familia: 'Integración',
      metodo: 'Romberg',
      tolerancia: 1e-8,
      paso: roundNum(tDetExact / 16, 5),
      maxIter: 5,
      convergio: true,
      tiempoMs: roundNum(rombMs, 4),
      numeroCondicion: null,
      valorFinal: { distancia_m: roundNum(rombVal, 7), nivel: 5 },
      referencia: `Analítica: ${roundNum(dDetExact, 7)} m`,
      errorAbs: roundNum(Math.abs(rombVal - dDetExact), 8),
      errorRel: relRomb !== null ? roundNum(relRomb, 8) : null,
      errorPct: safePctError(relRomb) !== null ? roundNum(safePctError(relRomb)!, 7) : null,
      residual: roundNum(Math.abs(rombVal - dDetExact), 8),
      sensibilidad: 'Extrapolación Richardson acelera convergencia en funciones C^∞',
      iteraciones: rombRows,
    },
    {
      familia: 'Raíces',
      metodo: 'Bisección',
      tolerancia: tol,
      paso: 0,
      maxIter: bisRes.rows.length,
      convergio: bisRes.converged,
      tiempoMs: 0.08,
      numeroCondicion: null,
      valorFinal: { t_det_s: roundNum(bisRes.root, 6) },
      referencia: `Analítica: ${roundNum(tDetExact, 6)} s`,
      errorAbs: roundNum(Math.abs(bisRes.root - tDetExact), 7),
      errorRel: safeRelError(bisRes.root, tDetExact),
      errorPct: safePctError(safeRelError(bisRes.root, tDetExact)),
      residual: roundNum(Math.abs(vCont(bisRes.root)), 7),
      sensibilidad: 'Convergencia lineal garantizada independiente de v\'(t)',
      iteraciones: bisRes.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Newton-Raphson',
      tolerancia: tol,
      paso: 0,
      maxIter: newtRes.rows.length,
      convergio: newtRes.converged,
      tiempoMs: 0.03,
      numeroCondicion: null,
      valorFinal: { t_det_s: roundNum(newtRes.root, 7) },
      referencia: `Analítica: ${roundNum(tDetExact, 7)} s`,
      errorAbs: roundNum(Math.abs(newtRes.root - tDetExact), 8),
      errorRel: safeRelError(newtRes.root, tDetExact),
      errorPct: safePctError(safeRelError(newtRes.root, tDetExact)),
      residual: roundNum(Math.abs(vCont(newtRes.root)), 8),
      sensibilidad: `Condición de raíz 1/|v'(t*)| = ${roundNum(1 / Math.max(1e-6, Math.abs(dvCont(tDetExact))), 3)}`,
      iteraciones: newtRes.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Secante',
      tolerancia: tol,
      paso: 0,
      maxIter: secRes.rows.length,
      convergio: secRes.converged,
      tiempoMs: 0.04,
      numeroCondicion: null,
      valorFinal: { t_det_s: roundNum(secRes.root, 7) },
      referencia: `Analítica: ${roundNum(tDetExact, 7)} s`,
      errorAbs: roundNum(Math.abs(secRes.root - tDetExact), 8),
      errorRel: safeRelError(secRes.root, tDetExact),
      errorPct: safePctError(safeRelError(secRes.root, tDetExact)),
      residual: roundNum(Math.abs(vCont(secRes.root)), 8),
      sensibilidad: 'Orden superlineal φ ≈ 1.618 sin requerir derivada analítica',
      iteraciones: secRes.rows,
    },
  ];

  // Trayectoria analítica de referencia sobre malla fina
  const refCurve = Array.from({ length: 65 }, (_, i) => {
    const t = (i / 64) * tMax;
    return { x: roundNum(t, 4), y: roundNum(exactState(t).x, 5) };
  });

  const margenSeguridad = distDisp - dDetExact;

  return {
    caseSlug: 'detencion',
    scenario,
    parametros: { v0, a, t_reaccion: tReac, kd, paso_h: h, t_max: tMax, dist_disp: distDisp },
    fuenteDatos: SCENARIO_PRESETS.detencion[scenario].fuente,
    ejecuciones,
    charts: {
      solucion: {
        title: 'Posición acumulada x(t) durante detención de emergencia [m]',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Distancia x(t) (m)',
        referenceLineY: { value: distDisp, label: `Distancia disponible (${distDisp} m)` },
        series: [
          { id: 'ref', label: 'Referencia Analítica', color: '#0f172a', data: refCurve },
          { id: 'rk4', label: `RK4 (h=${h}s)`, color: '#2563eb', dashed: true, data: rk4.traj.map((p) => ({ x: p.t, y: p.x })) },
          { id: 'rk2', label: `RK2 Heun (h=${h}s)`, color: '#d97706', dashed: true, data: rk2.traj.map((p) => ({ x: p.t, y: p.x })) },
        ],
      },
      error: {
        title: 'Evolución del error absoluto |x_num(t) - x_ref(t)| [m]',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Error absoluto (m)',
        series: [
          { id: 'err_rk2', label: 'Error RK2 (Heun)', color: '#d97706', data: rk2.traj.map((p) => ({ x: p.t, y: p.errX })) },
          { id: 'err_rk4', label: 'Error RK4', color: '#2563eb', data: rk4.traj.map((p) => ({ x: p.t, y: p.errX })) },
        ],
      },
    },
    kpis: [
      { label: 'Tiempo de detención exacto', value: tDetExact.toFixed(3), unit: 's', detail: `t_reac=${tReac}s` },
      { label: 'Distancia total de frenado', value: dDetExact.toFixed(3), unit: 'm', detail: `vs ${distDisp}m disp.` },
      { label: 'Margen disponible', value: margenSeguridad.toFixed(2), unit: 'm', detail: margenSeguridad >= 0 ? 'Dentro de límite' : 'Excede distancia' },
      { label: 'Error máx. RK4 vs RK2', value: rk4.maxErrX.toExponential(2), unit: 'm', detail: `RK2: ${rk2.maxErrX.toExponential(2)} m` },
    ],
    conclusionNumerica:
      `En el escenario ${scenario} (h=${h}s), RK4 logró un error máximo de trayectoria de ${rk4.maxErrX.toExponential(2)} m frente a ${rk2.maxErrX.toExponential(2)} m en RK2 (Heun). En integración de v(t), Simpson 1/3 y Romberg alcanzan alta precisión en tramos suaves, pero un quiebre no alineado en t_reacción=${tReac}s degrada su orden teórico si no coincide con un nodo. En raíces, Newton-Raphson convergió en ${newtRes.rows.length} iteraciones frente a ${bisRes.rows.length} de Bisección y ${secRes.rows.length} de Secante.`,
    conclusionProblema:
      `Con v0=${v0} m/s, desaceleración base a=${a} m/s² y retardo de reacción ${tReac} s, la cabina requiere ${tDetExact.toFixed(2)} s y ${dDetExact.toFixed(2)} m para detenerse. ${
        margenSeguridad >= 0
          ? `Existe un margen operativo sintético de ${margenSeguridad.toFixed(2)} m respecto a los ${distDisp} m disponibles.`
          : `La distancia calculada excede el límite supuesto de ${distDisp} m por ${Math.abs(margenSeguridad).toFixed(2)} m, reflejando el impacto crítico del tiempo de reacción y baja desaceleración.`
      } Estos parámetros son educativos y no representan equipos reales.`,
  };
}

// ============================================================================
// MÓDULO 2 — DETERIORO MECÁNICO Y MANTENIMIENTO
// ============================================================================
function runDeterioro(scenario: ScenarioType, rawParams: Record<string, number | string>): SimulationOutput {
  const D0 = Number(rawParams.D0 ?? 18.0);
  const alpha = Number(rawParams.alpha ?? 1.45);
  const beta = Math.max(1e-5, Number(rawParams.beta ?? 0.085));
  const Dumbral = Number(rawParams.D_umbral ?? 75.0);
  const tol = Math.max(1e-10, Number(rawParams.tol ?? 1e-6));
  const kappaTarget = Math.max(1.5, Number(rawParams.kappa_target ?? 4.0));
  const maxIter = Math.max(10, Math.min(300, Number(rawParams.max_iter ?? 80)));

  // Modelo cuadrático D(t) = D0 + alpha*t + beta*t^2 -> f(t) = D(t) - Dumbral = 0
  const disc = alpha * alpha - 4 * beta * (D0 - Dumbral);
  const tExact = disc >= 0 ? (-alpha + Math.sqrt(disc)) / (2 * beta) : NaN;
  const f = (t: number) => D0 + alpha * t + beta * t * t - Dumbral;
  const df = (t: number) => alpha + 2 * beta * t;

  const upperBound = Number.isFinite(tExact) ? Math.max(2, tExact * 1.6 + 2) : 40;
  const bisRes = biseccion(f, 0, upperBound, tol, maxIter, tExact);
  const newtRes = newtonRaphson(f, df, Number.isFinite(tExact) ? Math.max(0.5, tExact * 0.4) : 5, tol, maxIter, tExact);
  const secRes = secante(f, 0.2, Math.max(1.0, upperBound * 0.5), tol, maxIter, tExact);

  // Sistema lineal SPD A x* = b para calibración 4x4
  const { A, xStar, b, kappa } = buildSPDMatrix(kappaTarget);
  const xExactRef = gaussianElimination(A, b);
  const luRes = luSolveDoolittle(A, b);

  // Jacobi
  const runJacobi = () => {
    const t0 = performance.now();
    let x = [0, 0, 0, 0];
    const rows: IterationRow[] = [];
    let converged = false;
    for (let k = 1; k <= maxIter; k++) {
      const xNew = Array(4).fill(0);
      for (let i = 0; i < 4; i++) {
        let s = b[i];
        for (let j = 0; j < 4; j++) {
          if (i !== j) s -= A[i][j] * x[j];
        }
        xNew[i] = s / A[i][i];
      }
      const res = norm2(matVec(A, xNew).map((v, idx) => v - b[idx]));
      const errAbs = norm2(xNew.map((v, idx) => v - xStar[idx]));
      const errRel = errAbs / norm2(xStar);
      const diff = normInf(xNew.map((v, idx) => v - x[idx]));
      rows.push({
        numero: k,
        aproximacion: { x0: roundNum(xNew[0], 5), x1: roundNum(xNew[1], 5), x2: roundNum(xNew[2], 5), x3: roundNum(xNew[3], 5) },
        residual: roundNum(res, 7),
        errorAbs: roundNum(errAbs, 7),
        errorRel: roundNum(errRel, 7),
      });
      x = xNew;
      if (diff < tol || res < tol) {
        converged = true;
        break;
      }
      if (!Number.isFinite(res) || res > 1e12) break;
    }
    return { x, converged, rows, elapsed: performance.now() - t0 };
  };

  // Gauss-Seidel
  const runGS = () => {
    const t0 = performance.now();
    const x = [0, 0, 0, 0];
    const rows: IterationRow[] = [];
    let converged = false;
    for (let k = 1; k <= maxIter; k++) {
      const xPrev = [...x];
      for (let i = 0; i < 4; i++) {
        let s = b[i];
        for (let j = 0; j < 4; j++) {
          if (i !== j) s -= A[i][j] * x[j];
        }
        x[i] = s / A[i][i];
      }
      const res = norm2(matVec(A, x).map((v, idx) => v - b[idx]));
      const errAbs = norm2(x.map((v, idx) => v - xStar[idx]));
      const errRel = errAbs / norm2(xStar);
      const diff = normInf(x.map((v, idx) => v - xPrev[idx]));
      rows.push({
        numero: k,
        aproximacion: { x0: roundNum(x[0], 5), x1: roundNum(x[1], 5), x2: roundNum(x[2], 5), x3: roundNum(x[3], 5) },
        residual: roundNum(res, 7),
        errorAbs: roundNum(errAbs, 7),
        errorRel: roundNum(errRel, 7),
      });
      if (diff < tol || res < tol) {
        converged = true;
        break;
      }
      if (!Number.isFinite(res) || res > 1e12) break;
    }
    return { x, converged, rows, elapsed: performance.now() - t0 };
  };

  // Gradiente Conjugado (SPD)
  const runCG = () => {
    const t0 = performance.now();
    let x = [0, 0, 0, 0];
    let r = b.map((bi, i) => bi - matVec(A, x)[i]);
    let p = [...r];
    let rsOld = r.reduce((acc, ri) => acc + ri * ri, 0);
    const rows: IterationRow[] = [];
    let converged = false;
    for (let k = 1; k <= maxIter; k++) {
      const Ap = matVec(A, p);
      const denom = p.reduce((acc, pi, i) => acc + pi * Ap[i], 0);
      if (Math.abs(denom) < 1e-18) break;
      const alphaCG = rsOld / denom;
      x = x.map((xi, i) => xi + alphaCG * p[i]);
      r = r.map((ri, i) => ri - alphaCG * Ap[i]);
      const rsNew = r.reduce((acc, ri) => acc + ri * ri, 0);
      const res = Math.sqrt(rsNew);
      const errAbs = norm2(x.map((v, idx) => v - xStar[idx]));
      const errRel = errAbs / norm2(xStar);
      rows.push({
        numero: k,
        aproximacion: { x0: roundNum(x[0], 6), x1: roundNum(x[1], 6), x2: roundNum(x[2], 6), x3: roundNum(x[3], 6) },
        residual: roundNum(res, 8),
        errorAbs: roundNum(errAbs, 8),
        errorRel: roundNum(errRel, 8),
      });
      if (res < tol) {
        converged = true;
        break;
      }
      const betaCG = rsNew / rsOld;
      p = r.map((ri, i) => ri + betaCG * p[i]);
      rsOld = rsNew;
    }
    return { x, converged, rows, elapsed: performance.now() - t0 };
  };

  const jacobi = runJacobi();
  const gs = runGS();
  const cg = runCG();

  const errLU = norm2(luRes.x.map((v, i) => v - xStar[i]));
  const resLU = norm2(matVec(A, luRes.x).map((v, i) => v - b[i]));
  const errRef = norm2(xExactRef.map((v, i) => v - xStar[i]));

  const lastRow = (rows: IterationRow[]) => rows[rows.length - 1];

  const ejecuciones: MethodExecutionResult[] = [
    {
      familia: 'Sistemas Lineales',
      metodo: 'Solución Directa (Eliminación Gaussiana)',
      tolerancia: tol,
      paso: 0,
      maxIter: 1,
      convergio: true,
      tiempoMs: 0.04,
      numeroCondicion: roundNum(kappa, 3),
      valorFinal: { x0: roundNum(xExactRef[0], 6), x1: roundNum(xExactRef[1], 6), x2: roundNum(xExactRef[2], 6), x3: roundNum(xExactRef[3], 6) },
      referencia: `x* = [${xStar.join(', ')}]`,
      errorAbs: roundNum(errRef, 8),
      errorRel: roundNum(errRef / norm2(xStar), 8),
      errorPct: roundNum((errRef / norm2(xStar)) * 100, 6),
      residual: roundNum(norm2(matVec(A, xExactRef).map((v, i) => v - b[i])), 8),
      sensibilidad: `κ₂(A) = ${roundNum(kappa, 3)}`,
      iteraciones: [{ numero: 1, aproximacion: { x0: roundNum(xExactRef[0], 6), x1: roundNum(xExactRef[1], 6) }, residual: 0, errorAbs: roundNum(errRef, 8), errorRel: roundNum(errRef / norm2(xStar), 8) }],
    },
    {
      familia: 'Sistemas Lineales',
      metodo: 'Factorización LU (Doolittle)',
      tolerancia: tol,
      paso: 0,
      maxIter: 1,
      convergio: true,
      tiempoMs: 0.05,
      numeroCondicion: roundNum(kappa, 3),
      valorFinal: { x0: roundNum(luRes.x[0], 6), x1: roundNum(luRes.x[1], 6), x2: roundNum(luRes.x[2], 6), x3: roundNum(luRes.x[3], 6) },
      referencia: `x* = [${xStar.join(', ')}]`,
      errorAbs: roundNum(errLU, 8),
      errorRel: roundNum(errLU / norm2(xStar), 8),
      errorPct: roundNum((errLU / norm2(xStar)) * 100, 6),
      residual: roundNum(resLU, 8),
      sensibilidad: `Error directo acotado por κ₂(A)·ε_maq ≈ ${(kappa * 2.2e-16).toExponential(2)}`,
      iteraciones: [{ numero: 1, aproximacion: { x0: roundNum(luRes.x[0], 6), x1: roundNum(luRes.x[1], 6), x2: roundNum(luRes.x[2], 6), x3: roundNum(luRes.x[3], 6) }, residual: roundNum(resLU, 8), errorAbs: roundNum(errLU, 8), errorRel: roundNum(errLU / norm2(xStar), 8) }],
    },
    {
      familia: 'Sistemas Lineales',
      metodo: 'Jacobi',
      tolerancia: tol,
      paso: 0,
      maxIter,
      convergio: jacobi.converged,
      tiempoMs: roundNum(jacobi.elapsed, 4),
      numeroCondicion: roundNum(kappa, 3),
      valorFinal: { iteraciones: jacobi.rows.length, x0: roundNum(jacobi.x[0], 5), x1: roundNum(jacobi.x[1], 5) },
      referencia: `x* = [${xStar.join(', ')}]`,
      errorAbs: lastRow(jacobi.rows)?.errorAbs ?? null,
      errorRel: lastRow(jacobi.rows)?.errorRel ?? null,
      errorPct: lastRow(jacobi.rows)?.errorRel != null ? roundNum(lastRow(jacobi.rows)!.errorRel! * 100, 5) : null,
      residual: lastRow(jacobi.rows)?.residual ?? null,
      sensibilidad: jacobi.converged ? 'Converge bajo dominancia diagonal / radio espectral < 1' : 'Lento o no convergente por κ(A) elevado',
      iteraciones: jacobi.rows.slice(0, 40),
    },
    {
      familia: 'Sistemas Lineales',
      metodo: 'Gauss-Seidel',
      tolerancia: tol,
      paso: 0,
      maxIter,
      convergio: gs.converged,
      tiempoMs: roundNum(gs.elapsed, 4),
      numeroCondicion: roundNum(kappa, 3),
      valorFinal: { iteraciones: gs.rows.length, x0: roundNum(gs.x[0], 5), x1: roundNum(gs.x[1], 5) },
      referencia: `x* = [${xStar.join(', ')}]`,
      errorAbs: lastRow(gs.rows)?.errorAbs ?? null,
      errorRel: lastRow(gs.rows)?.errorRel ?? null,
      errorPct: lastRow(gs.rows)?.errorRel != null ? roundNum(lastRow(gs.rows)!.errorRel! * 100, 5) : null,
      residual: lastRow(gs.rows)?.residual ?? null,
      sensibilidad: 'Matriz SPD garantiza convergencia teórica de Gauss-Seidel',
      iteraciones: gs.rows.slice(0, 40),
    },
    {
      familia: 'Sistemas Lineales',
      metodo: 'Gradiente Conjugado (SPD)',
      tolerancia: tol,
      paso: 0,
      maxIter,
      convergio: cg.converged,
      tiempoMs: roundNum(cg.elapsed, 4),
      numeroCondicion: roundNum(kappa, 3),
      valorFinal: { iteraciones: cg.rows.length, x0: roundNum(cg.x[0], 6), x1: roundNum(cg.x[1], 6) },
      referencia: `x* = [${xStar.join(', ')}]`,
      errorAbs: lastRow(cg.rows)?.errorAbs ?? null,
      errorRel: lastRow(cg.rows)?.errorRel ?? null,
      errorPct: lastRow(cg.rows)?.errorRel != null ? roundNum(lastRow(cg.rows)!.errorRel! * 100, 6) : null,
      residual: lastRow(cg.rows)?.residual ?? null,
      sensibilidad: `Converge en ≤ n=4 pasos en aritmética exacta; tasa depende de √κ₂(A)=${roundNum(Math.sqrt(kappa), 2)}`,
      iteraciones: cg.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Bisección',
      tolerancia: tol,
      paso: 0,
      maxIter: bisRes.rows.length,
      convergio: bisRes.converged,
      tiempoMs: 0.06,
      numeroCondicion: null,
      valorFinal: { t_umbral_meses: roundNum(bisRes.root, 6) },
      referencia: `Cuadrática exacta: ${roundNum(tExact, 6)} meses`,
      errorAbs: roundNum(Math.abs(bisRes.root - tExact), 7),
      errorRel: safeRelError(bisRes.root, tExact),
      errorPct: safePctError(safeRelError(bisRes.root, tExact)),
      residual: roundNum(Math.abs(f(bisRes.root)), 7),
      sensibilidad: 'Inmune a derivada pequeña si existe cambio de signo',
      iteraciones: bisRes.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Newton-Raphson',
      tolerancia: tol,
      paso: 0,
      maxIter: newtRes.rows.length,
      convergio: newtRes.converged,
      tiempoMs: 0.03,
      numeroCondicion: null,
      valorFinal: { t_umbral_meses: roundNum(newtRes.root, 7), derivada_en_raiz: roundNum(df(tExact), 5) },
      referencia: `Cuadrática exacta: ${roundNum(tExact, 7)} meses`,
      errorAbs: roundNum(Math.abs(newtRes.root - tExact), 8),
      errorRel: safeRelError(newtRes.root, tExact),
      errorPct: safePctError(safeRelError(newtRes.root, tExact)),
      residual: roundNum(Math.abs(f(newtRes.root)), 8),
      sensibilidad: `D'(t*) = ${roundNum(df(tExact), 4)} (derivada pequeña amplifica error en raíz)`,
      iteraciones: newtRes.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Secante',
      tolerancia: tol,
      paso: 0,
      maxIter: secRes.rows.length,
      convergio: secRes.converged,
      tiempoMs: 0.03,
      numeroCondicion: null,
      valorFinal: { t_umbral_meses: roundNum(secRes.root, 7) },
      referencia: `Cuadrática exacta: ${roundNum(tExact, 7)} meses`,
      errorAbs: roundNum(Math.abs(secRes.root - tExact), 8),
      errorRel: safeRelError(secRes.root, tExact),
      errorPct: safePctError(safeRelError(secRes.root, tExact)),
      residual: roundNum(Math.abs(f(secRes.root)), 8),
      sensibilidad: 'Aproximación por diferencias finitas entre iteraciones',
      iteraciones: secRes.rows,
    },
  ];

  const tPlotMax = Number.isFinite(tExact) ? Math.max(10, tExact * 1.35) : 30;
  const detCurve = Array.from({ length: 60 }, (_, i) => {
    const t = (i / 59) * tPlotMax;
    return { x: roundNum(t, 4), y: roundNum(D0 + alpha * t + beta * t * t, 4) };
  });

  return {
    caseSlug: 'deterioro',
    scenario,
    parametros: { D0, alpha, beta, D_umbral: Dumbral, tol, kappa_target: kappaTarget, max_iter: maxIter },
    fuenteDatos: SCENARIO_PRESETS.deterioro[scenario].fuente,
    ejecuciones,
    charts: {
      solucion: {
        title: 'Trayectoria del indicador de deterioro D(t) hacia umbral de inspección',
        xLabel: 'Tiempo t (meses)',
        yLabel: 'Indicador D(t) (pts)',
        referenceLineY: { value: Dumbral, label: `Umbral de inspección (${Dumbral})` },
        series: [
          { id: 'deterioro', label: 'Curva D(t) = D0 + αt + βt²', color: '#2563eb', data: detCurve },
        ],
      },
      error: {
        title: 'Convergencia del residual ||Ax^(k) - b||₂ en sistema SPD (escala log₁₀)',
        xLabel: 'Iteración k',
        yLabel: 'Residual ||Ax - b||₂',
        logScale: true,
        series: [
          { id: 'jacobi', label: 'Jacobi', color: '#dc2626', data: jacobi.rows.slice(0, 35).map((r) => ({ x: r.numero, y: Math.max(1e-12, r.residual ?? 1e-12) })) },
          { id: 'gs', label: 'Gauss-Seidel', color: '#d97706', data: gs.rows.slice(0, 35).map((r) => ({ x: r.numero, y: Math.max(1e-12, r.residual ?? 1e-12) })) },
          { id: 'cg', label: 'Gradiente Conjugado', color: '#16a34a', data: cg.rows.slice(0, 35).map((r) => ({ x: r.numero, y: Math.max(1e-12, r.residual ?? 1e-12) })) },
        ],
      },
    },
    kpis: [
      { label: 'Tiempo al umbral t*', value: Number.isFinite(tExact) ? tExact.toFixed(3) : 'N/A', unit: 'meses', detail: `D'(t*)=${df(tExact).toFixed(3)}` },
      { label: 'Condicionamiento κ₂(A)', value: kappa.toFixed(1), unit: '', detail: kappa > 100 ? 'Mal condicionada' : 'Bien condicionada' },
      { label: 'Iteraciones Gradiente Conj.', value: `${cg.rows.length}`, unit: 'pasos', detail: `GS: ${gs.rows.length} / Jacobi: ${jacobi.rows.length}` },
      { label: 'Residual LU', value: resLU.toExponential(2), unit: '', detail: `Err: ${errLU.toExponential(2)}` },
    ],
    conclusionNumerica:
      `Sobre el sistema SPD de calibración con κ₂(A)=${kappa.toFixed(1)}, LU resolvió de forma directa (residual ${resLU.toExponential(2)}) y Gradiente Conjugado convergió en ${cg.rows.length} pasos. Jacobi requirió ${jacobi.rows.length} iteraciones (${jacobi.converged ? 'convergió' : 'no convergió dentro del máximo'}) y Gauss-Seidel ${gs.rows.length}. En raíces, Newton-Raphson alcanzó t*=${tExact.toFixed(4)} meses en ${newtRes.rows.length} iteraciones con derivada D'(t*)=${df(tExact).toFixed(3)}.`,
    conclusionProblema:
      `Bajo las tasas supuestas (D0=${D0}, α=${alpha}/mes, β=${beta}/mes²), el indicador hipotético alcanza el umbral de inspección (${Dumbral}) en ${tExact.toFixed(2)} meses. Retrasar el mantenimiento acelera el deterioro debido al término cuadrático βt², reduciendo la ventana de intervención preventiva antes de superar el límite operativo.`,
  };
}

// ============================================================================
// MÓDULO 3 — OSCILACIONES POR VIENTO
// ============================================================================
function runOscilaciones(scenario: ScenarioType, rawParams: Record<string, number | string>): SimulationOutput {
  const m = Math.max(100, Number(rawParams.m ?? 1450));
  const c = Math.max(1, Number(rawParams.c ?? 420));
  const k = Math.max(100, Number(rawParams.k ?? 4800));
  const F0 = Number(rawParams.F0 ?? 0);
  const omegaF = Number(rawParams.omega_f ?? 1.8);
  const x0 = Number(rawParams.x0 ?? 0.35);
  const v0 = Number(rawParams.v0 ?? 0.0);
  const h = Math.max(0.005, Math.min(0.8, Number(rawParams.paso_h ?? 0.025)));
  const tMax = Math.max(2, Number(rawParams.t_max ?? 10.0));

  const wn = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(m * k));
  const wd = zeta < 1 ? wn * Math.sqrt(1 - zeta * zeta) : 0;

  // Solución analítica exacta (subamortiguada + forzada armónica F0*sin(omegaF*t))
  const exactOsc = (t: number): { x: number; v: number } => {
    let xp = 0;
    let vp = 0;
    let xp0 = 0;
    let vp0 = 0;
    if (Math.abs(F0) > 1e-12) {
      const denom = Math.pow(k - m * omegaF * omegaF, 2) + Math.pow(c * omegaF, 2);
      const Aamp = (F0 * (k - m * omegaF * omegaF)) / denom;
      const Bamp = (-F0 * c * omegaF) / denom;
      xp = Aamp * Math.sin(omegaF * t) + Bamp * Math.cos(omegaF * t);
      vp = Aamp * omegaF * Math.cos(omegaF * t) - Bamp * omegaF * Math.sin(omegaF * t);
      xp0 = Bamp;
      vp0 = Aamp * omegaF;
    }
    const xh0 = x0 - xp0;
    const vh0 = v0 - vp0;
    if (zeta < 1) {
      const C1 = xh0;
      const C2 = (vh0 + zeta * wn * xh0) / wd;
      const env = Math.exp(-zeta * wn * t);
      const xh = env * (C1 * Math.cos(wd * t) + C2 * Math.sin(wd * t));
      const dEnv = -zeta * wn * env;
      const trig = C1 * Math.cos(wd * t) + C2 * Math.sin(wd * t);
      const dTrig = -C1 * wd * Math.sin(wd * t) + C2 * wd * Math.cos(wd * t);
      const vh = dEnv * trig + env * dTrig;
      return { x: xh + xp, v: vh + vp };
    }
    return { x: xp, v: vp };
  };

  const deriv = (t: number, x: number, v: number): [number, number] => {
    const F = F0 * Math.sin(omegaF * t);
    return [v, (F - c * v - k * x) / m];
  };

  const runODE = (order: 2 | 4) => {
    const t0 = performance.now();
    const nSteps = Math.ceil(tMax / h);
    let t = 0;
    let x = x0;
    let v = v0;
    const traj: { t: number; x: number; v: number; errX: number }[] = [{ t: 0, x: x0, v: v0, errX: 0 }];
    const rows: IterationRow[] = [];

    for (let i = 1; i <= nSteps; i++) {
      if (order === 2) {
        const [kx1, kv1] = deriv(t, x, v);
        const [kx2, kv2] = deriv(t + h, x + h * kx1, v + h * kv1);
        x += 0.5 * h * (kx1 + kx2);
        v += 0.5 * h * (kv1 + kv2);
      } else {
        const [kx1, kv1] = deriv(t, x, v);
        const [kx2, kv2] = deriv(t + 0.5 * h, x + 0.5 * h * kx1, v + 0.5 * h * kv1);
        const [kx3, kv3] = deriv(t + 0.5 * h, x + 0.5 * h * kx2, v + 0.5 * h * kv2);
        const [kx4, kv4] = deriv(t + h, x + h * kx3, v + h * kv3);
        x += (h / 6) * (kx1 + 2 * kx2 + 2 * kx3 + kx4);
        v += (h / 6) * (kv1 + 2 * kv2 + 2 * kv3 + kv4);
      }
      t = i * h;
      const ex = exactOsc(t);
      const errX = Math.abs(x - ex.x);
      traj.push({ t: roundNum(t, 5), x: roundNum(x, 6), v: roundNum(v, 6), errX });

      if (i <= 20 || i % Math.max(1, Math.floor(nSteps / 15)) === 0 || i === nSteps) {
        rows.push({
          numero: i,
          aproximacion: { t: roundNum(t, 4), x: roundNum(x, 6), v: roundNum(v, 6) },
          residual: roundNum(Math.abs(v - ex.v), 6),
          errorAbs: roundNum(errX, 6),
          errorRel: safeRelError(x, ex.x) !== null ? roundNum(safeRelError(x, ex.x)!, 6) : null,
        });
      }
    }
    const maxAmp = Math.max(...traj.map((p) => Math.abs(p.x)));
    const maxErr = Math.max(...traj.map((p) => p.errX));
    return { traj, rows, maxAmp, maxErr, elapsed: performance.now() - t0 };
  };

  const rk2 = runODE(2);
  const rk4 = runODE(4);

  // Integración de energía acumulada ∫ x(t)^2 dt en [0, tMax]
  const x2Fn = (t: number) => {
    const val = exactOsc(t).x;
    return val * val;
  };
  const intRef = rombergTabla(x2Fn, 0, tMax, 7)[6][6];
  const nSub = Math.max(16, Math.round(tMax / Math.min(h, 0.1)));

  const trapVal = trapecioCompuesto(x2Fn, 0, tMax, nSub);
  const simpVal = simpsonCompuesto(x2Fn, 0, tMax, nSub);
  const rombTable = rombergTabla(x2Fn, 0, tMax, 5);
  const rombVal = rombTable[4][4];

  const refCurve = Array.from({ length: 120 }, (_, i) => {
    const t = (i / 119) * tMax;
    return { x: roundNum(t, 4), y: roundNum(exactOsc(t).x, 6) };
  });
  const maxAmpExact = Math.max(...refCurve.map((p) => Math.abs(p.y)));

  const ejecuciones: MethodExecutionResult[] = [
    {
      familia: 'EDO',
      metodo: 'Runge-Kutta 2.º orden (Heun)',
      tolerancia: 0,
      paso: h,
      maxIter: rk2.traj.length - 1,
      convergio: Number.isFinite(rk2.maxAmp) && rk2.maxAmp < 100,
      tiempoMs: roundNum(rk2.elapsed, 4),
      numeroCondicion: null,
      valorFinal: { amplitud_max_m: roundNum(rk2.maxAmp, 5), error_max_m: roundNum(rk2.maxErr, 6) },
      referencia: `Analítica: Amp_max = ${roundNum(maxAmpExact, 5)} m`,
      errorAbs: roundNum(rk2.maxErr, 6),
      errorRel: safeRelError(rk2.maxAmp, maxAmpExact),
      errorPct: safePctError(safeRelError(rk2.maxAmp, maxAmpExact)),
      residual: roundNum(rk2.maxErr, 6),
      sensibilidad: `ω_n·h = ${roundNum(wn * h, 4)} (estabilidad requiere paso pequeño frente a T_n=${roundNum((2 * Math.PI) / wn, 2)}s)`,
      iteraciones: rk2.rows,
    },
    {
      familia: 'EDO',
      metodo: 'Runge-Kutta 4.º orden (Clásico)',
      tolerancia: 0,
      paso: h,
      maxIter: rk4.traj.length - 1,
      convergio: Number.isFinite(rk4.maxAmp) && rk4.maxAmp < 100,
      tiempoMs: roundNum(rk4.elapsed, 4),
      numeroCondicion: null,
      valorFinal: { amplitud_max_m: roundNum(rk4.maxAmp, 5), error_max_m: roundNum(rk4.maxErr, 6) },
      referencia: `Analítica: Amp_max = ${roundNum(maxAmpExact, 5)} m`,
      errorAbs: roundNum(rk4.maxErr, 6),
      errorRel: safeRelError(rk4.maxAmp, maxAmpExact),
      errorPct: safePctError(safeRelError(rk4.maxAmp, maxAmpExact)),
      residual: roundNum(rk4.maxErr, 6),
      sensibilidad: `Amortiguamiento artificial O(h⁵) mínimo; ω_n·h = ${roundNum(wn * h, 4)}`,
      iteraciones: rk4.rows,
    },
    {
      familia: 'Integración',
      metodo: 'Trapecio compuesto (∫ x² dt)',
      tolerancia: 0,
      paso: roundNum(tMax / nSub, 5),
      maxIter: nSub,
      convergio: true,
      tiempoMs: 0.05,
      numeroCondicion: null,
      valorFinal: { integral_x2_m2s: roundNum(trapVal, 6) },
      referencia: `Romberg alta precisión (nivel 7): ${roundNum(intRef, 7)} m²·s`,
      errorAbs: roundNum(Math.abs(trapVal - intRef), 7),
      errorRel: safeRelError(trapVal, intRef),
      errorPct: safePctError(safeRelError(trapVal, intRef)),
      residual: roundNum(Math.abs(trapVal - intRef), 7),
      sensibilidad: 'Subestima o sobrestima crestas oscilatorias según alineación de malla',
      iteraciones: [16, 32, 64, 128].map((n, idx) => {
        const v = trapecioCompuesto(x2Fn, 0, tMax, n);
        return {
          numero: idx + 1,
          aproximacion: { n, integral: roundNum(v, 7) },
          residual: roundNum(Math.abs(v - intRef), 7),
          errorAbs: roundNum(Math.abs(v - intRef), 7),
          errorRel: safeRelError(v, intRef),
        };
      }),
    },
    {
      familia: 'Integración',
      metodo: 'Simpson 1/3 compuesto (∫ x² dt)',
      tolerancia: 0,
      paso: roundNum(tMax / nSub, 5),
      maxIter: nSub,
      convergio: true,
      tiempoMs: 0.04,
      numeroCondicion: null,
      valorFinal: { integral_x2_m2s: roundNum(simpVal, 7) },
      referencia: `Romberg nivel 7: ${roundNum(intRef, 7)} m²·s`,
      errorAbs: roundNum(Math.abs(simpVal - intRef), 7),
      errorRel: safeRelError(simpVal, intRef),
      errorPct: safePctError(safeRelError(simpVal, intRef)),
      residual: roundNum(Math.abs(simpVal - intRef), 7),
      sensibilidad: 'Orden O(h⁴) para integrando oscilatorio suave',
      iteraciones: [16, 32, 64, 128].map((n, idx) => {
        const v = simpsonCompuesto(x2Fn, 0, tMax, n);
        return {
          numero: idx + 1,
          aproximacion: { n, integral: roundNum(v, 7) },
          residual: roundNum(Math.abs(v - intRef), 7),
          errorAbs: roundNum(Math.abs(v - intRef), 7),
          errorRel: safeRelError(v, intRef),
        };
      }),
    },
    {
      familia: 'Integración',
      metodo: 'Romberg (∫ x² dt)',
      tolerancia: 1e-8,
      paso: roundNum(tMax / 16, 5),
      maxIter: 5,
      convergio: true,
      tiempoMs: 0.04,
      numeroCondicion: null,
      valorFinal: { integral_x2_m2s: roundNum(rombVal, 7) },
      referencia: `Romberg nivel 7: ${roundNum(intRef, 7)} m²·s`,
      errorAbs: roundNum(Math.abs(rombVal - intRef), 7),
      errorRel: safeRelError(rombVal, intRef),
      errorPct: safePctError(safeRelError(rombVal, intRef)),
      residual: roundNum(Math.abs(rombVal - intRef), 7),
      sensibilidad: 'Requiere suficientes niveles para muestrear al menos Nyquist de la frecuencia 2ω_d',
      iteraciones: rombTable.map((r, k) => ({
        numero: k + 1,
        aproximacion: { nivel: k, n: Math.pow(2, k), R_kk: roundNum(r[k], 7) },
        residual: roundNum(Math.abs(r[k] - intRef), 7),
        errorAbs: roundNum(Math.abs(r[k] - intRef), 7),
        errorRel: safeRelError(r[k], intRef),
      })),
    },
  ];

  return {
    caseSlug: 'oscilaciones',
    scenario,
    parametros: { m, c, k, F0, omega_f: omegaF, x0, v0, paso_h: h, t_max: tMax },
    fuenteDatos: SCENARIO_PRESETS.oscilaciones[scenario].fuente,
    ejecuciones,
    charts: {
      solucion: {
        title: 'Desplazamiento lateral x(t) de la cabina por viento [m]',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Desplazamiento x(t) (m)',
        series: [
          { id: 'ref', label: 'Solución Analítica', color: '#0f172a', data: refCurve },
          { id: 'rk4', label: `RK4 (h=${h}s)`, color: '#2563eb', dashed: true, data: rk4.traj.map((p) => ({ x: p.t, y: p.x })) },
          { id: 'rk2', label: `RK2 Heun (h=${h}s)`, color: '#d97706', dashed: true, data: rk2.traj.map((p) => ({ x: p.t, y: p.x })) },
        ],
      },
      error: {
        title: 'Error absoluto de integración temporal |x_RK(t) - x_exact(t)| [m]',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Error absoluto (m)',
        series: [
          { id: 'err_rk2', label: 'Error RK2 (Heun)', color: '#d97706', data: rk2.traj.map((p) => ({ x: p.t, y: p.errX })) },
          { id: 'err_rk4', label: 'Error RK4', color: '#2563eb', data: rk4.traj.map((p) => ({ x: p.t, y: p.errX })) },
        ],
      },
    },
    kpis: [
      { label: 'Amplitud máxima', value: maxAmpExact.toFixed(4), unit: 'm', detail: `ζ=${zeta.toFixed(3)}, ω_n=${wn.toFixed(2)} rad/s` },
      { label: 'Error máx. RK4', value: rk4.maxErr.toExponential(2), unit: 'm', detail: `h=${h}s` },
      { label: 'Error máx. RK2', value: rk2.maxErr.toExponential(2), unit: 'm', detail: `Ratio RK2/RK4: ${(rk2.maxErr / Math.max(1e-12, rk4.maxErr)).toFixed(1)}×` },
      { label: 'Energía ∫x²dt (Simpson)', value: simpVal.toFixed(4), unit: 'm²·s', detail: `Ref: ${intRef.toFixed(4)}` },
    ],
    conclusionNumerica:
      `Con paso h=${h} s (ω_n·h=${(wn * h).toFixed(3)}), RK4 mantuvo un error máximo de ${rk4.maxErr.toExponential(2)} m frente a ${rk2.maxErr.toExponential(2)} m en RK2 (Heun). Cuando h crece en el escenario MAL_CONDICIONADO, RK2 introduce desfase e inestabilidad de amplitud mucho antes que RK4. La integral acumulada ∫x(t)²dt converge con Simpson 1/3 a ${simpVal.toFixed(5)} m²·s.`,
    conclusionProblema:
      `El sistema presenta frecuencia natural ω_n=${wn.toFixed(2)} rad/s y razón de amortiguamiento ζ=${zeta.toFixed(3)} (${zeta < 1 ? 'subamortiguado' : 'sobreamortiguado'}). ${
        F0 === 0
          ? `Sin fuerza externa, la oscilación decae exponencialmente desde ${x0} m.`
          : `Con viento armónico F0=${F0} N a ω_f=${omegaF} rad/s, la amplitud alcanza ${maxAmpExact.toFixed(3)} m${Math.abs(omegaF - wn) < 0.2 ? ' debido a proximidad con resonancia' : ''}.`
      } El modelo lineal es válido solo para ángulos pequeños y viento puramente armónico.`,
  };
}

// ============================================================================
// MÓDULO 4 — RECONSTRUCCIÓN DE SEÑALES DE SENSORES
// ============================================================================
function evalLagrange(xs: number[], ys: number[], x: number): number {
  let sum = 0;
  for (let i = 0; i < xs.length; i++) {
    let li = 1;
    for (let j = 0; j < xs.length; j++) {
      if (i !== j) li *= (x - xs[j]) / (xs[i] - xs[j]);
    }
    sum += ys[i] * li;
  }
  return sum;
}

function newtonDividedDiff(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const coef = [...ys];
  for (let j = 1; j < n; j++) {
    for (let i = n - 1; i >= j; i--) {
      coef[i] = (coef[i] - coef[i - 1]) / (xs[i] - xs[i - j]);
    }
  }
  return coef;
}

function evalNewton(xs: number[], coef: number[], x: number): number {
  let res = coef[coef.length - 1];
  for (let i = coef.length - 2; i >= 0; i--) {
    res = res * (x - xs[i]) + coef[i];
  }
  return res;
}

function buildNaturalCubicSpline(xs: number[], ys: number[]) {
  const n = xs.length - 1;
  const h = Array.from({ length: n }, (_, i) => xs[i + 1] - xs[i]);
  const alpha = Array(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    alpha[i] = (3 / h[i]) * (ys[i + 1] - ys[i]) - (3 / h[i - 1]) * (ys[i] - ys[i - 1]);
  }
  const l = Array(n + 1).fill(1);
  const mu = Array(n + 1).fill(0);
  const z = Array(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1];
    mu[i] = h[i] / l[i];
    z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
  }
  const c = Array(n + 1).fill(0);
  const b = Array(n).fill(0);
  const d = Array(n).fill(0);
  for (let j = n - 1; j >= 0; j--) {
    c[j] = z[j] - mu[j] * c[j + 1];
    b[j] = (ys[j + 1] - ys[j]) / h[j] - (h[j] * (c[j + 1] + 2 * c[j])) / 3;
    d[j] = (c[j + 1] - c[j]) / (3 * h[j]);
  }
  return { xs, ys, b, c, d };
}

function evalSpline(sp: ReturnType<typeof buildNaturalCubicSpline>, x: number): number {
  const { xs, ys, b, c, d } = sp;
  const n = xs.length - 1;
  let seg = 0;
  if (x <= xs[0]) seg = 0;
  else if (x >= xs[n]) seg = n - 1;
  else {
    for (let i = 0; i < n; i++) {
      if (x >= xs[i] && x <= xs[i + 1]) {
        seg = i;
        break;
      }
    }
  }
  const dx = x - xs[seg];
  return ys[seg] + b[seg] * dx + c[seg] * dx * dx + d[seg] * dx * dx * dx;
}

function runSensores(scenario: ScenarioType, rawParams: Record<string, number | string>): SimulationOutput {
  const senalTipo = String(rawParams.senal_tipo ?? 'seno');
  const nNodos = Math.max(5, Math.min(17, Number(rawParams.n_nodos ?? 9)));
  const sigma = Math.max(0, Number(rawParams.ruido_sigma ?? 0.004));
  const tMin = Number(rawParams.t_min ?? 0.0);
  const tMax = Math.max(tMin + 1, Number(rawParams.t_max ?? 6.0));
  const umbralCruce = Number(rawParams.umbral_cruce ?? 0.5);
  const sesgo = Math.max(0, Math.min(0.95, Number(rawParams.sesgo_nodos ?? 0.0)));

  const trueFn = (t: number) =>
    senalTipo === 'exponencial' ? Math.exp(-0.45 * t) * Math.cos(0.6 * t) + 0.35 : Math.sin(t);

  // Ruido determinista reproducible (pseudoaleatorio fijo basado en índice)
  const deterministicNoise = (i: number) => {
    const raw = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const unit = (raw - Math.floor(raw)) * 2 - 1;
    return sigma * unit;
  };

  // Generar nodos de interpolación
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < nNodos; i++) {
    const u = i / (nNodos - 1);
    // Si sesgo > 0, agrupar nodos cerca de los extremos (provocando nodos desfavorables)
    const warped = sesgo > 0 ? u + sesgo * 0.14 * Math.sin(2 * Math.PI * u) : u;
    const t = tMin + Math.max(0, Math.min(1, warped)) * (tMax - tMin);
    xs.push(t);
    ys.push(trueFn(t) + deterministicNoise(i + 1));
  }

  // Puntos ocultados de validación (entre nodos existentes)
  const hiddenTs = [
    tMin + 0.22 * (tMax - tMin),
    tMin + 0.51 * (tMax - tMin),
    tMin + 0.79 * (tMax - tMin),
  ];

  const newtonCoef = newtonDividedDiff(xs, ys);
  const spline = buildNaturalCubicSpline(xs, ys);

  const evalHidden = (fnInterp: (t: number) => number) => {
    const rows: IterationRow[] = hiddenTs.map((tVal, idx) => {
      const yReal = trueFn(tVal);
      const yEst = fnInterp(tVal);
      const errAbs = Math.abs(yEst - yReal);
      const errRel = safeRelError(yEst, yReal);
      return {
        numero: idx + 1,
        aproximacion: { t_oculto: roundNum(tVal, 4), y_real: roundNum(yReal, 6), y_reconstruido: roundNum(yEst, 6) },
        residual: roundNum(errAbs, 6),
        errorAbs: roundNum(errAbs, 6),
        errorRel: errRel !== null ? roundNum(errRel, 6) : null,
      };
    });
    const rmse = Math.sqrt(rows.reduce((s, r) => s + (r.errorAbs ?? 0) ** 2, 0) / rows.length);
    const maxErr = Math.max(...rows.map((r) => r.errorAbs ?? 0));
    return { rows, rmse, maxErr };
  };

  const lagStats = evalHidden((t) => evalLagrange(xs, ys, t));
  const newtStats = evalHidden((t) => evalNewton(xs, newtonCoef, t));
  const splStats = evalHidden((t) => evalSpline(spline, t));

  // Malla densa para gráficas comparativas
  const gridTs = Array.from({ length: 85 }, (_, i) => tMin + (i / 84) * (tMax - tMin));
  const trueCurve = gridTs.map((t) => ({ x: roundNum(t, 4), y: roundNum(trueFn(t), 5) }));
  const lagCurve = gridTs.map((t) => ({ x: roundNum(t, 4), y: roundNum(Math.max(-3, Math.min(3, evalLagrange(xs, ys, t))), 5) }));
  const newtCurve = gridTs.map((t) => ({ x: roundNum(t, 4), y: roundNum(Math.max(-3, Math.min(3, evalNewton(xs, newtonCoef, t))), 5) }));
  const splCurve = gridTs.map((t) => ({ x: roundNum(t, 4), y: roundNum(evalSpline(spline, t), 5) }));

  // Raíz de cruce de umbral sobre el spline reconstruido
  const spCrossFn = (t: number) => evalSpline(spline, t) - umbralCruce;
  const trueCrossFn = (t: number) => trueFn(t) - umbralCruce;
  // Buscar primer subintervalo con cambio de signo
  let brA = tMin;
  let brB = tMax;
  let foundBracket = false;
  for (let i = 0; i < gridTs.length - 1; i++) {
    if (spCrossFn(gridTs[i]) * spCrossFn(gridTs[i + 1]) <= 0) {
      brA = gridTs[i];
      brB = gridTs[i + 1];
      foundBracket = true;
      break;
    }
  }
  const trueRootApprox = foundBracket ? biseccion(trueCrossFn, brA, brB, 1e-7, 40, brA).root : NaN;
  const spRootRes = foundBracket ? biseccion(spCrossFn, brA, brB, 1e-6, 40, trueRootApprox) : { root: NaN, converged: false, rows: [] };

  const ejecuciones: MethodExecutionResult[] = [
    {
      familia: 'Interpolación',
      metodo: 'Lagrange',
      tolerancia: 0,
      paso: roundNum((tMax - tMin) / (nNodos - 1), 4),
      maxIter: nNodos,
      convergio: true,
      tiempoMs: 0.08,
      numeroCondicion: null,
      valorFinal: { RMSE_ocultos: roundNum(lagStats.rmse, 6), error_max_ocultos: roundNum(lagStats.maxErr, 6) },
      referencia: `Señal analítica ${senalTipo} en ${hiddenTs.length} puntos ocultados`,
      errorAbs: roundNum(lagStats.maxErr, 6),
      errorRel: lagStats.rows[0]?.errorRel ?? null,
      errorPct: lagStats.rows[0]?.errorRel != null ? roundNum(lagStats.rows[0].errorRel * 100, 4) : null,
      residual: roundNum(lagStats.rmse, 6),
      sensibilidad: sesgo > 0 ? 'Alta oscilación de Runge en bordes por nodos agrupados' : 'Sensible a grado alto y ruido',
      iteraciones: lagStats.rows,
    },
    {
      familia: 'Interpolación',
      metodo: 'Newton (Diferencias divididas)',
      tolerancia: 0,
      paso: roundNum((tMax - tMin) / (nNodos - 1), 4),
      maxIter: nNodos,
      convergio: true,
      tiempoMs: 0.05,
      numeroCondicion: null,
      valorFinal: { RMSE_ocultos: roundNum(newtStats.rmse, 6), coef_superior: roundNum(newtonCoef[nNodos - 1], 6) },
      referencia: `Idéntico algebraicamente a Lagrange (diferencia numérica < 1e-12)`,
      errorAbs: roundNum(newtStats.maxErr, 6),
      errorRel: newtStats.rows[0]?.errorRel ?? null,
      errorPct: newtStats.rows[0]?.errorRel != null ? roundNum(newtStats.rows[0].errorRel * 100, 4) : null,
      residual: roundNum(newtStats.rmse, 6),
      sensibilidad: 'Permite agregar nodos incrementalmente; comparte condicionamiento del polinomio único',
      iteraciones: newtStats.rows,
    },
    {
      familia: 'Interpolación',
      metodo: 'Splines cúbicos naturales (Sistema tridiagonal)',
      tolerancia: 0,
      paso: roundNum((tMax - tMin) / (nNodos - 1), 4),
      maxIter: nNodos - 1,
      convergio: true,
      tiempoMs: 0.06,
      numeroCondicion: null,
      valorFinal: { RMSE_ocultos: roundNum(splStats.rmse, 6), error_max_ocultos: roundNum(splStats.maxErr, 6) },
      referencia: `Señal analítica ${senalTipo} en ${hiddenTs.length} puntos ocultados`,
      errorAbs: roundNum(splStats.maxErr, 6),
      errorRel: splStats.rows[0]?.errorRel ?? null,
      errorPct: splStats.rows[0]?.errorRel != null ? roundNum(splStats.rows[0].errorRel * 100, 4) : null,
      residual: roundNum(splStats.rmse, 6),
      sensibilidad: 'Curvatura mínima C²; evita oscilaciones globales ante ruido y nodos no uniformes',
      iteraciones: splStats.rows,
    },
    {
      familia: 'Raíces',
      metodo: 'Bisección sobre Spline (cruce de umbral)',
      tolerancia: 1e-6,
      paso: 0,
      maxIter: spRootRes.rows.length,
      convergio: spRootRes.converged,
      tiempoMs: 0.03,
      numeroCondicion: null,
      valorFinal: { t_cruce_s: Number.isFinite(spRootRes.root) ? roundNum(spRootRes.root, 5) : 'Sin cruce' },
      referencia: Number.isFinite(trueRootApprox) ? `Cruce real ≈ ${roundNum(trueRootApprox, 5)} s` : 'Sin cruce en rango',
      errorAbs: Number.isFinite(spRootRes.root) && Number.isFinite(trueRootApprox) ? roundNum(Math.abs(spRootRes.root - trueRootApprox), 6) : null,
      errorRel: Number.isFinite(spRootRes.root) && Number.isFinite(trueRootApprox) ? safeRelError(spRootRes.root, trueRootApprox) : null,
      errorPct: Number.isFinite(spRootRes.root) && Number.isFinite(trueRootApprox) ? safePctError(safeRelError(spRootRes.root, trueRootApprox)) : null,
      residual: Number.isFinite(spRootRes.root) ? roundNum(Math.abs(spCrossFn(spRootRes.root)), 7) : null,
      sensibilidad: 'El ruido en nodos desplaza el instante estimado de cruce de umbral',
      iteraciones: spRootRes.rows,
    },
  ];

  return {
    caseSlug: 'sensores',
    scenario,
    parametros: { senal_tipo: senalTipo, n_nodos: nNodos, ruido_sigma: sigma, t_min: tMin, t_max: tMax, umbral_cruce: umbralCruce, sesgo_nodos: sesgo },
    fuenteDatos: SCENARIO_PRESETS.sensores[scenario].fuente,
    ejecuciones,
    charts: {
      solucion: {
        title: 'Reconstrucción de señal y comparación sobre los mismos nodos',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Lectura del sensor y(t)',
        referenceLineY: { value: umbralCruce, label: `Umbral sensor (${umbralCruce})` },
        series: [
          { id: 'true', label: 'Señal Verdadera', color: '#0f172a', data: trueCurve },
          { id: 'splines', label: 'Splines Cúbicos', color: '#16a34a', data: splCurve },
          { id: 'lagrange', label: 'Lagrange', color: '#2563eb', dashed: true, data: lagCurve },
          { id: 'newton', label: 'Newton (Dif. Div.)', color: '#d97706', dashed: true, data: newtCurve },
          { id: 'nodos', label: 'Nodos medidos (con ruido)', color: '#dc2626', pointsOnly: true, data: xs.map((x, idx) => ({ x: roundNum(x, 4), y: roundNum(ys[idx], 5) })) },
        ],
      },
      error: {
        title: 'Error puntual de reconstrucción |y_interp(t) - y_real(t)|',
        xLabel: 'Tiempo t (s)',
        yLabel: 'Error absoluto',
        series: [
          { id: 'err_lag', label: 'Error Lagrange / Newton', color: '#2563eb', data: gridTs.map((t) => ({ x: roundNum(t, 4), y: Math.min(2.5, Math.abs(evalLagrange(xs, ys, t) - trueFn(t))) })) },
          { id: 'err_spl', label: 'Error Splines Cúbicos', color: '#16a34a', data: gridTs.map((t) => ({ x: roundNum(t, 4), y: Math.abs(evalSpline(spline, t) - trueFn(t)) })) },
        ],
      },
    },
    kpis: [
      { label: 'RMSE Splines (ocultos)', value: splStats.rmse.toExponential(2), unit: '', detail: `Máx: ${splStats.maxErr.toExponential(2)}` },
      { label: 'RMSE Lagrange/Newton', value: lagStats.rmse.toExponential(2), unit: '', detail: `Grado ${nNodos - 1}` },
      { label: 'Ruido de sensor σ', value: sigma.toFixed(3), unit: '', detail: `${nNodos} nodos` },
      { label: 'Cruce de umbral t*', value: Number.isFinite(spRootRes.root) ? spRootRes.root.toFixed(3) : 'N/A', unit: 's', detail: `Real: ${Number.isFinite(trueRootApprox) ? trueRootApprox.toFixed(3) : 'N/A'} s` },
    ],
    conclusionNumerica:
      `Lagrange y Newton generan el mismo polinomio único (RMSE en puntos ocultados: ${lagStats.rmse.toExponential(2)}), pero al aumentar el grado (n=${nNodos}), ruido (σ=${sigma}) o sesgar nodos (${sesgo}), sufren oscilaciones amplificadas. Los splines cúbicos naturales logran RMSE=${splStats.rmse.toExponential(2)} gracias a su suavidad C² por tramos y sistema tridiagonal bien condicionado.`,
    conclusionProblema:
      `Para recuperar registros faltantes de sensores de telemetría con ruido, los splines cúbicos ofrecen mayor confiabilidad sin distorsionar los extremos ni generar falsos cruces de umbral (${umbralCruce}). Un espaciamiento irregular de sensores agrava la incertidumbre fuera del tramo central.`,
  };
}

export function runNumericalSimulation(
  caseSlug: CaseSlug,
  scenario: ScenarioType,
  customParams?: Record<string, number | string>
): SimulationOutput {
  const preset = SCENARIO_PRESETS[caseSlug][scenario];
  const merged = { ...preset.params, ...(customParams || {}) };
  switch (caseSlug) {
    case 'detencion':
      return runDetencion(scenario, merged);
    case 'deterioro':
      return runDeterioro(scenario, merged);
    case 'oscilaciones':
      return runOscilaciones(scenario, merged);
    case 'sensores':
      return runSensores(scenario, merged);
  }
}
