# PAY MEX — Living Neural Brain

> From social signals to products at your door.

Interfaz interactiva que fusiona un **cerebro neuronal holográfico 3D** (manipulable en 360°) con un **centro de operaciones multiagente** que organiza los 33 agentes de Pay Mex (AG-00 a AG-32), sus vínculos, tareas, métricas, evidencias, aprobaciones e historial.

**Importante:** los datos de la app son **DEMO — DATOS SIMULADOS** y están etiquetados en pantalla. Toda cifra, creador, producto y proveedor es ficticio.

Hay conectores reales de servidor para YouTube, Banxico, Shopify (OAuth), WooCommerce y Magento. Están desplegados, pero **ninguno está conectado y verificado**: responden "REQUIERE AUTORIZACIÓN" hasta que se configuren sus variables (ver [`.env.example`](.env.example)).

## Las 7 mejoras (entrega 2026-12-04)

- Matriz existente / parcial / nuevo / bloqueado, arquitectura, variables de entorno, integraciones, limitaciones y próximos hitos: [docs/01-mejoras.md](docs/01-mejoras.md).
- Pruebas, evidencia de conectores contra producción y lista de capturas: [docs/02-evidencias.md](docs/02-evidencias.md).
- Diagnóstico previo: [docs/00-diagnostico.md](docs/00-diagnostico.md).
- Video explicativo «Los 33 agentes» (2 min, con voz en off TTS): guion, dirección de arte, prompts de B-roll, locución y render en [docs/03-video.md](docs/03-video.md). Reproductor: `/video.html`; MP4 en `video/pay-mex-33-agentes.mp4`.

Pestañas nuevas: Radar, Proveedores, Costo y rentabilidad, Pagos y logística, Recorrido. Las pestañas Influencers, Comerciantes y Aprendizaje se ampliaron.

Botones nuevos: **ⓘ Integraciones que Grupo Pay Mex está desarrollando** y **Ver cómo usuario de Pay Mex**.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 106 pruebas (Vitest): dominio, motor, conectores y video
npm run build      # build de producción en dist/
```

Parámetros de URL útiles: `?fresh=1` ignora el estado guardado; `?speed=2` acelera la simulación. Rutas: `#/cerebro`, `#/agentes`, `#/tendencias/p1`, `#/influencers`, `#/radar`, `#/proveedores/p1`, `#/rentabilidad/p1`, `#/comerciantes`, `#/operaciones`, `#/aprendizaje`, `#/recorrido`. `?cliente=<id>` aísla el estado por cliente.

## A. Diagnóstico técnico (Fase 1)

- El repositorio solo contenía un `README.md` y configuración de herramientas en `.claude/`. No había framework, backend, base de datos, autenticación, orquestador ni conectores que preservar.
- Por eso se creó desde cero un frontend Vite + React 18 + TypeScript con un motor de orquestación en el navegador, separado de la UI, listo para sustituirse por un backend real.

## B. Arquitectura

```
┌──────────────── UI (React) ────────────────┐
│ App ─ paneles laterales ─ franja inferior  │
│  ├─ BrainCanvas ──► BrainScene (three.js)  │
│  ├─ AgentCard / AgentCatalog               │
│  └─ Tendencias · Influencers · Comerciantes│
│     · Aprendizaje                          │
└───────────────▲────────────────────────────┘
                │ suscripción a RunState
┌───────────────┴──── OrchestratorTransport ─┐
│ DemoTransport (actual)  │ RealTransport    │
│  planTick → eventos     │ (pendiente: SSE/ │
│  applyEvent (reductor)  │  WebSocket)      │
│  localStorage           │                  │
└───────────────▲─────────┴──────────────────┘
                │
   data/agents.ts (grafo 33 agentes + aristas tipadas)
   domain/* (score, costo puesto, entrega, ranking, métricas)
```

- **Grafo** (`src/data/agents.ts`): IDs estables, metadatos por agente y aristas `data | control | validation | dependency | delegation`. El subgrafo de ejecución es acíclico (orden topológico verificado por prueba).
- **Motor** (`src/engine/`): reductor puro e inmutable de eventos (`RUN_STARTED`, `TASK_QUEUED`, `TASK_STARTED`, `TASK_COMPLETED`, `TASK_RETRY`, `TASK_FAILED`, `MESSAGE`, `APPROVAL_*`, `RUN_COMPLETED`). Planificador con dependencias, concurrencia máxima 7, reintentos acotados (2), idempotencia por `runId` + `seq`, y aprobación humana obligatoria para AG-29 (publicar) y AG-30 (oferta/checkout). El estado persiste en `localStorage`.
- **Cerebro 3D** (`src/brain/`): three.js sin React Three Fiber, porque la escena es un único lienzo imperativo con ~10 000 partículas y shaders propios; R3F añadiría una capa de reconciliación sin beneficio. `TrackballControls` permite rotación libre en los tres ejes (OrbitControls bloquea el polo). `Line2` dibuja vínculos gruesos y los pulsos se mueven de origen a destino para mostrar la dirección del flujo.
- **Dependencias nuevas:** `three` (motor WebGL). Desarrollo: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, tipos.

## C. Archivos creados

`index.html`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `vercel.json`, `src/main.tsx`, `src/App.tsx`, `src/useEngine.ts`, `src/styles.css`, `src/data/{agents,demo}.ts`, `src/engine/{types,reducer,driver,transport,selectors}.ts`, `src/brain/{geometry,BrainScene}.ts`, `src/domain/{trend,landedCost,delivery,influencers,learning}.ts`, `src/components/*.tsx`, pruebas `src/**/*.test.ts`, `screenshots/*.jpg`.

## E. Pruebas

`npm test`: 106 pruebas pasan (detalle en [docs/02-evidencias.md](docs/02-evidencias.md); las 21 del video están en `src/video/video.test.ts`). Las 23 originales cubren: 33 agentes con ficha completa; aristas válidas; grafo acíclico; ejecución completa; ningún agente inicia antes que sus dependencias; reintentos acotados; aprobación obligatoria y rechazo sin ejecución; idempotencia; inmutabilidad; costo puesto por Incoterm (EXW/FOB/CIF/DDP); promesa “menor a 30 días” solo con evidencia completa; score explicable; ranking que ignora seguidores; precision/recall/F1, PR-AUC, Brier, ECE, MAE y RMSE.

## F. Capturas reales

Tomadas con Playwright (Chromium) sobre el build de producción en ejecución (`vite preview`). Carpeta `screenshots/`.

| # | Archivo | Qué se ve · control · respuesta · agentes |
|---|---|---|
| 1 | `01-vista-general.jpg` | Dashboard fusionado con el cerebro girando y una ejecución en curso. Control: **▶ Ejecutar**. AG-00 descompone el objetivo; la capa A procesa. |
| 2 | `02-cerebro-rotado.jpg` | Arrastre con el mouse: rotación libre; la auto-rotación 360° se detiene al interactuar. |
| 3 | `03-zoom-nodo-seleccionado.jpg` | Clic en el nodo AG-16: la cámara se orienta y acerca; se resaltan sus vínculos entrantes y salientes; tooltip con ID, estado y tarea. |
| 4 | `04-ficha-agente.jpg` | Ficha de AG-16: propósito, entradas/procesos/salidas, anteriores y siguientes con tipo de vínculo, mensajes, subagentes, permisos, fuentes, evidencias, errores e historial. |
| 4b | `04b-navegacion-por-vinculo.jpg` | Clic en el vínculo hacia AG-18: se abre el agente destino; los botones ‹ › recorren el grafo. |
| 5 | `05-conexiones-capa-resaltadas.jpg` | Leyenda **Capa C**: se resaltan todas las conexiones de AG-15 a AG-20; el resto se atenúa. |
| 6 | `06-pipeline-y-aprobaciones.jpg` | Pipeline de 10 etapas en ejecución; AG-29 y AG-30 esperan aprobación humana (botones Aprobar/Rechazar). |
| 7 | `07-top-influencers.jpg` | Creadores ficticios ordenados por relevancia, interacción, intención y consistencia, con filtros. AG-09, AG-10, AG-12. |
| 8 | `08-productos-en-tendencia.jpg` | Tarjetas con score, cambios, pronóstico 7/14/30 d con banda, costo puesto, margen y entrega. AG-15 a AG-20. |
| 9 | `09-hipotesis-y-tesis.jpg` | “Ver tesis”: hipótesis, tesis a favor/en contra con fecha y fuente, validación, invalidación y desglose del score. AG-19. |
| 10 | `10-comparador-proveedores.jpg` | Comparador de proveedores asiáticos ficticios: verificación, precio con fecha y vigencia, MOQ, Incoterm, riesgos. AG-21 a AG-24. |
| 11 | `11-costo-puesto-y-entrega.jpg` | Costo puesto en México editable (proveedor, cantidad, tipo de cambio, arancel) con etiqueta de tipo de dato, y validación de entrega con línea de tiempo. AG-25 a AG-27. |
| 12 | `12a-autorizacion-tienda.jpg`, `12b-vista-comerciante.jpg` | Autorización simulada (solo lectura) y flujo de 10 pasos; publicar está bloqueado hasta aprobar. AG-28, AG-29. |
| 13 | `13a-movil-cerebro.jpg`, `13b-movil-ficha.jpg` | iPhone 13: paneles desplegables, controles táctiles; toque en un nodo abre la ficha como hoja inferior. |
| 14 | `14-aprendizaje.jpg` | Ciclo de aprendizaje, métricas en vivo, versiones de modelo, aprobación y rollback (demo). AG-32. |
| 15 | `15-catalogo-33-agentes.jpg` | Catálogo de los 33 agentes con búsqueda y filtro por capa. |

## G. Integraciones

| Integración | Estado |
|---|---|
| Redes sociales (TikTok, Instagram, Facebook, YouTube) | Pendiente — sin conector |
| Marketplaces y búsquedas | Pendiente |
| Directorios B2B / KYC de proveedores | Pendiente |
| Tarifas logísticas | Pendiente |
| Shopify / Magento / WooCommerce | Pendiente — flujo OAuth simulado en UI |
| Pagos (incl. Bitcoin/stablecoins opcionales) | No implementado |
| Backend de orquestación (`RealTransport`) | Pendiente — botón “Real” deshabilitado |

## H. Riesgos, limitaciones y próximos pasos

- Los números son simulados; el score es heurístico y no una probabilidad calibrada.
- El cálculo de costo puesto usa supuestos indicativos (arancel 15 %, DTA 0.8 %, IVA 16 % acreditable, tipo de cambio 18). La fracción arancelaria real debe confirmarla un agente aduanal.
- Las capturas usan render WebGL por software (SwiftShader). En GPU real la escena es más fluida.
- Próximos pasos: backend con cola de tareas y eventos SSE; conectores con OAuth y mínimo privilegio; secretos solo en servidor; aislamiento por cliente; filtro anti prompt-injection en contenido externo; registro de predicciones versionado para AG-32.
