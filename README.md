# SIMTELE-RISK — Plataforma Web de Métodos Numéricos y Seguimiento Semana 3

Aplicación web integrada (Frontend + Backend + Base de Datos SQLite) desarrollada para el proyecto final de **Métodos Numéricos** (3 semanas · 25 puntos). Modela escenarios operativos hipotéticos en un sistema de transporte por cable inspirado en Mi Teleférico (La Paz) e incluye un panel interactivo de seguimiento de tareas y rúbrica para la **Semana 3**.

> **Aviso metodológico:** Todos los parámetros, series y escenarios del sistema son **sintéticos y estrictamente educativos**. No existe conexión con equipos de control reales ni se describen fallas verificadas de ninguna empresa.

---

## 1. Arquitectura y tecnologías

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4 (con selector de **modo oscuro y modo claro**, tipografía Syne / Outfit / JetBrains Mono y gráficas SVG interactivas con inspección punto a punto).
- **Backend:** Node.js + Express (`server.ts`) con API REST para cálculo numérico, gestión de tareas semanales y verificación de reproducibilidad.
- **Base de datos:** SQLite relacional (`node:sqlite` en el archivo `simtele_risk.db`) creada automáticamente a partir de `server/schema.sql`.

---

## 2. Cobertura matemática y los cuatro módulos obligatorios

Cada módulo ejecuta y compara los **3 escenarios obligatorios**: `NORMAL`, `ESTRÉS` y `MAL_CONDICIONADO` (matriz `3 × 4`), con tablas de iteraciones/refinamiento, dos gráficas interactivas (solución y error/convergencia) y dos conclusiones diferenciadas (**Conclusión Numérica** y **Conclusión del Problema**).

| Módulo | Caso de estudio | Ecuación / Modelo | Métodos implementados | Referencia de verificación |
| :--- | :--- | :--- | :--- | :--- |
| **01** | **Detención de emergencia de cabinas** | `dx/dt = v`, `dv/dt = -(a + k_d·v)` para `t ≥ t_r` | **EDO:** RK2 (Heun), RK4 · **Integración:** Trapecio compuesto, Simpson 1/3 compuesto, Romberg · **Raíces:** Bisección, Newton-Raphson, Secante | Solución analítica cerrada `v(t) = v₀ - at`, `d = v₀²/(2a)` y formulación continua por tramos |
| **02** | **Deterioro mecánico y mantenimiento** | `D(t) = D₀ + αt + βt² = D_umbral` y `A·x* = b` (SPD 4×4) | **Sistemas Lineales:** Eliminación Gaussiana, LU (Doolittle), Jacobi, Gauss-Seidel, Gradiente Conjugado (SPD) · **Raíces:** Bisección, Newton-Raphson, Secante | Matriz SPD 4×4 con `x*` conocido, número de condición `κ₂(A)` y raíz cuadrática exacta |
| **03** | **Oscilaciones por viento** | `m·x''(t) + c·x'(t) + k·x(t) = F₀·sin(ω_f·t)` | **EDO:** RK2 (Heun), RK4 · **Integración de `∫x(t)²dt`:** Trapecio compuesto, Simpson 1/3 compuesto, Romberg | Solución analítica subamortiguada libre (`F₀ = 0`) y forzada armónica + Romberg de alta precisión |
| **04** | **Reconstrucción de señales de sensores** | `P_n(t)` vs `S_3(t)` sobre nodos con ruido `σ` | **Interpolación:** Lagrange, Newton (diferencias divididas), Splines cúbicos naturales (sistema tridiagonal) · **Raíces:** Bisección sobre spline para cruce de umbral | Señales sintéticas `sin(t)` y exponencial amortiguada con 3 puntos ocultados de validación |

### Teoría de errores transversal
Implementada en todos los módulos y familias de métodos:
- **Error absoluto:** `|aprox - ref|`
- **Error relativo y porcentual:** `|aprox - ref| / |ref|` (protegido contra división por cero cuando `|ref| < 1e-14`)
- **Residual:** `|f(x)|` o `||Ax - b||₂`
- **Sensibilidad y condicionamiento:** variación frente a paso `h`, ruido `σ`, nodos agrupados (fenómeno de Runge), derivada pequeña `f'(t*)` y número de condición espectral `κ₂(A)`.

---

## 3. Panel interactivo de progreso (Semana 3 · 25 puntos)

El sistema incluye un centro de control de avance conectado directamente a SQLite (`tarea_semana` y `progreso_historial`):
- **Gráfica interactiva de trayectoria semanal (Semanas 1 a 3):** compara el puntaje acumulado contra la meta semanal (`6 → 15 → 25 pts`) y la cobertura de los `12` escenarios.
- **Gráfica por criterio de rúbrica:** desglose interactivo de los 7 criterios evaluables (al hacer clic en una barra se filtran las tareas asociadas).
- **Matriz `3 × 4` en tiempo real:** muestra qué escenarios ya están validados en base de datos y permite abrir cualquiera con un clic.
- **Gestor de tareas:** permite cambiar estado (`Pendiente`, `En progreso`, `Completada`), ajustar porcentaje de avance o agregar nuevas tareas de Semana 3.

---

## 4. Modelo de datos relacional (`server/schema.sql`)

La base de datos `simtele_risk.db` implementa las 6 entidades obligatorias más las tablas de seguimiento semanal:

- `caso_estudio` (`id`, `slug`, `nombre`, `modelo_version`, `ecuacion_principal`, `descripcion`)
- `escenario` (`id`, `caso_id`, `tipo`, `parametros_json`, `fuente_datos`, `descripcion`)
- `simulacion` (`id`, `escenario_id`, `fecha`, `usuario_equipo`, `estado`, `parametros_usados_json`, `nota`)
- `ejecucion_metodo` (`id`, `simulacion_id`, `familia`, `metodo`, `tolerancia`, `paso`, `max_iter`, `convergio`, `tiempo_ms`, `numero_condicion`)
- `iteracion_resultado` (`id`, `ejecucion_id`, `numero`, `aproximacion_json`, `residual`, `error_abs`, `error_rel`)
- `resultado_resumen` (`id`, `ejecucion_id`, `referencia`, `valor_json`, `metrica_error_json`, `interpretacion`, `conclusion_numerica`, `conclusion_problema`)
- `tarea_semana` (`id`, `semana`, `codigo`, `titulo`, `criterio_rubrica`, `puntos`, `estado`, `progreso_pct`, `caso_id`, `fecha_objetivo`, `actualizado_en`, `evidencia_nota`)
- `progreso_historial` (`id`, `fecha`, `semana`, `tareas_completadas`, `tareas_totales`, `puntos_acumulados`, `escenarios_validados`)

---

## 5. Estructura del proyecto

```text
├── index.html                        # Entrada HTML, fuentes y tema claro/oscuro inicial
├── metadata.json                     # Metadatos de la aplicación
├── package.json                      # Dependencias y scripts (dev, build, start, lint)
├── server.ts                         # Servidor Express, API REST y Vite middleware
├── server/
│   ├── schema.sql                    # Script DDL relacional SQLite
│   ├── db.ts                         # Inicialización SQLite, datos iniciales y persistencia
│   └── numerical.ts                  # Motor de métodos numéricos y teoría de errores
└── src/
    ├── App.tsx                       # Navegación principal, Inicio y selector Claro/Oscuro
    ├── index.css                     # Tailwind CSS v4 (@custom-variant dark) y tipografía
    ├── main.tsx                      # Montaje de React
    ├── types.ts                      # Tipos TypeScript compartidos
    └── components/
        ├── InteractiveCharts.tsx     # Gráficas SVG interactivas (progreso, rúbrica, curvas, error)
        ├── Week3Dashboard.tsx        # Tablero de progreso Semana 3 y gestor de tareas
        ├── ModuleWorkbench.tsx       # Simulador de los 4 módulos y 3 escenarios
        ├── HistoryView.tsx           # Historial y verificación de relanzamiento
        └── DatabaseSchemaView.tsx    # Diagrama Entidad-Relación (DER) y script SQL
