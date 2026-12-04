# Las 7 mejoras de Pay Mex: matriz, arquitectura, integraciones y límites

Fecha: 2026-12-04. Rama: `claude/compassionate-thompson-yqgv2j`. Producción: https://pay-mex-tendencias.vercel.app

El diagnóstico previo está en [00-diagnostico.md](00-diagnostico.md). Las pruebas, la evidencia de los conectores y la lista de capturas están en [02-evidencias.md](02-evidencias.md).

## 1. Matriz de las 7 mejoras

Leyenda: **existente** = ya estaba antes de esta entrega · **parcial** = funciona con datos DEMO o con alguna parte pendiente · **nuevo** = creado en esta entrega · **bloqueado** = requiere credenciales, contratos o aprobaciones de terceros que no existen todavía.

| # | Mejora | Estado | Qué funciona hoy | Qué falta / bloqueado |
|---|---|---|---|---|
| 1 | Influencers e inteligencia social | nuevo + parcial | Ficha de creador con comentarios clasificados (intención alta/media/baja, objeción, queja, pregunta). Resolución de entidad publicación→producto con confianza. Ranking sin seguidores. Detección de picos atípicos. Conector **real** de YouTube Data API v3 (`/api/youtube`): búsqueda con `regionCode=MX` y clasificación de comentarios. | El conector de YouTube está **bloqueado** hasta configurar `YOUTUBE_API_KEY`. TikTok, Instagram y Facebook están planeados: requieren apps aprobadas por cada plataforma. Los creadores de la app son ficticios. |
| 2 | Radar y Opportunity Score | nuevo | Score 0–100 con pesos configurables: intención 20, crecimiento 20, utilidad 15, demanda 15, creadores 10, persistencia 10, abasto 10. Penalizaciones explicables (saturación, riesgo regulatorio, pico sin persistencia, margen bajo). Pronóstico Holt a 7/14/30 días con intervalo. Hipótesis bayesiana Beta(2,8) con umbral 15 %. Serie diaria/semanal. Catálogo de modelos. | Datos de señales DEMO. |
| 3 | Supplier Brain | nuevo + parcial | Comparador por **costo total puesto en México**, no por precio unitario. Países de origen: CN, HK, VN, IN, BD. Verificación basada en evidencia con fecha y vigencia. RFQ con aprobación humana: una aprobación con prefijo `AG-` se rechaza. | Las RFQ **no se envían**: no hay canal contratado. Los proveedores son ficticios. La verificación externa (inspección o auditoría) no está contratada. |
| 4 | Costo puesto y rentabilidad | nuevo (amplía existente) | Desglose por Incoterm (EXW, FOB, CIF, DDP). IGI, DTA e IVA de importación. Economía unitaria y punto de equilibrio. Escenarios (pesimista, base, optimista). Tornado de sensibilidad ±10 %. Monte Carlo (2000 simulaciones, semilla 42). Todos los supuestos son editables. | Fracción arancelaria y fletes reales: los confirma el agente aduanal o el forwarder. |
| 5 | Portal de comerciantes | nuevo + bloqueado | Estado **real** de cada conector, leído de `/api/integrations-status`. Shopify: OAuth real (instalación + callback con verificación HMAC y `state` en cookie HttpOnly). WooCommerce y Magento: prueba real de solo lectura. Por tienda se muestran permisos, última sincronización y errores. Simulación DEMO separada con regla de aprobar antes de publicar. Aislamiento por cliente con `?cliente=`. | **Bloqueado** hasta configurar credenciales. Falta un almacén cifrado para tokens de tienda: hoy el token de Shopify no se persiste. |
| 6 | Pagos, FX y logística | nuevo + parcial | Tipo de cambio FIX **real** de Banxico SIE (`/api/fx`). Si no responde, se usa un valor DEMO etiquetado. Rieles de pago comparados: stablecoin y BTC son opcionales y desacoplados. Flujo de 9 etapas; cada etapa tiene evidencia, responsable y excepciones. Expediente documental y conciliación. **Pay Mex no es banco**: no custodia fondos. | El FX real está **bloqueado** hasta configurar `BANXICO_TOKEN`. No hay proveedor de pagos ni de rastreo contratado. |
| 7 | Cerebro autoevaluativo | nuevo (amplía existente) | Registro de 200 predicciones versionadas con su resultado. Métricas: P/R/F1, PR-AUC, Brier, MAE, RMSE y métricas de negocio. Drift PSI por señal. Utilidad de cada señal. Backtest fuera de muestra. Registro de modelos: entrenar → backtest → aprobar → desplegar → rollback, con auditoría. Solo una persona (`humano:`) aprueba, despliega o revierte. | Registro DEMO. El entrenamiento real y una persistencia de servidor están pendientes. |

Extras de interfaz pedidos:

- **ⓘ Integraciones que Grupo Pay Mex está desarrollando**:
  - 27 integraciones en 7 categorías, con estados honestos y filtro por estado.
  - Consulta en vivo la configuración del servidor.
  - Sin logotipos y sin alianzas inventadas.
  - Ninguna integración aparece como "CONECTADA Y VERIFICADA".
- **Ver cómo usuario de Pay Mex**:
  - Teléfono grande e interactivo.
  - Pantallas: Inicio, Radar, Producto, Pedidos e Integraciones.
  - Estados: normal, cargando, vacío y error.
  - Hoja de confirmación y toast.
  - Etiqueta DEMO visible.
- **Recorrido** (pestaña): señal → influencer → hipótesis → proveedor → costo puesto → recomendación. Cada paso se calcula en vivo.

## 2. Arquitectura

```
┌─────────────────────────── Navegador (React 18 + TS) ───────────────────────────┐
│ App: Cerebro · Agentes · Radar · Tendencias · Influencers · Proveedores ·       │
│      Costo y rentabilidad · Comerciantes · Pagos y logística · Aprendizaje ·    │
│      Recorrido  +  modales: Integraciones · Vista de teléfono                   │
│        │ funciones puras                       │ fetch (sobre {success,data,error})
│        ▼                                       ▼                                 │
│ src/domain/*  (opportunity, social, suppliers,  useApi / fetchEnvelope           │
│  landedCost, profitability, payments,           (1 reintento, detecta no-JSON)   │
│  logistics, governance, …)                                                       │
│ src/data/*    (DEMO etiquetado; estado en localStorage aislado por ?cliente=)    │
└──────────────────────────────────────────────────┬──────────────────────────────┘
                                                   │ HTTPS mismo origen
┌──────────────────────────── Vercel Functions (api/) ────────────────────────────┐
│ integrations-status · fx · youtube · shopify-install · shopify-callback ·       │
│ connector-test                                                                   │
│ _lib/http.ts: sobre uniforme, rate limit en memoria, timeout 8 s, 503 honesto   │
│ _lib/connectors.ts: validación de entrada, HMAC Shopify (timingSafeEqual),      │
│   parseo Banxico, clasificación de comentarios (reutiliza src/domain/social)    │
│ Secretos: solo process.env del servidor. Nunca se envían al navegador.          │
└──────────────────────────────────────────────────┬──────────────────────────────┘
                                                   ▼
        Banxico SIE · YouTube Data API v3 · Shopify Admin (OAuth) ·
        WooCommerce REST v3 · Magento REST   (solo lectura)
```

Decisiones:

- La lógica de negocio vive en `src/domain/` como funciones puras e inmutables. La UI y las funciones de servidor la reutilizan. Ejemplo: `classifyComment` clasifica los comentarios DEMO y también los comentarios reales de YouTube.
- Cada conector recibe `fetchImpl` inyectable, para probarlo sin red.
- Sin credenciales, cada endpoint responde **503 "REQUIERE AUTORIZACIÓN"**. Nunca simula una conexión.
- La etiqueta "CONECTADA Y VERIFICADA" solo aparece tras una prueba real superada en la sesión.

### Flujo de agentes

| Etapa | Agentes | Módulo |
|---|---|---|
| Señales sociales y de búsqueda | AG-01…AG-07 | `domain/social.ts`, `data/social.ts`, `/api/youtube` |
| Creadores y comentarios | AG-08…AG-14 | `domain/influencers.ts`, `InfluencerProfile.tsx` |
| Score, pronóstico e hipótesis | AG-15…AG-19 | `domain/opportunity.ts`, `RadarView.tsx` |
| Proveedores, verificación y RFQ | AG-20…AG-24 | `domain/suppliers.ts`, `SuppliersView.tsx` |
| Costo puesto, entrega y rentabilidad | AG-25…AG-27 | `domain/landedCost.ts`, `profitability.ts`, `delivery.ts` |
| Comerciante: borrador, publicación y oferta | AG-28…AG-30 | `MerchantView.tsx`, conectores de tienda |
| Pagos, FX, logística y expediente | AG-31 | `domain/payments.ts`, `logistics.ts`, `/api/fx` |
| Aprendizaje y gobierno | AG-32 | `domain/governance.ts`, `LearningView.tsx` |

Las acciones que comprometen dinero, publican o despliegan exigen aprobación humana:

- AG-29 (publicar) y AG-30 (oferta/checkout);
- RFQ;
- etapas de pago;
- despliegue de modelos.

## 3. Archivos creados o modificados en esta entrega

- **Servidor:**
  - `api/_lib/http.ts`, `api/_lib/connectors.ts`;
  - `api/integrations-status.ts`, `api/fx.ts`, `api/youtube.ts`, `api/shopify-install.ts`, `api/shopify-callback.ts`, `api/connector-test.ts`;
  - `api/connectors.test.ts`.
- **Dominio:** `src/domain/opportunity.ts`, `social.ts`, `suppliers.ts`, `profitability.ts`, `payments.ts`, `logistics.ts`, `governance.ts`, `mejoras.test.ts`. Se amplió `landedCost.ts`.
- **Datos:**
  - `src/data/radar.ts`, `social.ts`, `operations.ts`, `integrations.ts`;
  - `client.ts` y `client.test.ts` (aislamiento por cliente);
  - `demo.ts`, que se amplió.
- **UI:**
  - `src/components/RadarView.tsx`, `SuppliersView.tsx`, `ProfitView.tsx`, `OperationsView.tsx`, `LearningView.tsx`;
  - `InfluencerProfile.tsx` y `InfluencersView.tsx`;
  - `MerchantView.tsx`, `IntegrationsModal.tsx`, `JourneyView.tsx`, `PhonePreview.tsx`;
  - `ui.tsx` y `useApi.ts`;
  - `src/App.tsx`, `src/main.tsx`, `src/mejoras.css`.
- **Motor:** `src/engine/transport.ts` (claves de almacenamiento por cliente).
- **Configuración:** `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `package.json` (tipos de Node).

## 4. Variables de entorno (sin secretos)

Se configuran en Vercel → Project → Settings → Environment Variables. Ver [`.env.example`](../.env.example). Ninguna usa el prefijo `VITE_`, así que ninguna llega al navegador.

| Variable | Conector | Dónde se obtiene |
|---|---|---|
| `BANXICO_TOKEN` | Tipo de cambio FIX (serie SF43718) | Token gratuito del SIE de Banxico |
| `YOUTUBE_API_KEY` | YouTube Data API v3 | Google Cloud Console, con la API habilitada y la clave restringida |
| `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET` | Shopify OAuth | App en Shopify Partners |
| `PUBLIC_APP_URL` | URL de callback de Shopify | Ejemplo: `https://pay-mex-tendencias.vercel.app` |
| `WOO_STORE_URL`, `WOO_CONSUMER_KEY`, `WOO_CONSUMER_SECRET` | WooCommerce (solo lectura) | WooCommerce → Ajustes → Avanzado → REST API, con permiso de lectura |
| `MAGENTO_BASE_URL`, `MAGENTO_TOKEN` | Magento / Adobe Commerce | Sistema → Integraciones, con recursos de solo lectura |

## 5. Lista de integraciones (27)

| Categoría | Integración | Estado |
|---|---|---|
| Redes e influencers | TikTok (APIs oficiales) | PLANEADA |
| | Instagram Graph API | PLANEADA |
| | Facebook (Graph API) | PLANEADA |
| | YouTube Data API v3 | EN DESARROLLO (código listo; requiere clave) |
| | Plataforma de social listening | PLANEADA |
| Marketplaces y descubrimiento | Mercado Libre API | PLANEADA |
| | Amazon Selling Partner API | PLANEADA |
| | Tendencias de búsqueda | ESTADO POR CONFIRMAR |
| Proveedores y abastecimiento | Directorios B2B internacionales | PLANEADA |
| | Verificación e inspección | PLANEADA |
| | Envío de RFQ | PLANEADA |
| E-commerce | Shopify Admin API (OAuth) | EN DESARROLLO (código listo; requiere app) |
| | WooCommerce REST API | EN DESARROLLO (código listo; requiere claves) |
| | Magento / Adobe Commerce REST | EN DESARROLLO (código listo; requiere token) |
| Pagos y divisas | Banxico SIE (FIX) | EN DESARROLLO (código listo; requiere token) |
| | Proveedor de pagos regulado (tarjeta, SPEI) | PLANEADA |
| | Pagos internacionales a proveedores | PLANEADA |
| | Stablecoins / Bitcoin (opcional, desacoplado) | REQUIERE AUTORIZACIÓN |
| Logística y aduanas | Cotizadores de flete | PLANEADA |
| | Rastreo de envíos | PLANEADA |
| | Agente aduanal | PLANEADA |
| | Última milla | PLANEADA |
| IA, datos y orquestación | Orquestador AG-00 (motor en navegador) | EN PRUEBAS |
| | Hosting y funciones (Vercel) | EN PRUEBAS |
| | Base de datos por cliente y almacén de credenciales | PLANEADA |
| | Modelos de lenguaje / NLP a escala | PLANEADA |
| | Auditoría y observabilidad | PLANEADA |

Ninguna integración externa está "CONECTADA Y VERIFICADA" a la fecha.

## 6. Limitaciones

- Todas las señales, creadores, productos, proveedores, pedidos y predicciones son **DEMO** y están etiquetados en pantalla.
- Los conectores reales están desplegados y probados con red simulada. En producción responden 503 hasta que se configuren sus variables.
- No hay base de datos:
  - el estado vive en `localStorage`, aislado por `?cliente=`;
  - el rate limit es en memoria, por instancia de la función.
- El token de Shopify se intercambia pero **no se persiste**. Falta un almacén cifrado.
- Las RFQ, los pagos y las publicaciones nunca se ejecutan contra terceros.
- Los impuestos y fletes son estimaciones hasta la clasificación arancelaria y la cotización del transportista.
- La clasificación de comentarios usa reglas léxicas explicables, no un modelo entrenado.

## 7. Próximos hitos

1. Configurar `BANXICO_TOKEN` y `YOUTUBE_API_KEY`. Repetir la prueba y registrar la evidencia: es la primera integración que puede quedar "CONECTADA Y VERIFICADA".
2. Crear la app de Shopify (Partners), configurar sus variables y probar OAuth contra una tienda de desarrollo.
3. Agregar una base de datos por cliente y un almacén cifrado de tokens. Persistir predicciones, resultados y auditoría en el servidor.
4. Solicitar acceso a las APIs oficiales de TikTok, Meta y Mercado Libre.
5. Contratar un proveedor de pagos regulado, un forwarder y un agente aduanal. Sustituir los supuestos por cotizaciones.
6. Entrenar el modelo candidato con resultados reales y repetir el backtest antes de cualquier despliegue.
