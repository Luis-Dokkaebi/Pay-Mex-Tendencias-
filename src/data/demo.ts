// DATOS DEMO — SIMULADOS. Creadores, productos y proveedores son FICTICIOS.
// Ningún dato procede de una fuente real; no atribuye recomendaciones a personas reales.
import type { TrendSignals } from '../domain/trend';
import type { CreatorSignals } from '../domain/influencers';
import type { DeliveryEvidence, DeliveryLeg } from '../domain/delivery';
import type { DataTag, Incoterm } from '../domain/landedCost';
import { verificationStatus, type SupplierEvidence, type Verification } from '../domain/suppliers';

export const DEMO_LABEL = 'DEMO — DATOS SIMULADOS';
export const DEMO_AS_OF = '2026-12-03';

export interface SourcedSignal {
  text: string;
  date: string;
  source: string;
  kind: 'observación' | 'estimación' | 'inferencia';
}

export interface Supplier {
  id: string;
  name: string;
  country: string;
  city: string;
  foundVia: string;
  /** Derivada SIEMPRE de la evidencia: no se puede declarar "verificado" sin ella. */
  verification: Verification;
  evidence: SupplierEvidence[];
  spec: string;
  unitPriceUsd: number;
  quoteDate: string;
  validUntil: string;
  moq: number;
  tiers: { qty: number; priceUsd: number }[];
  incoterm: Incoterm;
  samples: string;
  productionDays: [number, number];
  certifications: string[];
  paymentTerms: string;
  risks: string[];
  tag: DataTag;
}

export interface Product {
  id: string;
  name: string;
  variant: string;
  category: string;
  emoji: string;
  hue: number;
  market: string;
  signals: TrendSignals;
  dailyChangePct: number;
  weeklyChangePct: number;
  seasonalFactor: number;
  refPriceMxn: [number, number];
  competitors: string[];
  reasons: string[];
  thesisFor: SourcedSignal[];
  thesisAgainst: string[];
  validation: { indicator: string; period: string; threshold: string; actual: string }[];
  invalidation: string[];
  suppliers: Supplier[];
  orderQty: number;
  deliveryEvidence: DeliveryEvidence;
  deliveryLegs: DeliveryLeg[];
}

const SRC = 'Fuente demo (sin conector real)';

const legs = (prod: [number, number], sea: boolean): DeliveryLeg[] => [
  { name: 'Aprobación y pago', minDays: 1, maxDays: 2 },
  { name: 'Preparación/producción', minDays: prod[0], maxDays: prod[1] },
  { name: sea ? 'Transporte marítimo' : 'Transporte aéreo', minDays: sea ? 18 : 4, maxDays: sea ? 28 : 7 },
  { name: 'Aduana', minDays: 1, maxDays: 4 },
  { name: 'Última milla', minDays: 1, maxDays: 3 },
];

type SupplierSeed = Partial<Omit<Supplier, 'verification'>> & Pick<Supplier, 'name' | 'country' | 'city' | 'unitPriceUsd' | 'moq' | 'incoterm'>;

const ev = (type: SupplierEvidence['type'], status: SupplierEvidence['status'], date: string | null = '2026-11-20'): SupplierEvidence => ({
  type,
  status,
  date,
  source: 'Registro de evidencia DEMO (documento ficticio)',
});

const supplier = (id: string, p: SupplierSeed): Supplier => ({
  id,
  foundVia: 'Directorio B2B (demo)',
  evidence: [],
  spec: 'Según ficha del proveedor',
  quoteDate: '2026-11-29',
  validUntil: '2026-12-29',
  tiers: [
    { qty: p.moq, priceUsd: p.unitPriceUsd },
    { qty: p.moq * 5, priceUsd: Math.round(p.unitPriceUsd * 0.9 * 100) / 100 },
  ],
  samples: 'Muestra disponible (7–10 días)',
  productionDays: [7, 15],
  certifications: [],
  paymentTerms: '30% anticipo / 70% contra BL',
  risks: [],
  tag: 'indicativo',
  ...p,
  verification: verificationStatus(p.evidence ?? []),
});

const BASE_PRODUCTS: Product[] = [
  {
    id: 'p1', name: 'Mini licuadora portátil USB-C', variant: '400 ml, 6 cuchillas', category: 'Cocina', emoji: '🥤', hue: 190,
    market: 'México — CDMX, GDL, MTY (señal demo)',
    signals: { mentionGrowthPct: 118, purchaseIntentShare: 0.31, creatorDiversity: 27, searchGrowthPct: 64, marketplaceMomentum: 0.7, persistenceWeeks: 4, saturation: 0.45, marginPct: 38 },
    dailyChangePct: 3.2, weeklyChangePct: 21, seasonalFactor: 1.1, refPriceMxn: [349, 499],
    competitors: ['Licuadoras personales de marca establecida', 'Vasos mezcladores manuales'],
    reasons: ['Uso en gimnasio/oficina', 'Comentarios preguntan "dónde lo compro"', 'Precio accesible < $500 MXN'],
    thesisFor: [
      { text: 'Menciones +118% semana contra semana', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: '31% de comentarios con intención alta ("lo quiero", "link")', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: 'Búsquedas relacionadas +64% en 30 días', date: '2026-12-01', source: SRC, kind: 'observación' },
    ],
    thesisAgainst: ['Saturación media: varios vendedores en marketplaces', 'Objeción frecuente: duración de batería', 'Alternativas de marca con garantía local', 'Calidad variable entre proveedores', 'Riesgo de moda pasajera post-temporada de propósitos'],
    validation: [
      { indicator: 'Conversión de ficha', period: '14 días', threshold: '≥ 2.5%', actual: 'Sin datos de venta (demo)' },
      { indicator: 'Intención de compra sostenida', period: '2 semanas', threshold: '≥ 25%', actual: '31% (demo)' },
    ],
    invalidation: ['Intención < 15% por 2 semanas', 'Precio final > $599 MXN', 'Proveedor no verificado', 'Margen < 20%'],
    suppliers: [
      supplier('s1a', { name: 'Proveedor Demo Shenzhen A', country: 'China', city: 'Shenzhen', unitPriceUsd: 4.8, moq: 500, incoterm: 'FOB', evidence: [ev('licencia comercial', 'verificado'), ev('certificado de producto', 'declarado')], certifications: ['CE (declarado)'], risks: ['Batería: requiere documentación UN38.3 para envío'] }),
      supplier('s1b', { name: 'Proveedor Demo Ningbo B', country: 'China', city: 'Ningbo', unitPriceUsd: 4.2, moq: 1000, incoterm: 'EXW', risks: ['MOQ alto', 'Sin historial verificable'] }),
      supplier('s1d', { name: 'Proveedor Demo Rajkot K', country: 'India', city: 'Rajkot', unitPriceUsd: 5.1, moq: 400, incoterm: 'FOB', productionDays: [12, 20], evidence: [ev('referencias comerciales', 'declarado')], risks: ['Tiempo de producción mayor'] }),
      supplier('s1c', { name: 'Proveedor Demo HK Trading C', country: 'Hong Kong', city: 'Kowloon', unitPriceUsd: 5.9, moq: 200, incoterm: 'CIF', evidence: [ev('licencia comercial', 'verificado'), ev('auditoría de fábrica', 'verificado', '2026-10-30'), ev('certificado de producto', 'verificado')], certifications: ['CE', 'RoHS'], risks: ['Intermediario comercial (no fábrica)'] }),
    ],
    orderQty: 500,
    deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: true, logisticsDataCurrent: true, customsPlanned: true, lastMileConfirmed: true },
    deliveryLegs: legs([3, 6], false),
  },
  {
    id: 'p2', name: 'Lámpara de luna 3D recargable', variant: '15 cm, 16 colores', category: 'Hogar / Regalos', emoji: '🌕', hue: 265,
    market: 'México — nacional (señal demo)',
    signals: { mentionGrowthPct: 74, purchaseIntentShare: 0.22, creatorDiversity: 19, searchGrowthPct: 88, marketplaceMomentum: 0.6, persistenceWeeks: 3, saturation: 0.6, marginPct: 44 },
    dailyChangePct: 1.4, weeklyChangePct: 12, seasonalFactor: 1.3, refPriceMxn: [279, 449],
    competitors: ['Lámparas LED genéricas', 'Proyectores de estrellas'],
    reasons: ['Temporada de regalos diciembre', 'Alto margen relativo'],
    thesisFor: [
      { text: 'Búsquedas +88% en temporada navideña', date: '2026-12-01', source: SRC, kind: 'observación' },
      { text: '19 creadores distintos la muestran como regalo', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: 'Demanda podría caer en enero (factor estacional)', date: '2026-12-02', source: 'Modelo AG-17 (demo)', kind: 'inferencia' },
    ],
    thesisAgainst: ['Saturación alta', 'Quejas por fragilidad en envío', 'Producto de regalo estacional'],
    validation: [{ indicator: 'Ventas antes del 20/12', period: '16 días', threshold: '≥ 150 u', actual: 'Sin datos (demo)' }],
    invalidation: ['Entrega no garantizada antes del 24/12', 'Daños en tránsito > 3%'],
    suppliers: [
      supplier('s2a', { name: 'Proveedor Demo Yiwu D', country: 'China', city: 'Yiwu', unitPriceUsd: 3.1, moq: 300, incoterm: 'FOB' }),
      supplier('s2b', { name: 'Proveedor Demo Hanoi E', country: 'Vietnam', city: 'Hanói', unitPriceUsd: 3.6, moq: 300, incoterm: 'FOB', risks: ['Tiempo de producción mayor'] , productionDays: [14, 21] }),
    ],
    orderQty: 300,
    deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: false, routeConfirmed: true, logisticsDataCurrent: false, customsPlanned: true, lastMileConfirmed: true },
    deliveryLegs: legs([7, 15], true),
  },
  {
    id: 'p3', name: 'Organizador giratorio de cocina', variant: '2 niveles, 360°', category: 'Hogar', emoji: '🧂', hue: 150,
    market: 'México — CDMX, Puebla (señal demo)',
    signals: { mentionGrowthPct: 52, purchaseIntentShare: 0.27, creatorDiversity: 14, searchGrowthPct: 30, marketplaceMomentum: 0.5, persistenceWeeks: 6, saturation: 0.3, marginPct: 41 },
    dailyChangePct: 0.8, weeklyChangePct: 7, seasonalFactor: 1, refPriceMxn: [229, 389],
    competitors: ['Organizadores fijos de plástico'],
    reasons: ['Señal persistente 6 semanas', 'Baja saturación'],
    thesisFor: [
      { text: 'Persistencia de 6 semanas consecutivas', date: '2026-12-03', source: SRC, kind: 'observación' },
      { text: '27% de comentarios con intención alta', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: 'Margen estimado 41% con supuestos visibles', date: '2026-12-03', source: 'AG-25 (demo)', kind: 'estimación' },
    ],
    thesisAgainst: ['Volumen voluminoso: flete por m³', 'Competencia en tiendas departamentales'],
    validation: [{ indicator: 'Conversión', period: '30 días', threshold: '≥ 2%', actual: 'Sin datos (demo)' }],
    invalidation: ['Costo de flete volumétrico eleva costo > 40%'],
    suppliers: [supplier('s3a', { name: 'Proveedor Demo Guangzhou F', country: 'China', city: 'Cantón', unitPriceUsd: 2.4, moq: 600, incoterm: 'FOB', evidence: [ev('licencia comercial', 'verificado'), ev('muestra evaluada', 'pendiente', null)] })],
    orderQty: 600,
    deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: false, logisticsDataCurrent: true, customsPlanned: false, lastMileConfirmed: true },
    deliveryLegs: legs([7, 12], true),
  },
  {
    id: 'p4', name: 'Botella térmica 1 L con popote', variant: 'Acero inox. 304', category: 'Deporte', emoji: '🧊', hue: 210,
    market: 'México — MTY, GDL (señal demo)',
    signals: { mentionGrowthPct: 40, purchaseIntentShare: 0.18, creatorDiversity: 22, searchGrowthPct: 25, marketplaceMomentum: 0.4, persistenceWeeks: 5, saturation: 0.75, marginPct: 33 },
    dailyChangePct: -0.6, weeklyChangePct: 3, seasonalFactor: 0.9, refPriceMxn: [299, 599],
    competitors: ['Marcas reconocidas de termos'],
    reasons: ['Volumen alto pero saturado'],
    thesisFor: [
      { text: '22 creadores la mencionan', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: 'Búsquedas +25%', date: '2026-12-01', source: SRC, kind: 'observación' },
      { text: 'Diferenciación posible por color/personalización', date: '2026-12-03', source: 'AG-19 (demo)', kind: 'inferencia' },
    ],
    thesisAgainst: ['Saturación alta (0.75)', 'Objeción: "se parece a la de marca pero no es igual"', 'Riesgo de propiedad intelectual de diseños de marca'],
    validation: [{ indicator: 'Margen tras ads', period: '30 días', threshold: '≥ 18%', actual: 'Sin datos (demo)' }],
    invalidation: ['Diseño similar a marca registrada', 'Margen < 15%'],
    suppliers: [supplier('s4a', { name: 'Proveedor Demo Zhejiang G', country: 'China', city: 'Yongkang', unitPriceUsd: 3.9, moq: 500, incoterm: 'FOB', certifications: ['LFGB (declarado)'] })],
    orderQty: 500,
    deliveryEvidence: { inventoryOrCapacity: false, preparationConfirmed: false, routeConfirmed: false, logisticsDataCurrent: false, customsPlanned: false, lastMileConfirmed: false },
    deliveryLegs: legs([10, 18], true),
  },
  {
    id: 'p5', name: 'Cepillo alisador eléctrico', variant: 'Cerámica, 3 temperaturas', category: 'Belleza', emoji: '💇', hue: 320,
    market: 'México — nacional (señal demo)',
    signals: { mentionGrowthPct: 96, purchaseIntentShare: 0.29, creatorDiversity: 33, searchGrowthPct: 51, marketplaceMomentum: 0.65, persistenceWeeks: 3, saturation: 0.55, marginPct: 36 },
    dailyChangePct: 2.1, weeklyChangePct: 15, seasonalFactor: 1.15, refPriceMxn: [399, 699],
    competitors: ['Planchas para cabello', 'Marcas de belleza'],
    reasons: ['Alta diversidad de creadoras de belleza', 'Comentarios preguntan por voltaje 127 V'],
    thesisFor: [
      { text: 'Menciones +96%', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: '33 creadores distintos', date: '2026-12-02', source: SRC, kind: 'observación' },
      { text: '29% intención alta', date: '2026-12-02', source: SRC, kind: 'observación' },
    ],
    thesisAgainst: ['Requiere certificación eléctrica NOM aplicable', 'Devoluciones por calidad', 'Riesgo de quemaduras: responsabilidad'],
    validation: [{ indicator: 'Tasa de devolución', period: '30 días', threshold: '≤ 5%', actual: 'Sin datos (demo)' }],
    invalidation: ['Sin certificación NOM aplicable', 'Devoluciones > 8%'],
    suppliers: [
      supplier('s5a', { name: 'Proveedor Demo Dongguan H', country: 'China', city: 'Dongguan', unitPriceUsd: 6.5, moq: 300, incoterm: 'FOB', evidence: [ev('licencia comercial', 'verificado'), ev('muestra evaluada', 'verificado', '2026-11-12'), ev('certificado de producto', 'verificado')], certifications: ['CE', 'FCC'], risks: ['NOM mexicana no acreditada aún'] }),
      supplier('s5b', { name: 'Proveedor Demo Shenzhen I', country: 'China', city: 'Shenzhen', unitPriceUsd: 5.7, moq: 500, incoterm: 'DDP', risks: ['DDP: confirmar que impuestos estén realmente incluidos'] }),
    ],
    orderQty: 300,
    deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: true, logisticsDataCurrent: true, customsPlanned: false, lastMileConfirmed: true },
    deliveryLegs: legs([5, 9], false),
  },
  {
    id: 'p6', name: 'Mini proyector portátil HD', variant: 'Wi-Fi, 120"', category: 'Electrónica', emoji: '📽️', hue: 35,
    market: 'México — CDMX (señal demo)',
    signals: { mentionGrowthPct: 61, purchaseIntentShare: 0.2, creatorDiversity: 12, searchGrowthPct: 70, marketplaceMomentum: 0.55, persistenceWeeks: 2, saturation: 0.5, marginPct: 29 },
    dailyChangePct: 1.1, weeklyChangePct: 9, seasonalFactor: 1.2, refPriceMxn: [999, 1599],
    competitors: ['Proyectores de marca', 'Smart TV de entrada'],
    reasons: ['Temporada de regalos', 'Búsquedas +70%'],
    thesisFor: [
      { text: 'Búsquedas +70%', date: '2026-12-01', source: SRC, kind: 'observación' },
      { text: 'Persistencia solo 2 semanas', date: '2026-12-03', source: SRC, kind: 'observación' },
      { text: 'Margen 29% sensible a tipo de cambio', date: '2026-12-03', source: 'AG-25 (demo)', kind: 'estimación' },
    ],
    thesisAgainst: ['Especificaciones infladas comunes ("4K" falso)', 'Garantía y soporte', 'Saturación media'],
    validation: [{ indicator: 'Reseñas ≥ 4.2', period: '30 días', threshold: '≥ 4.2/5', actual: 'Sin datos (demo)' }],
    invalidation: ['Especificaciones no verificables', 'Margen < 20%'],
    suppliers: [supplier('s6a', { name: 'Proveedor Demo Shenzhen J', country: 'China', city: 'Shenzhen', unitPriceUsd: 28, moq: 100, incoterm: 'FOB', risks: ['Verificar lúmenes reales con muestra'] })],
    orderQty: 100,
    deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: true, logisticsDataCurrent: false, customsPlanned: true, lastMileConfirmed: true },
    deliveryLegs: legs([5, 10], false),
  },
];

const TOTE: Product = {
  id: 'p7', name: 'Bolsa tote de algodón estampada', variant: '38×42 cm, 280 g/m²', category: 'Moda / Accesorios', emoji: '👜', hue: 30,
  market: 'México — CDMX, GDL (señal demo)',
  signals: { mentionGrowthPct: 58, purchaseIntentShare: 0.24, creatorDiversity: 16, searchGrowthPct: 34, marketplaceMomentum: 0.45, persistenceWeeks: 5, saturation: 0.35, marginPct: 52 },
  dailyChangePct: 1.2, weeklyChangePct: 8, seasonalFactor: 1, refPriceMxn: [149, 249],
  competitors: ['Bolsas reutilizables de supermercado', 'Marcas de moda local'],
  reasons: ['Personalización con estampado', 'Uso diario y regalo corporativo'],
  thesisFor: [
    { text: 'Menciones +58% en 2 semanas', date: '2026-12-02', source: SRC, kind: 'observación' },
    { text: '24% de comentarios con intención alta', date: '2026-12-02', source: SRC, kind: 'observación' },
    { text: 'Margen estimado 52% con proveedor CIF', date: '2026-12-03', source: 'AG-25 (demo)', kind: 'estimación' },
  ],
  thesisAgainst: ['Producto fácil de copiar localmente', 'Requiere etiquetado textil (NOM-004)', 'Valor percibido bajo sin diseño propio'],
  validation: [{ indicator: 'Conversión', period: '30 días', threshold: '≥ 2%', actual: 'Sin datos (demo)' }],
  invalidation: ['Sin cumplimiento de etiquetado textil', 'Margen < 25%'],
  suppliers: [
    supplier('s7a', { name: 'Proveedor Demo Dhaka L', country: 'Bangladesh', city: 'Daca', unitPriceUsd: 1.15, moq: 1000, incoterm: 'FOB', productionDays: [15, 25], evidence: [ev('licencia comercial', 'verificado'), ev('auditoría de fábrica', 'verificado', '2026-09-18')], certifications: ['Auditoría social (demo)'], risks: ['Producción más larga'] }),
    supplier('s7b', { name: 'Proveedor Demo Tiruppur M', country: 'India', city: 'Tiruppur', unitPriceUsd: 1.62, moq: 500, incoterm: 'CIF', productionDays: [12, 18], evidence: [ev('licencia comercial', 'verificado')], certifications: ['GOTS (declarado)'] }),
    supplier('s7c', { name: 'Proveedor Demo Ho Chi Minh N', country: 'Vietnam', city: 'Ho Chi Minh', unitPriceUsd: 1.4, moq: 800, incoterm: 'FOB', productionDays: [10, 16] }),
    supplier('s7d', { name: 'Proveedor Demo Shaoxing O', country: 'China', city: 'Shaoxing', unitPriceUsd: 1.05, moq: 1000, incoterm: 'EXW', productionDays: [7, 12], risks: ['EXW: recolección y despacho de exportación por cuenta del comprador'] }),
  ],
  orderQty: 1000,
  deliveryEvidence: { inventoryOrCapacity: true, preparationConfirmed: true, routeConfirmed: true, logisticsDataCurrent: true, customsPlanned: false, lastMileConfirmed: true },
  deliveryLegs: legs([12, 18], true),
};

export const PRODUCTS: readonly Product[] = [...BASE_PRODUCTS, TOTE];

export type Platform = 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';

export interface Creator {
  handle: string;
  platform: Platform;
  category: string;
  market: string;
  originPost: string;
  postDate: string;
  productId: string;
  metricsAsOf: string;
  engagementRate: number; // separado de intención
  intentShare: number;
  commentSummary: string;
  sponsored: 'orgánico' | 'patrocinado (declarado)' | 'no determinable';
  confidence: 'alta' | 'media' | 'baja';
  limitations: string;
  growth: 'alto' | 'medio' | 'bajo';
  evidenceQuality: 'alta' | 'media' | 'baja';
  period: 'semana' | 'mes';
  signals: CreatorSignals;
}

const c = (x: Omit<Creator, 'metricsAsOf' | 'limitations'> & Partial<Pick<Creator, 'limitations'>>): Creator => ({
  metricsAsOf: DEMO_AS_OF,
  limitations: 'Perfil ficticio de demostración; audiencia no verificada.',
  ...x,
});

export const CREATORS: Creator[] = [
  c({ handle: '@demo_cocina_rapida', platform: 'TikTok', category: 'Cocina', market: 'México', originPost: 'Video "smoothie en 30 s" (demo)', postDate: '2026-11-30', productId: 'p1', engagementRate: 0.081, intentShare: 0.34, commentSummary: 'Preguntas por precio y batería; "¿dónde lo compro?"', sponsored: 'orgánico', confidence: 'media', growth: 'alto', evidenceQuality: 'media', period: 'semana', signals: { topicalRelevance: 0.92, interactionQuality: 0.74, detectedIntent: 0.85, consistency: 0.7 } }),
  c({ handle: '@demo_fit_mx', platform: 'Instagram', category: 'Deporte', market: 'México', originPost: 'Reel rutina de gimnasio (demo)', postDate: '2026-12-01', productId: 'p1', engagementRate: 0.054, intentShare: 0.22, commentSummary: 'Interés por uso en gym; dudas de limpieza', sponsored: 'patrocinado (declarado)', confidence: 'media', growth: 'medio', evidenceQuality: 'alta', period: 'semana', signals: { topicalRelevance: 0.8, interactionQuality: 0.66, detectedIntent: 0.6, consistency: 0.85 } }),
  c({ handle: '@demo_regalos_navidad', platform: 'TikTok', category: 'Regalos', market: 'México', originPost: 'Video "10 regalos < $500" (demo)', postDate: '2026-12-02', productId: 'p2', engagementRate: 0.11, intentShare: 0.26, commentSummary: 'Piden link; quejas de envío roto en otra tienda', sponsored: 'no determinable', confidence: 'baja', growth: 'alto', evidenceQuality: 'baja', period: 'semana', signals: { topicalRelevance: 0.75, interactionQuality: 0.58, detectedIntent: 0.7, consistency: 0.4 } }),
  c({ handle: '@demo_casa_ordenada', platform: 'YouTube', category: 'Hogar', market: 'México', originPost: 'Video "organiza tu cocina" (demo)', postDate: '2026-11-26', productId: 'p3', engagementRate: 0.042, intentShare: 0.24, commentSummary: 'Preguntan medidas; interés sostenido', sponsored: 'orgánico', confidence: 'alta', growth: 'medio', evidenceQuality: 'alta', period: 'mes', signals: { topicalRelevance: 0.9, interactionQuality: 0.82, detectedIntent: 0.62, consistency: 0.92 } }),
  c({ handle: '@demo_belleza_express', platform: 'TikTok', category: 'Belleza', market: 'México', originPost: 'Antes/después alisado (demo)', postDate: '2026-12-01', productId: 'p5', engagementRate: 0.095, intentShare: 0.31, commentSummary: 'Dudas de voltaje y daño al cabello', sponsored: 'no determinable', confidence: 'media', growth: 'alto', evidenceQuality: 'media', period: 'semana', signals: { topicalRelevance: 0.88, interactionQuality: 0.61, detectedIntent: 0.8, consistency: 0.55 } }),
  c({ handle: '@demo_tech_barato', platform: 'YouTube', category: 'Electrónica', market: 'México', originPost: 'Reseña proyector (demo)', postDate: '2026-11-28', productId: 'p6', engagementRate: 0.036, intentShare: 0.17, commentSummary: 'Escepticismo sobre resolución real', sponsored: 'orgánico', confidence: 'alta', growth: 'bajo', evidenceQuality: 'alta', period: 'mes', signals: { topicalRelevance: 0.85, interactionQuality: 0.78, detectedIntent: 0.4, consistency: 0.8 } }),
  c({ handle: '@demo_mama_practica', platform: 'Facebook', category: 'Hogar', market: 'México', originPost: 'Publicación en grupo (demo)', postDate: '2026-11-29', productId: 'p3', engagementRate: 0.03, intentShare: 0.2, commentSummary: 'Recomendaciones entre miembros', sponsored: 'orgánico', confidence: 'baja', growth: 'bajo', evidenceQuality: 'baja', period: 'mes', signals: { topicalRelevance: 0.7, interactionQuality: 0.7, detectedIntent: 0.5, consistency: 0.6 } }),
  c({ handle: '@demo_outdoor_mty', platform: 'Instagram', category: 'Deporte', market: 'México', originPost: 'Carrusel equipo de senderismo (demo)', postDate: '2026-11-27', productId: 'p4', engagementRate: 0.047, intentShare: 0.14, commentSummary: 'Comparan contra marcas conocidas', sponsored: 'patrocinado (declarado)', confidence: 'media', growth: 'medio', evidenceQuality: 'media', period: 'mes', signals: { topicalRelevance: 0.72, interactionQuality: 0.6, detectedIntent: 0.35, consistency: 0.75 } }),
];

/** Registro demo de predicciones (score → probabilidad heurística) vs. resultado. */
export const LEARNING_LOG = {
  probs: [0.82, 0.74, 0.66, 0.58, 0.51, 0.45, 0.39, 0.33, 0.27, 0.71, 0.62, 0.22, 0.86, 0.48, 0.3, 0.55],
  outcomes: [true, true, false, true, false, true, false, false, false, true, true, false, true, false, false, true],
  forecastUnits: [120, 80, 60, 150, 40, 95, 30, 25],
  actualUnits: [104, 92, 41, 162, 35, 70, 38, 20],
  models: [
    { version: 'trend-v1.2', status: 'producción', deployedAt: '2026-10-14', note: 'Modelo actual' },
    { version: 'trend-v1.3', status: 'retirado (rollback)', deployedAt: '2026-11-05', note: 'Drift en categoría Belleza; revertido a v1.2' },
    { version: 'trend-v1.4', status: 'candidato', deployedAt: '—', note: 'Entrenado en aislamiento; backtesting fuera de muestra pendiente de aprobación' },
  ],
};
