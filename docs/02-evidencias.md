# Evidencias: pruebas, conectores y capturas

Fecha: 2026-12-04. Commit de código: `af7e1d2`. Producción: https://pay-mex-tendencias.vercel.app

## 1. Pruebas automatizadas

Comando: `npm test` (Vitest 2.1.9). Resultado: **85 pruebas pasan en 5 archivos**. `tsc -b` no reporta errores y `npm run build` termina correctamente.

| Archivo | Pruebas | Tipo | Qué cubre |
|---|---|---|---|
| `src/engine/engine.test.ts` | 10 | unitarias / integración del motor | Grafo de 33 agentes acíclico, dependencias, reintentos acotados, aprobación humana, idempotencia, inmutabilidad |
| `src/domain/domain.test.ts` | 13 | unitarias | Costo puesto por Incoterm, entrega < 30 días solo con evidencia, Trend Score, ranking sin seguidores, métricas |
| `src/domain/mejoras.test.ts` | 37 | unitarias | Las 7 mejoras. Opportunity Score: pesos que suman 100, penalizaciones explicables y pronóstico con intervalo. Clasificación de comentarios. Resolución de entidad. Picos atípicos. Hipótesis Beta. Proveedores ordenados por costo total. RFQ que rechaza aprobación de agente. Escenarios, tornado y Monte Carlo reproducible. Rieles de pago desacoplados. Flujo de 9 etapas con evidencia. Drift PSI. Backtest. Gobierno de modelos: autoaprobación bloqueada y rollback |
| `api/connectors.test.ts` | 22 | integración (red simulada con `fetchImpl`) | Conectores de servidor (ver sección 2) |
| `src/data/client.test.ts` | 3 | unitarias | Aislamiento por cliente (`?cliente=`) y validación del identificador |

## 2. Pruebas de conectores

### 2.1 Con red simulada (`api/connectors.test.ts`)

- integrations-status no expone valores, solo booleanos
- connectorStatus marca configurado solo con todas las variables
- parsea fecha dd/mm/yyyy y valor
- rechaza formato inesperado
- envía Bmx-Token y devuelve la cotización
- error HTTP del proveedor → 502 sin filtrar token
- valida consulta y videoId
- clasifica intención de compra de comentarios reales devueltos por la API
- valida dominio myshopify
- construye URL de autorización con permisos de solo lectura
- install redirige y fija cookie de state HttpOnly
- verifica HMAC y rechaza manipulación
- callback: state distinto → 401; correcto → canjea sin devolver token
- Woo: lectura autorizada → ok
- Woo: 401 → ok=false (no se marca conectado)
- Woo: URL http rechazada
- Magento: usa Bearer y valida forma de respuesta
- id desconocido → 400

Además, `it.each` comprueba con 4 casos que fx, youtube, shopify-install y connector-test (woocommerce) responden 503 "REQUIERE AUTORIZACIÓN" cuando faltan variables (18 + 4 = 22 pruebas).

### 2.2 Contra producción (sin credenciales configuradas)

Ejecutado el 2026-12-04 a las 19:03 UTC con `curl` contra https://pay-mex-tendencias.vercel.app. El resultado esperado y obtenido es que **ningún conector finge estar conectado**: `/api/integrations-status` responde 200 con `configured: false` para los 5 conectores (solo nombres de variables, nunca valores). Cada conector responde 503 "REQUIERE AUTORIZACIÓN" con el nombre de la variable que falta. Un `id` desconocido responde 400.

#### GET /api/integrations-status
```
{"success":true,"data":{"checkedAt":"2026-12-04T19:03:34.922Z","runtime":"vercel-node","connectors":[{"id":"banxico","name":"Banxico SIE (tipo de cambio FIX)","requiredEnv":["BANXICO_TOKEN"],"configured":false},{"id":"youtube","name":"YouTube Data API v3","requiredEnv":["YOUTUBE_API_KEY"],"configured":false},{"id":"shopify","name":"Shopify Admin API (OAuth)","requiredEnv":["SHOPIFY_API_KEY","SHOPIFY_API_SECRET","PUBLIC_APP_URL"],"configured":false},{"id":"woocommerce","name":"WooCommerce REST API","requiredEnv":["WOO_STORE_URL","WOO_CONSUMER_KEY","WOO_CONSUMER_SECRET"],"configured":false},{"id":"magento","name":"Magento / Adobe Commerce REST API","requiredEnv":["MAGENTO_BASE_URL","MAGENTO_TOKEN"],"configured":false}]},"error":null}
HTTP 200
```
#### GET /api/fx
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor BANXICO_TOKEN. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/youtube?q=termo
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor YOUTUBE_API_KEY. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/youtube?q=a
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor YOUTUBE_API_KEY. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/shopify-install?shop=demo.myshopify.com
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor SHOPIFY_API_KEY, SHOPIFY_API_SECRET, PUBLIC_APP_URL. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/connector-test?id=woocommerce
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor WOO_STORE_URL, WOO_CONSUMER_KEY, WOO_CONSUMER_SECRET. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/connector-test?id=magento
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor MAGENTO_BASE_URL, MAGENTO_TOKEN. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/connector-test?id=banxico
```
{"success":false,"data":null,"error":"REQUIERE AUTORIZACIÓN: faltan variables de servidor BANXICO_TOKEN. No se simuló ninguna conexión."}
HTTP 503
```
#### GET /api/connector-test?id=x
```
{"success":false,"data":null,"error":"id debe ser uno de: woocommerce, magento, banxico"}
HTTP 400
```

Conclusión: el estado honesto de todas las integraciones externas es **REQUIERE AUTORIZACIÓN**. Ninguna está "CONECTADA Y VERIFICADA". Para verificarlas hay que configurar las variables de [`.env.example`](../.env.example) en Vercel y repetir estas llamadas. Después hay que usar el botón "Probar conexión real" de la vista Comerciantes.

## 3. Capturas reales

Las capturas se tomaron con Playwright (Chromium) contra el **despliegue de producción**, no contra un build local. Escritorio: 1440×900, `deviceScaleFactor` 2. Móvil: emulación de iPhone 14 Pro. Carpeta: [`screenshots/`](../screenshots/).

| Archivo | Mejora | Qué muestra |
|---|---|---|
| `20-radar-opportunity-score.jpg` | 2 | Ranking por Opportunity Score, desglose por componente, penalizaciones, pronóstico 7/14/30 d con intervalo, hipótesis bayesiana |
| `21-radar-pesos-y-serie-semanal.jpg` | 2 | Pesos editados por el usuario y serie semanal |
| `22-ficha-influencer-comentarios.jpg` | 1 | Ficha de creador: comentarios clasificados por intención, objeciones y quejas |
| `23-influencers-y-resolucion-de-producto.jpg` | 1 | Ranking de creadores y tabla de resolución publicación→producto con confianza |
| `24a-proveedores-rfq-agente-bloqueado.jpg` | 3 | RFQ: aprobación con `AG-` rechazada (solo personas aprueban) |
| `24b-proveedores-costo-total-y-rfq-aprobada.jpg` | 3 | Comparador por costo total puesto, evidencias de verificación, RFQ aprobada pero no enviada |
| `25-costo-puesto-rentabilidad-montecarlo.jpg` | 4 | Desglose por Incoterm, economía unitaria, escenarios, tornado y Monte Carlo |
| `26-comerciantes-estado-real-conectores.jpg` | 5 | Estado real de Shopify, WooCommerce y Magento leído del servidor: "REQUIERE AUTORIZACIÓN"; botones deshabilitados; simulación DEMO separada |
| `27a-operaciones-aprobacion-por-agente-bloqueada.jpg` | 6 | Etapa de pago: aprobación por agente bloqueada |
| `27b-operaciones-fx-conciliacion-seguimiento.jpg` | 6 | FX (DEMO por falta de token), rieles de pago, conciliación, 9 etapas con evidencia, responsable y excepción |
| `28a-gobernanza-autoaprobacion-bloqueada.jpg` | 7 | Un agente intenta aprobar su propio modelo: bloqueado |
| `28b-gobernanza-backtest-despliegue-rollback.jpg` | 7 | Ciclo completo entrenar → backtest → aprobar → desplegar → rollback con auditoría |
| `29-recorrido-senal-a-recomendacion.jpg` | Entregable 9 | Señal → influencer → hipótesis → proveedor → costo puesto → recomendación |
| `30-integraciones-grupo-pay-mex.jpg` | Botón ⓘ | 27 integraciones, 7 categorías, estados honestos, sin logotipos |
| `31a…31h-telefono-*.jpg` | Vista de usuario | Inicio, producto (por qué es tendencia), proveedores y entrega, compra que requiere aprobación, confirmación, radar, seguimiento de pedido, integraciones |
| `31i/31j/31k-telefono-estado-*.jpg` | Vista de usuario | Estados de carga, vacío y error |
| `40-movil-radar.jpg`, `41-movil-proveedores.jpg`, `42-movil-vista-usuario.jpg` | Responsivo | La app en un teléfono real emulado |

Las capturas `01`–`15` corresponden a la entrega anterior (cerebro 3D y centro de operaciones).
