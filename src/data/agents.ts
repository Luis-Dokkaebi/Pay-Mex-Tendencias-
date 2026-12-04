// Grafo de agentes Pay Mex: IDs estables AG-00 … AG-32, metadatos y aristas tipadas.

export type LayerId = 'CORE' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type EdgeType = 'data' | 'control' | 'validation' | 'dependency' | 'delegation';
export type Autonomy = 'supervisada' | 'semi-autónoma' | 'autónoma acotada';

export interface Layer {
  id: LayerId;
  name: string;
  color: string;
}

export interface Agent {
  id: string; // AG-00
  index: number;
  name: string;
  layer: LayerId;
  purpose: string;
  inputs: string[];
  processes: string[];
  outputs: string[];
  autonomy: Autonomy;
  permissions: string[];
  sources: string[];
  subagents: string[];
  requiresApproval: boolean;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
  type: EdgeType;
  label: string;
}

export const LAYERS: Record<LayerId, Layer> = {
  CORE: { id: 'CORE', name: 'Núcleo — Meta-Orchestrator', color: '#e6fbff' },
  A: { id: 'A', name: 'Capa A — Detección de mercado', color: '#22d3ee' },
  B: { id: 'B', name: 'Capa B — Influencers y comentarios', color: '#8b5cf6' },
  C: { id: 'C', name: 'Capa C — Producto y pronóstico', color: '#e040fb' },
  D: { id: 'D', name: 'Capa D — Proveedores asiáticos', color: '#ffb020' },
  E: { id: 'E', name: 'Capa E — Comercio y entrega', color: '#ff5d73' },
  F: { id: 'F', name: 'Capa F — Gobernanza y aprendizaje', color: '#34f5a0' },
};

export const EDGE_TYPE_META: Record<EdgeType, { label: string; color: string; dashed: boolean }> = {
  data: { label: 'Datos', color: '#22d3ee', dashed: false },
  control: { label: 'Control', color: '#9ec5ff', dashed: false },
  validation: { label: 'Validación', color: '#34f5a0', dashed: false },
  dependency: { label: 'Dependencia', color: '#ffb020', dashed: true },
  delegation: { label: 'Delegación', color: '#c084fc', dashed: true },
};

type AgentSeed = Omit<Agent, 'index' | 'requiresApproval' | 'autonomy' | 'permissions' | 'subagents'> &
  Partial<Pick<Agent, 'requiresApproval' | 'autonomy' | 'permissions' | 'subagents'>>;

const READ_ONLY = ['lectura de fuentes autorizadas', 'escritura en almacén de señales'];

const SEEDS: AgentSeed[] = [
  {
    id: 'AG-00', name: 'PAY MEX BRAIN / META-ORCHESTRATOR', layer: 'CORE',
    purpose: 'Coordina el sistema, descompone objetivos, asigna agentes, gestiona dependencias y consolida resultados.',
    inputs: ['Objetivo del usuario o comerciante', 'Estados y resultados de agentes', 'Políticas de aprobación'],
    processes: ['Descomposición en tareas', 'Selección y asignación de agentes', 'Ejecución paralela/secuencial según dependencias', 'Resolución de conflictos por reglas explícitas', 'Solicitud de aprobación humana para acciones sensibles'],
    outputs: ['Plan de ejecución', 'Resultados consolidados', 'Traza de auditoría'],
    autonomy: 'semi-autónoma',
    permissions: ['orquestar agentes', 'leer resultados', 'solicitar aprobaciones', 'NO ejecutar pagos/publicaciones'],
    sources: ['Bus de eventos interno', 'Registro de tareas'],
    subagents: ['Planner', 'Dependency Resolver', 'Conflict Arbiter', 'Context Keeper'],
  },
  // CAPA A
  { id: 'AG-01', name: 'Social Listening Connector', layer: 'A', purpose: 'Conecta fuentes permitidas y normaliza datos.', inputs: ['Credenciales OAuth de fuentes autorizadas', 'Consultas por categoría'], processes: ['Ingesta respetando límites de API', 'Normalización de esquema', 'Deduplicación', 'Filtro anti prompt-injection de contenido externo'], outputs: ['Señales normalizadas'], sources: ['APIs oficiales (pendiente de conexión)'], subagents: ['Rate-limit Guard', 'Schema Normalizer'] },
  { id: 'AG-02', name: 'TikTok Trend Analyst', layer: 'A', purpose: 'Analiza tendencias y señales disponibles de TikTok.', inputs: ['Señales normalizadas de TikTok'], processes: ['Velocidad de hashtags', 'Detección de productos en video', 'Ventana temporal de crecimiento'], outputs: ['Tendencias TikTok con fecha y fuente'], sources: ['TikTok API oficial (pendiente)'], subagents: ['Hashtag Velocity'] },
  { id: 'AG-03', name: 'Instagram Trend Analyst', layer: 'A', purpose: 'Analiza publicaciones, Reels, hashtags y comentarios autorizados.', inputs: ['Señales normalizadas de Instagram'], processes: ['Análisis de Reels y hashtags', 'Extracción de menciones de producto'], outputs: ['Tendencias Instagram'], sources: ['Instagram Graph API (pendiente)'], subagents: [] },
  { id: 'AG-04', name: 'Facebook & Community Analyst', layer: 'A', purpose: 'Analiza conversaciones y comunidades accesibles legalmente.', inputs: ['Conversaciones públicas autorizadas'], processes: ['Clustering de temas', 'Detección de necesidades'], outputs: ['Temas de comunidad'], sources: ['Meta APIs (pendiente)'], subagents: [] },
  { id: 'AG-05', name: 'YouTube & Video Commerce Analyst', layer: 'A', purpose: 'Analiza videos y comentarios disponibles.', inputs: ['Metadatos y comentarios de YouTube'], processes: ['Reseñas y unboxings', 'Menciones de producto'], outputs: ['Señales de video commerce'], sources: ['YouTube Data API (pendiente)'], subagents: [] },
  { id: 'AG-06', name: 'Marketplace Demand Analyst', layer: 'A', purpose: 'Analiza rankings, reseñas, precios y disponibilidad con acceso autorizado.', inputs: ['Rankings y precios de marketplaces autorizados'], processes: ['Precio de referencia MX', 'Volumen de reseñas', 'Disponibilidad'], outputs: ['Demanda en marketplace'], sources: ['APIs de marketplace con acuerdo (pendiente)'], subagents: ['Price Tracker'] },
  { id: 'AG-07', name: 'Search Intent Analyst', layer: 'A', purpose: 'Analiza búsquedas, consultas relacionadas y estacionalidad.', inputs: ['Volúmenes de búsqueda'], processes: ['Consultas relacionadas', 'Estacionalidad'], outputs: ['Intención de búsqueda'], sources: ['Herramientas de tendencias de búsqueda (pendiente)'], subagents: [] },
  { id: 'AG-08', name: 'Mexican Consumer Language Analyst', layer: 'A', purpose: 'Interpreta expresiones, necesidades y objeciones del consumidor mexicano.', inputs: ['Textos de redes y comentarios'], processes: ['Modismos y regionalismos MX', 'Mapeo necesidad → producto'], outputs: ['Lexicón de intención MX'], sources: ['Corpus interno'], subagents: ['Slang Lexicon'] },
  // CAPA B
  { id: 'AG-09', name: 'Creator Discovery', layer: 'B', purpose: 'Descubre creadores relevantes por categoría y mercado.', inputs: ['Tendencias por plataforma'], processes: ['Descubrimiento por categoría', 'Relevancia temática'], outputs: ['Lista de creadores candidatos'], sources: ['Perfiles públicos vía APIs oficiales'], subagents: [] },
  { id: 'AG-10', name: 'Influencer Quality Analyst', layer: 'B', purpose: 'Evalúa calidad de audiencia, consistencia y señales de engagement artificial sin acusaciones no probadas.', inputs: ['Creadores candidatos'], processes: ['Consistencia de interacción', 'Señales anómalas (sin acusar)'], outputs: ['Score de calidad con limitaciones'], sources: ['Métricas públicas disponibles'], subagents: [] },
  { id: 'AG-11', name: 'Comment Mining', layer: 'B', purpose: 'Identifica preguntas y comentarios relevantes.', inputs: ['Comentarios autorizados'], processes: ['Extracción de preguntas', 'Filtro de spam'], outputs: ['Comentarios relevantes'], sources: ['Comentarios vía APIs oficiales'], subagents: [] },
  { id: 'AG-12', name: 'Purchase Intent Classifier', layer: 'B', purpose: 'Clasifica intención de compra alta, media o baja.', inputs: ['Comentarios relevantes', 'Lexicón MX'], processes: ['Clasificación alta/media/baja'], outputs: ['Intención de compra por producto'], sources: ['Modelo interno versionado'], subagents: [] },
  { id: 'AG-13', name: 'Sentiment & Objection Analyst', layer: 'B', purpose: 'Identifica sentimiento, dudas, quejas y objeciones.', inputs: ['Comentarios relevantes', 'Lexicón MX'], processes: ['Sentimiento', 'Objeciones y quejas'], outputs: ['Mapa de objeciones'], sources: ['Modelo interno versionado'], subagents: [] },
  { id: 'AG-14', name: 'Viral Diffusion Analyst', layer: 'B', purpose: 'Mide difusión, velocidad y diversidad de conversación.', inputs: ['Tendencias TikTok/Instagram'], processes: ['Velocidad', 'Diversidad de creadores'], outputs: ['Índice de difusión'], sources: ['Señales agregadas'], subagents: [] },
  // CAPA C
  { id: 'AG-15', name: 'Product Entity Resolution', layer: 'C', purpose: 'Identifica productos, variantes, marcas y duplicados.', inputs: ['Menciones de producto', 'Marketplace', 'Búsquedas'], processes: ['Resolución de entidades', 'Deduplicación de variantes'], outputs: ['Catálogo canónico de productos'], sources: ['Señales normalizadas'], subagents: [] },
  { id: 'AG-16', name: 'Product Trend Scoring', layer: 'C', purpose: 'Calcula score explicable de tendencia.', inputs: ['Intención', 'Sentimiento', 'Difusión', 'Calidad de creadores', 'Catálogo de comerciante'], processes: ['Score 0–100 heurístico con contribuciones'], outputs: ['Trend Score explicable'], sources: ['Señales agregadas'], subagents: [] },
  { id: 'AG-17', name: 'Seasonality & Event Analyst', layer: 'C', purpose: 'Evalúa temporadas, clima y eventos.', inputs: ['Calendario MX', 'Estacionalidad de búsqueda'], processes: ['Ajuste estacional'], outputs: ['Factores de temporada'], sources: ['Calendario comercial MX'], subagents: [] },
  { id: 'AG-18', name: 'Demand Forecasting', layer: 'C', purpose: 'Genera pronósticos 7/14/30 días con incertidumbre.', inputs: ['Trend Score', 'Factores de temporada'], processes: ['Pronóstico con bandas'], outputs: ['Pronóstico 7/14/30 días'], sources: ['Modelo versionado'], subagents: [] },
  { id: 'AG-19', name: 'Hypothesis & Thesis Generator', layer: 'C', purpose: 'Crea hipótesis y tesis a favor/en contra con evidencias.', inputs: ['Score', 'Pronóstico', 'Riesgos'], processes: ['Hipótesis verificable', 'Tesis a favor / en contra', 'Criterios de validación/invalidación'], outputs: ['Tesis por producto'], sources: ['Evidencias registradas'], subagents: [] },
  { id: 'AG-20', name: 'Product Risk & Saturation', layer: 'C', purpose: 'Analiza saturación, competencia, devoluciones y riesgos.', inputs: ['Objeciones', 'Marketplace'], processes: ['Saturación', 'Competencia', 'Riesgo de devoluciones'], outputs: ['Perfil de riesgo'], sources: ['Señales agregadas'], subagents: [] },
  // CAPA D
  { id: 'AG-21', name: 'Asia Supplier Discovery', layer: 'D', purpose: 'Encuentra proveedores específicos en China, Hong Kong y otros mercados asiáticos.', inputs: ['Producto canónico y especificaciones'], processes: ['Búsqueda por producto específico', 'Comparación multi-país'], outputs: ['Proveedores candidatos'], sources: ['Directorios B2B autorizados (pendiente)'], subagents: [] },
  { id: 'AG-22', name: 'Supplier Verification & KYC', layer: 'D', purpose: 'Verifica identidad, historial y documentación disponible.', inputs: ['Proveedores candidatos'], processes: ['KYC', 'Historial', 'Documentos'], outputs: ['Estado de verificación'], sources: ['Registros mercantiles (pendiente)'], subagents: [] },
  { id: 'AG-23', name: 'Price & MOQ Analyst', layer: 'D', purpose: 'Compara precios, monedas, cantidades mínimas y condiciones.', inputs: ['Cotizaciones', 'Tipo de cambio'], processes: ['Normalización de moneda', 'Escalas MOQ', 'Incoterm'], outputs: ['Comparativo de precio/MOQ'], sources: ['Cotizaciones registradas'], subagents: [] },
  { id: 'AG-24', name: 'Product Quality & Specification', layer: 'D', purpose: 'Revisa especificaciones, materiales, muestras y certificaciones relevantes.', inputs: ['Fichas de proveedor'], processes: ['Especificación', 'Certificaciones (NOM cuando aplique)'], outputs: ['Dictamen de calidad'], sources: ['Documentos del proveedor'], subagents: [] },
  { id: 'AG-25', name: 'Landed Cost Calculator', layer: 'D', purpose: 'Estima costo puesto en México, incluidos flete, seguro, impuestos, despacho y última milla.', inputs: ['Precio', 'Incoterm', 'Flete', 'Aranceles'], processes: ['Desglose de costo puesto en México con supuestos'], outputs: ['Costo puesto en MX'], sources: ['Tarifas indicativas'], subagents: [] },
  // CAPA E
  { id: 'AG-26', name: 'Logistics Route Optimizer', layer: 'E', purpose: 'Compara rutas, transportistas, costos y tiempos.', inputs: ['Origen/destino', 'Volumen'], processes: ['Comparación de rutas'], outputs: ['Rutas y tarifas'], sources: ['Tarifas de transportistas (pendiente)'], subagents: [] },
  { id: 'AG-27', name: 'Delivery Promise Validator', layer: 'E', purpose: 'Valida plazos y bloquea promesas no sustentadas.', inputs: ['Rutas', 'Inventario', 'Despacho'], processes: ['Validación de evidencia de plazo'], outputs: ['Plazo validado o rango "por confirmar"'], sources: ['Datos logísticos'], subagents: [] },
  { id: 'AG-28', name: 'Store Integration Agent', layer: 'E', purpose: 'Integra Shopify, Magento/Adobe Commerce y WooCommerce mediante APIs autorizadas.', inputs: ['Autorización OAuth del comerciante'], processes: ['Lectura de catálogo, precios, inventario'], outputs: ['Perfil comercial'], sources: ['APIs de tienda (pendiente de autorización)'], subagents: [], requiresApproval: false, permissions: ['lectura con OAuth mínimo privilegio', 'escritura SOLO tras aprobación explícita'] },
  { id: 'AG-29', name: 'Catalog & Listing Agent', layer: 'E', purpose: 'Prepara fichas, atributos, variantes y borradores.', inputs: ['Tesis de producto'], processes: ['Borrador de ficha'], outputs: ['Borrador para aprobación'], sources: ['Datos de producto'], subagents: [], requiresApproval: true, permissions: ['crear borradores', 'publicar SOLO con aprobación'] },
  { id: 'AG-30', name: 'Commercial Offer & Checkout', layer: 'E', purpose: 'Prepara cotización, comisión, términos y checkout para aprobación.', inputs: ['Costo puesto', 'Plazo validado'], processes: ['Cotización', 'Términos'], outputs: ['Oferta pendiente de aprobación'], sources: ['Costos calculados'], subagents: [], requiresApproval: true, permissions: ['preparar oferta', 'NO cobrar sin aprobación'] },
  // CAPA F
  { id: 'AG-31', name: 'Evidence, Compliance & Audit Sentinel', layer: 'F', purpose: 'Verifica evidencias, permisos, cumplimiento y auditoría.', inputs: ['Tesis', 'Dictámenes', 'Ofertas'], processes: ['Verificación de evidencia', 'Cumplimiento', 'Auditoría'], outputs: ['Dictamen de cumplimiento'], sources: ['Registro de auditoría'], subagents: ['Injection Shield'], autonomy: 'autónoma acotada' },
  { id: 'AG-32', name: 'Learning, Evaluation & Model Governance', layer: 'F', purpose: 'Evalúa predicciones, drift y mejoras; no despliega cambios sin validación y aprobación.', inputs: ['Predicciones', 'Resultados reales'], processes: ['Medición de error', 'Drift', 'Backtesting'], outputs: ['Propuesta de mejora versionada'], sources: ['Registro de predicciones'], subagents: [], requiresApproval: true, permissions: ['entrenar en aislamiento', 'desplegar SOLO con aprobación'] },
];

export const AGENTS: Agent[] = SEEDS.map((s, index) => ({
  autonomy: 'supervisada',
  permissions: READ_ONLY,
  subagents: [],
  requiresApproval: false,
  ...s,
  index,
}));

export const AGENT_BY_ID: Record<string, Agent> = Object.fromEntries(AGENTS.map((a) => [a.id, a]));

const e = (from: number, to: number, type: EdgeType, label: string): Edge => {
  const f = `AG-${String(from).padStart(2, '0')}`;
  const t = `AG-${String(to).padStart(2, '0')}`;
  return { id: `${f}>${t}:${type}`, from: f, to: t, type, label };
};

export const EDGES: Edge[] = [
  // Orquestador → capas
  e(0, 1, 'control', 'Asigna ingesta'),
  e(0, 9, 'delegation', 'Delega descubrimiento de creadores'),
  e(0, 15, 'control', 'Asigna resolución de producto'),
  e(0, 17, 'delegation', 'Delega análisis estacional'),
  e(0, 21, 'delegation', 'Delega sourcing Asia'),
  e(0, 26, 'delegation', 'Delega logística'),
  e(0, 28, 'control', 'Lectura de tienda autorizada'),
  e(0, 31, 'control', 'Solicita auditoría'),
  e(0, 32, 'control', 'Solicita evaluación'),
  // Capa A
  ...[2, 3, 4, 5, 6, 7].map((t) => e(1, t, 'data', 'Señales normalizadas')),
  ...[2, 3, 4, 5].map((f) => e(f, 8, 'data', 'Textos para lexicón')),
  ...[2, 3, 4, 5].map((f) => e(f, 9, 'data', 'Creadores detectados')),
  ...[2, 3, 4, 5].map((f) => e(f, 11, 'data', 'Comentarios')),
  e(6, 15, 'data', 'Productos en marketplace'),
  e(7, 15, 'data', 'Consultas de producto'),
  e(7, 17, 'data', 'Estacionalidad de búsqueda'),
  e(6, 20, 'data', 'Competencia y reseñas'),
  // Capa B
  e(9, 10, 'data', 'Creadores candidatos'),
  e(11, 12, 'data', 'Comentarios relevantes'),
  e(11, 13, 'data', 'Comentarios relevantes'),
  e(8, 12, 'dependency', 'Lexicón MX'),
  e(8, 13, 'dependency', 'Lexicón MX'),
  e(2, 14, 'data', 'Velocidad TikTok'),
  e(3, 14, 'data', 'Velocidad Instagram'),
  // Capa C
  e(12, 16, 'data', 'Intención de compra'),
  e(13, 16, 'data', 'Sentimiento'),
  e(14, 16, 'data', 'Difusión'),
  e(10, 16, 'data', 'Peso por calidad de creador'),
  e(15, 16, 'dependency', 'Producto canónico'),
  e(28, 16, 'data', 'Perfil del comerciante'),
  e(13, 20, 'data', 'Objeciones'),
  e(16, 18, 'data', 'Trend Score'),
  e(17, 18, 'dependency', 'Factores de temporada'),
  e(16, 19, 'data', 'Score explicable'),
  e(18, 19, 'data', 'Pronóstico'),
  e(20, 19, 'data', 'Riesgos'),
  // Capa D
  e(15, 21, 'data', 'Especificación de producto'),
  e(21, 22, 'data', 'Proveedores candidatos'),
  e(21, 24, 'data', 'Fichas técnicas'),
  e(22, 23, 'dependency', 'Solo verificados'),
  e(23, 25, 'data', 'Precio/MOQ/Incoterm'),
  e(26, 25, 'data', 'Flete y seguro'),
  // Capa E
  e(26, 27, 'data', 'Rutas y tiempos'),
  e(25, 30, 'data', 'Costo puesto en MX'),
  e(27, 30, 'validation', 'Plazo validado'),
  e(19, 29, 'data', 'Tesis aprobable'),
  e(29, 28, 'delegation', 'Publicación tras aprobación'),
  // Capa F
  e(19, 31, 'validation', 'Verificar evidencias'),
  e(22, 31, 'validation', 'Verificar KYC'),
  e(24, 31, 'validation', 'Verificar certificaciones'),
  e(30, 31, 'validation', 'Verificar oferta'),
  e(18, 32, 'data', 'Predicciones versionadas'),
  e(31, 32, 'data', 'Resultados auditados'),
  e(32, 18, 'control', 'Modelo candidato (tras aprobación)'),
  // Resultados al orquestador
  e(19, 0, 'data', 'Tesis consolidadas'),
  e(30, 0, 'data', 'Ofertas listas'),
  e(31, 0, 'validation', 'Dictamen final'),
];

/** Tipos de arista que bloquean la ejecución (el destino espera al origen). */
export const SCHEDULING_EDGE_TYPES: EdgeType[] = ['data', 'dependency', 'validation'];

export function isSchedulingEdge(edge: Edge): boolean {
  return SCHEDULING_EDGE_TYPES.includes(edge.type) && edge.to !== 'AG-00';
}

export function incoming(agentId: string): Edge[] {
  return EDGES.filter((x) => x.to === agentId);
}

export function outgoing(agentId: string): Edge[] {
  return EDGES.filter((x) => x.from === agentId);
}

/** Dependencias de ejecución (predecesores que deben completar). */
export function schedulingDeps(agentId: string): string[] {
  return EDGES.filter((x) => x.to === agentId && isSchedulingEdge(x)).map((x) => x.from);
}

/** Orden topológico (Kahn). Lanza error si hay ciclo en el subgrafo de ejecución. */
export function topologicalOrder(): string[] {
  const indeg = new Map<string, number>(AGENTS.map((a) => [a.id, 0]));
  const sched = EDGES.filter(isSchedulingEdge);
  sched.forEach((x) => indeg.set(x.to, (indeg.get(x.to) ?? 0) + 1));
  const queue = AGENTS.filter((a) => indeg.get(a.id) === 0).map((a) => a.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    sched.filter((x) => x.from === id).forEach((x) => {
      const n = (indeg.get(x.to) ?? 0) - 1;
      indeg.set(x.to, n);
      if (n === 0) queue.push(x.to);
    });
  }
  if (order.length !== AGENTS.length) throw new Error('Ciclo detectado en el grafo de ejecución');
  return order;
}
