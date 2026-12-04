# Fase 0 — Diagnóstico del repositorio (antes de las 7 mejoras)

Fecha: 2026-12-04. Rama: `claude/compassionate-thompson-yqgv2j`. Commit base: `3c42e80`.

## Stack

- Frontend: Vite 5 + React 18 + TypeScript 5 (estricto). three.js 0.187 para el cerebro 3D.
- Pruebas: Vitest 2 (23 pruebas unitarias, todas pasan).
- Despliegue: Vercel (sitio estático `dist/`). https://pay-mex-tendencias.vercel.app
- No hay backend, base de datos, autenticación ni funciones serverless.

## Funcionalidades existentes

| Módulo | Ubicación | Estado |
|---|---|---|
| Grafo de 33 agentes AG-00…AG-32 con aristas tipadas | `src/data/agents.ts` | Funciona |
| Motor de orquestación (reductor inmutable, dependencias, reintentos, idempotencia, aprobación humana AG-29/AG-30) | `src/engine/*` | Funciona en el navegador (modo demo) |
| Cerebro 3D, fichas de agente, navegación por vínculos | `src/brain/*`, `src/components/AgentCard.tsx` | Funciona |
| Productos en tendencia: Trend Score heurístico, pronóstico simple, tesis, proveedores, costo puesto, entrega | `src/components/ProductsView.tsx`, `src/domain/trend.ts`, `landedCost.ts`, `delivery.ts` | Funciona con datos demo |
| Ranking de creadores sin seguidores | `src/domain/influencers.ts`, `InfluencersView.tsx` | Funciona con datos demo |
| Portal de comerciantes | `MerchantView.tsx` | Solo simulación de UI (sin OAuth real) |
| Aprendizaje: métricas P/R/F1, PR-AUC, Brier, ECE, MAE, RMSE | `src/domain/learning.ts`, `LearningView.tsx` | Métricas reales sobre registro demo; ciclo sin gobierno ejecutable |

## Integraciones reales

Ninguna. Todas las fuentes (redes sociales, marketplaces, proveedores, tiendas, pagos, logística, tipo de cambio) son datos simulados.

## Mocks

- `src/data/demo.ts`: 6 productos, 11 proveedores y 8 creadores ficticios, etiquetados como DEMO.
- `DemoTransport`: simulación del orquestador. `RealTransport` no existe.

## Riesgos y deuda técnica

1. No hay capa de servidor. Los secretos no pueden vivir en el frontend, así que ningún conector real puede funcionar todavía.
2. El costo puesto omite manejo, transporte nacional, comisiones de pago y diferencial cambiario.
3. Los proveedores solo vienen de China/Hong Kong/Vietnam. Faltan India y Bangladesh.
4. No hay análisis de comentarios por intención, resolución de entidades ni detección de patrocinio.
5. El aprendizaje no registra resultados por versión, no detecta drift y no tiene compuertas que impidan desplegar sin pruebas.
6. El estado en `localStorage` no está aislado por cliente.
7. No hay vista de usuario móvil ni panel de estado de integraciones.
