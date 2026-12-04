// Registro de integraciones que Grupo Pay Mex está desarrollando.
// Regla: ninguna integración se marca "CONECTADA Y VERIFICADA" sin una prueba real
// registrada con fecha y evidencia. No se usan logotipos como prueba de conexión.
// No se declaran alianzas, contratos ni avances que no existan.

export type IntegrationStatus =
  | 'CONECTADA Y VERIFICADA'
  | 'EN DESARROLLO'
  | 'EN PRUEBAS'
  | 'PLANEADA'
  | 'REQUIERE AUTORIZACIÓN'
  | 'BLOQUEADA'
  | 'ESTADO POR CONFIRMAR';

export type IntegrationCategory =
  | 'Redes e influencers'
  | 'Marketplaces y descubrimiento'
  | 'Proveedores y abastecimiento'
  | 'E-commerce'
  | 'Pagos y divisas'
  | 'Logística y aduanas'
  | 'IA, datos y orquestación';

export interface Integration {
  id: string;
  category: IntegrationCategory;
  name: string;
  purpose: string;
  dataIn: string;
  dataOut: string;
  agents: string[];
  permissions: string;
  status: IntegrationStatus;
  lastTest: { date: string; evidence: string } | null;
  limitations: string;
  costs: string;
  risks: string;
  nextMilestone: string | null; // solo si está registrado
  code: string | null; // dónde está el conector preparado, si existe
  envVars: string[]; // nombres (nunca valores) de variables de servidor requeridas
}

export const INTEGRATION_CATEGORIES: readonly IntegrationCategory[] = [
  'Redes e influencers',
  'Marketplaces y descubrimiento',
  'Proveedores y abastecimiento',
  'E-commerce',
  'Pagos y divisas',
  'Logística y aduanas',
  'IA, datos y orquestación',
];

const NO_COST = 'No registrado';

const planned = (x: Omit<Integration, 'status' | 'lastTest' | 'nextMilestone' | 'code' | 'envVars' | 'costs'> & Partial<Integration>): Integration => ({
  status: 'PLANEADA',
  lastTest: null,
  nextMilestone: null,
  code: null,
  envVars: [],
  costs: NO_COST,
  ...x,
});

export const INTEGRATIONS: readonly Integration[] = [
  planned({ id: 'tiktok', category: 'Redes e influencers', name: 'TikTok (APIs oficiales)', purpose: 'Detectar productos en videos y comentarios públicos', dataIn: 'Videos públicos, métricas disponibles, comentarios', dataOut: 'Ninguno (solo lectura)', agents: ['AG-01', 'AG-02', 'AG-11', 'AG-12'], permissions: 'Aplicación aprobada por TikTok; alcance según el producto de API autorizado', limitations: 'El acceso y la elegibilidad comercial dependen de la aprobación y términos de TikTok', risks: 'Cambios de términos o de cuota; datos incompletos' }),
  planned({ id: 'instagram', category: 'Redes e influencers', name: 'Instagram Graph API', purpose: 'Métricas de cuentas profesionales y contenido público permitido', dataIn: 'Publicaciones y métricas de cuentas profesionales', dataOut: 'Ninguno', agents: ['AG-01', 'AG-03', 'AG-09', 'AG-10'], permissions: 'App de Meta con revisión de permisos', limitations: 'Datos de terceros limitados a lo que la API expone', risks: 'Revisión de app; límites de tasa' }),
  planned({ id: 'facebook', category: 'Redes e influencers', name: 'Facebook (Graph API)', purpose: 'Páginas y comunidades públicas permitidas', dataIn: 'Contenido de páginas autorizadas', dataOut: 'Ninguno', agents: ['AG-01', 'AG-04'], permissions: 'App de Meta con revisión de permisos', limitations: 'Grupos privados y perfiles personales no son accesibles', risks: 'Cobertura parcial de conversaciones' }),
  {
    id: 'youtube', category: 'Redes e influencers', name: 'YouTube Data API v3', purpose: 'Buscar videos por producto y analizar intención en comentarios', dataIn: 'Videos públicos (título, canal, fecha) y hilos de comentarios', dataOut: 'Ninguno', agents: ['AG-01', 'AG-05', 'AG-11', 'AG-12'],
    permissions: 'Clave de API de Google Cloud con YouTube Data API habilitada', status: 'EN DESARROLLO',
    lastTest: { date: '2026-12-04', evidence: 'Prueba unitaria del conector con respuesta simulada (api/connectors.test.ts). NO es una prueba contra la API real.' },
    limitations: 'Cuota diaria por proyecto; una búsqueda consume más cuota que una lectura', costs: 'Cuota gratuita de Google; costos adicionales no registrados', risks: 'Agotamiento de cuota', nextMilestone: null,
    code: 'api/youtube.ts', envVars: ['YOUTUBE_API_KEY'],
  },
  planned({ id: 'listening', category: 'Redes e influencers', name: 'Plataforma autorizada de social listening / influencer analytics', purpose: 'Cobertura multi-red con licencia de datos', dataIn: 'Menciones, creadores y métricas licenciadas', dataOut: 'Ninguno', agents: ['AG-01', 'AG-09', 'AG-14'], permissions: 'Contrato con proveedor', limitations: 'Proveedor no seleccionado', risks: 'Costo de licencia' }),

  planned({ id: 'mercadolibre', category: 'Marketplaces y descubrimiento', name: 'Mercado Libre API', purpose: 'Demanda, precios y competencia en México', dataIn: 'Búsquedas, publicaciones y precios públicos', dataOut: 'Ninguno', agents: ['AG-06', 'AG-20'], permissions: 'Aplicación registrada', limitations: 'Límites de tasa; datos de ventas parciales', risks: 'Cambios de API' }),
  planned({ id: 'amazon', category: 'Marketplaces y descubrimiento', name: 'Amazon Selling Partner API', purpose: 'Señales de demanda y precios', dataIn: 'Catálogo y precios', dataOut: 'Ninguno', agents: ['AG-06'], permissions: 'Cuenta de vendedor y app autorizada', limitations: 'Requiere cuenta de vendedor', risks: 'Elegibilidad' }),
  planned({ id: 'trends', category: 'Marketplaces y descubrimiento', name: 'Tendencias de búsqueda', purpose: 'Crecimiento de búsquedas por producto', dataIn: 'Índices de interés de búsqueda', dataOut: 'Ninguno', agents: ['AG-07'], permissions: 'Por confirmar', status: 'ESTADO POR CONFIRMAR', limitations: 'Disponibilidad de una API oficial con uso comercial por confirmar', risks: 'Datos relativos, no volúmenes absolutos' }),

  planned({ id: 'b2b', category: 'Proveedores y abastecimiento', name: 'Directorios B2B internacionales', purpose: 'Descubrir proveedores en China, Hong Kong, Vietnam, India, Bangladesh y otros', dataIn: 'Fichas de proveedor, precios publicados, MOQ', dataOut: 'Solicitudes de cotización (tras aprobación)', agents: ['AG-21', 'AG-23'], permissions: 'Programas de socios / API de cada directorio', limitations: 'Precio publicado ≠ cotización confirmada', risks: 'Proveedores no verificados' }),
  planned({ id: 'kyc', category: 'Proveedores y abastecimiento', name: 'Verificación e inspección de proveedores', purpose: 'Licencia, auditoría de fábrica, inspección de muestras', dataIn: 'Reportes de verificación', dataOut: 'Datos del proveedor a verificar', agents: ['AG-22', 'AG-24'], permissions: 'Contrato con empresa de inspección', limitations: 'Sin proveedor contratado', risks: 'Costo por auditoría' }),
  planned({ id: 'rfq', category: 'Proveedores y abastecimiento', name: 'Envío de solicitudes de cotización', purpose: 'Enviar RFQ aprobadas a proveedores', dataIn: 'Respuestas de cotización', dataOut: 'RFQ aprobada por una persona', agents: ['AG-21', 'AG-23'], permissions: 'Canal de correo o API por definir', limitations: 'Hoy las RFQ se crean y aprueban en la app pero NO se envían', risks: 'Compromisos comerciales: requiere aprobación humana' }),

  {
    id: 'shopify', category: 'E-commerce', name: 'Shopify Admin API (OAuth)', purpose: 'Leer catálogo, inventario y pedidos; publicar borradores aprobados', dataIn: 'Productos, inventario, pedidos', dataOut: 'Borradores de producto (solo tras aprobación)', agents: ['AG-28', 'AG-29', 'AG-30'],
    permissions: 'read_products, read_inventory, read_orders (escritura separada y aprobada)', status: 'EN DESARROLLO',
    lastTest: { date: '2026-12-04', evidence: 'Pruebas unitarias de validación de dominio, firma HMAC y URL de autorización (api/connectors.test.ts). Sin prueba en tienda real ni de desarrollo.' },
    limitations: 'Falta almacén cifrado de tokens por cliente: el token no se persiste', costs: NO_COST, risks: 'Gestión segura de tokens; revisión de app', nextMilestone: null,
    code: 'api/shopify-install.ts, api/shopify-callback.ts', envVars: ['SHOPIFY_API_KEY', 'SHOPIFY_API_SECRET', 'PUBLIC_APP_URL'],
  },
  {
    id: 'woocommerce', category: 'E-commerce', name: 'WordPress / WooCommerce REST API', purpose: 'Leer catálogo y pedidos', dataIn: 'Productos, pedidos', dataOut: 'Borradores aprobados', agents: ['AG-28', 'AG-29'],
    permissions: 'Claves de API de solo lectura generadas por el comerciante', status: 'EN DESARROLLO',
    lastTest: { date: '2026-12-04', evidence: 'Prueba unitaria de conexión con respuesta simulada. Sin prueba contra una tienda real.' },
    limitations: 'Un comerciante por despliegue hasta que exista almacén cifrado por cliente', costs: NO_COST, risks: 'Claves con permisos excesivos si el comerciante no elige solo lectura', nextMilestone: null,
    code: 'api/connector-test.ts', envVars: ['WOO_STORE_URL', 'WOO_CONSUMER_KEY', 'WOO_CONSUMER_SECRET'],
  },
  {
    id: 'magento', category: 'E-commerce', name: 'Magento / Adobe Commerce REST API', purpose: 'Leer catálogo y pedidos', dataIn: 'Productos, pedidos', dataOut: 'Borradores aprobados', agents: ['AG-28', 'AG-29'],
    permissions: 'Token de integración con recursos de solo lectura', status: 'EN DESARROLLO',
    lastTest: { date: '2026-12-04', evidence: 'Prueba unitaria de conexión con respuesta simulada. Sin prueba contra una tienda real.' },
    limitations: 'Un comerciante por despliegue hasta que exista almacén cifrado por cliente', costs: NO_COST, risks: 'Versiones de Magento heterogéneas', nextMilestone: null,
    code: 'api/connector-test.ts', envVars: ['MAGENTO_BASE_URL', 'MAGENTO_TOKEN'],
  },

  {
    id: 'banxico', category: 'Pagos y divisas', name: 'Banxico SIE API — tipo de cambio FIX', purpose: 'Tipo de cambio oficial USD/MXN para costo puesto', dataIn: 'Serie SF43718 (FIX), fecha y valor', dataOut: 'Ninguno', agents: ['AG-25', 'AG-31'],
    permissions: 'Token gratuito de consulta del SIE', status: 'EN DESARROLLO',
    lastTest: { date: '2026-12-04', evidence: 'Prueba unitaria del parser con respuesta simulada. Sin token configurado: sin prueba real.' },
    limitations: 'FIX se publica en días hábiles; fines de semana usa el último dato', costs: 'Consulta gratuita con token', risks: 'Disponibilidad del servicio', nextMilestone: null,
    code: 'api/fx.ts', envVars: ['BANXICO_TOKEN'],
  },
  planned({ id: 'psp', category: 'Pagos y divisas', name: 'Proveedor de pagos regulado (tarjeta, SPEI)', purpose: 'Cobro a clientes y comerciantes', dataIn: 'Estados de pago', dataOut: 'Órdenes de cobro aprobadas', agents: ['AG-30', 'AG-31'], permissions: 'Contrato con proveedor autorizado', limitations: 'Pay Mex no custodia ni transmite fondos', risks: 'Cumplimiento regulatorio' }),
  planned({ id: 'crossborder', category: 'Pagos y divisas', name: 'Pagos internacionales a proveedores', purpose: 'Pago en USD a proveedores asiáticos', dataIn: 'Confirmación de pago', dataOut: 'Instrucción de pago aprobada por una persona', agents: ['AG-30', 'AG-31'], permissions: 'Contrato con proveedor transfronterizo regulado', limitations: 'Sin proveedor seleccionado', risks: 'Fraude de proveedor; tipo de cambio' }),
  planned({ id: 'crypto', category: 'Pagos y divisas', name: 'Stablecoins / Bitcoin (opcional, desacoplado)', purpose: 'Riel alternativo opcional', dataIn: 'Confirmaciones del proveedor', dataOut: 'Instrucción aprobada', agents: ['AG-30', 'AG-31'], permissions: 'Solo vía proveedor legalmente habilitado', status: 'REQUIERE AUTORIZACIÓN', limitations: 'Pay Mex no emite ni custodia activos virtuales', risks: 'Regulatorio y volatilidad' }),

  planned({ id: 'freight', category: 'Logística y aduanas', name: 'Cotizadores de flete y transportistas', purpose: 'Tarifas marítimas/aéreas y tiempos de tránsito', dataIn: 'Tarifas y rutas', dataOut: 'Solicitud de cotización de flete', agents: ['AG-26', 'AG-27'], permissions: 'Contrato o API del transportista/forwarder', limitations: 'Hoy los fletes son supuestos', risks: 'Tarifas volátiles' }),
  planned({ id: 'tracking', category: 'Logística y aduanas', name: 'Rastreo de envíos', purpose: 'Eventos de tracking por etapa', dataIn: 'Eventos de rastreo', dataOut: 'Ninguno', agents: ['AG-26', 'AG-27'], permissions: 'API del transportista', limitations: 'Hoy las etapas se registran manualmente con evidencia', risks: 'Eventos tardíos' }),
  planned({ id: 'broker', category: 'Logística y aduanas', name: 'Agente aduanal', purpose: 'Clasificación arancelaria, pedimento y despacho', dataIn: 'Pedimento, contribuciones definitivas', dataOut: 'Expediente documental', agents: ['AG-25', 'AG-31'], permissions: 'Contrato con agente aduanal con patente', limitations: 'Los impuestos mostrados son estimaciones hasta la clasificación', risks: 'Clasificación incorrecta' }),
  planned({ id: 'lastmile', category: 'Logística y aduanas', name: 'Última milla en México', purpose: 'Entrega a domicilio y prueba de entrega', dataIn: 'Confirmación de entrega', dataOut: 'Guías', agents: ['AG-26', 'AG-27'], permissions: 'Contrato con paquetería', limitations: 'Sin contrato registrado', risks: 'Cobertura en zonas remotas' }),

  {
    id: 'engine', category: 'IA, datos y orquestación', name: 'Orquestador AG-00 y 33 agentes (motor en el navegador)', purpose: 'Descomponer objetivos, asignar agentes, dependencias, reintentos, aprobaciones', dataIn: 'Objetivo del usuario', dataOut: 'Eventos de ejecución', agents: ['AG-00'],
    permissions: 'Ninguno externo', status: 'EN PRUEBAS',
    lastTest: { date: '2026-12-04', evidence: 'Suite de pruebas unitarias del motor y dominio (npm test) en verde.' },
    limitations: 'Modo demo: el motor corre en el navegador con datos simulados; RealTransport pendiente', costs: NO_COST, risks: 'Sin backend persistente', nextMilestone: null, code: 'src/engine/*', envVars: [],
  },
  {
    id: 'hosting', category: 'IA, datos y orquestación', name: 'Hosting y funciones serverless (Vercel)', purpose: 'Servir la app y ejecutar conectores sin exponer secretos', dataIn: 'Solicitudes HTTP', dataOut: 'Respuestas de API', agents: ['AG-00'],
    permissions: 'Variables de entorno de servidor', status: 'EN PRUEBAS',
    lastTest: { date: '2026-12-04', evidence: 'Despliegue de producción con respuesta HTTP 200 en /. Funciones /api verificadas tras despliegue (ver docs/02-evidencias.md).' },
    limitations: 'Límite de tasa en memoria por instancia (no global)', costs: 'Según plan de la cuenta de Vercel', risks: 'Arranque en frío', nextMilestone: null, code: 'api/*', envVars: [],
  },
  planned({ id: 'db', category: 'IA, datos y orquestación', name: 'Base de datos por cliente y almacén cifrado de credenciales', purpose: 'Persistencia, aislamiento por cliente y tokens de tiendas', dataIn: 'Estado, predicciones, resultados', dataOut: 'Ídem', agents: ['AG-00', 'AG-31', 'AG-32'], permissions: 'Por definir', limitations: 'Hoy el estado vive en localStorage aislado por cliente (?cliente=)', risks: 'Sin persistencia de servidor' }),
  planned({ id: 'llm', category: 'IA, datos y orquestación', name: 'Modelos de lenguaje / NLP a escala', purpose: 'Clasificar comentarios y resolver productos a escala', dataIn: 'Texto público', dataOut: 'Texto a clasificar', agents: ['AG-08', 'AG-11', 'AG-12', 'AG-15'], permissions: 'API de proveedor de modelos', limitations: 'Hoy: reglas léxicas explicables', risks: 'Inyección de instrucciones en contenido externo; costo' }),
  planned({ id: 'observability', category: 'IA, datos y orquestación', name: 'Auditoría y observabilidad centralizadas', purpose: 'Logs, trazas y auditoría inmutable', dataIn: 'Eventos', dataOut: 'Ninguno', agents: ['AG-31', 'AG-32'], permissions: 'Por definir', limitations: 'Hoy la auditoría vive en la sesión del navegador', risks: 'Pérdida de trazas' }),
];

export const STATUS_TONE: Record<IntegrationStatus, 'ok' | 'warn' | 'err' | 'info' | 'muted' | 'violet'> = {
  'CONECTADA Y VERIFICADA': 'ok',
  'EN DESARROLLO': 'info',
  'EN PRUEBAS': 'violet',
  PLANEADA: 'muted',
  'REQUIERE AUTORIZACIÓN': 'warn',
  BLOQUEADA: 'err',
  'ESTADO POR CONFIRMAR': 'warn',
};
