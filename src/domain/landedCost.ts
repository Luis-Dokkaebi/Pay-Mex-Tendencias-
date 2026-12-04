// Costo puesto en México con desglose y supuestos visibles.
// Valores por defecto INDICATIVOS; deben reemplazarse por cotizaciones confirmadas.

export type Incoterm = 'EXW' | 'FOB' | 'CIF' | 'DDP';
export type DataTag = 'estimado' | 'indicativo' | 'histórico' | 'confirmado' | 'incluido en Incoterm';

export interface LandedCostInput {
  unitPriceUsd: number;
  qty: number;
  incoterm: Incoterm;
  fxMxnPerUsd: number;
  originInlandUsd: number; // solo EXW: recolección y despacho de exportación
  intlFreightUsd: number; // total del embarque (EXW/FOB)
  insuranceRate: number; // sobre mercancía + flete
  tariffRate: number; // arancel IGI aplicable (depende de fracción arancelaria)
  dtaRate: number; // derecho de trámite aduanero
  ivaRate: number; // IVA de importación (acreditable para contribuyentes)
  brokerFeeMxn: number;
  storageMxn: number;
  handlingMxn: number; // maniobras y manejo en almacén
  domesticFreightMxn: number; // puerto/aeropuerto → almacén en México
  lastMilePerUnitMxn: number;
  paymentFeeRate: number; // comisión del medio de pago internacional sobre la mercancía
  fxSpreadRate: number; // diferencial de conversión de divisa sobre lo pagado en USD
  contingencyRate: number;
}

export interface CostLine {
  key: string;
  label: string;
  mxn: number;
  tag: DataTag;
}

export interface LandedCostResult {
  lines: CostLine[];
  totalMxn: number;
  perUnitMxn: number;
  customsValueMxn: number;
  assumptions: string[];
}

export const DEFAULT_ASSUMPTIONS: Omit<LandedCostInput, 'unitPriceUsd' | 'qty' | 'incoterm'> = {
  fxMxnPerUsd: 18.0,
  originInlandUsd: 120,
  intlFreightUsd: 650,
  insuranceRate: 0.005,
  tariffRate: 0.15,
  dtaRate: 0.008,
  ivaRate: 0.16,
  brokerFeeMxn: 4500,
  storageMxn: 1800,
  handlingMxn: 900,
  domesticFreightMxn: 3500,
  lastMilePerUnitMxn: 85,
  paymentFeeRate: 0.03,
  fxSpreadRate: 0.01,
  contingencyRate: 0.05,
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

export function computeLandedCost(i: LandedCostInput): LandedCostResult {
  if (i.qty <= 0 || i.unitPriceUsd < 0 || i.fxMxnPerUsd <= 0) throw new Error('Entrada inválida: cantidad, precio y tipo de cambio deben ser positivos');
  const fx = i.fxMxnPerUsd;
  const ddp = i.incoterm === 'DDP';
  const freightIncluded = i.incoterm === 'CIF' || ddp;

  const merch = i.unitPriceUsd * i.qty * fx;
  const inland = i.incoterm === 'EXW' ? i.originInlandUsd * fx : 0;
  const freight = freightIncluded ? 0 : i.intlFreightUsd * fx;
  const insurance = freightIncluded ? 0 : i.insuranceRate * (merch + inland + freight);
  const customsValue = merch + inland + freight + insurance;
  const tariff = ddp ? 0 : i.tariffRate * customsValue;
  const dta = ddp ? 0 : i.dtaRate * customsValue;
  const iva = ddp ? 0 : i.ivaRate * (customsValue + tariff + dta);
  const broker = ddp ? 0 : i.brokerFeeMxn;
  const lastMile = i.lastMilePerUnitMxn * i.qty;
  const paidAbroad = merch + inland + freight + insurance;
  const paymentFee = i.paymentFeeRate * merch;
  const fxSpread = i.fxSpreadRate * paidAbroad;
  const subtotal = merch + inland + freight + insurance + tariff + dta + iva + broker + i.storageMxn + i.handlingMxn + i.domesticFreightMxn + lastMile + paymentFee + fxSpread;
  const contingency = i.contingencyRate * subtotal;

  const inc = (x: boolean, t: DataTag): DataTag => (x ? 'incluido en Incoterm' : t);
  const lines: CostLine[] = [
    { key: 'merch', label: `Mercancía (${i.incoterm})`, mxn: r2(merch), tag: 'indicativo' },
    ...(i.incoterm === 'EXW' ? [{ key: 'inland', label: 'Recolección y despacho en origen', mxn: r2(inland), tag: 'estimado' as DataTag }] : []),
    { key: 'freight', label: 'Flete internacional', mxn: r2(freight), tag: inc(freightIncluded, 'estimado') },
    { key: 'insurance', label: 'Seguro', mxn: r2(insurance), tag: inc(freightIncluded, 'estimado') },
    { key: 'tariff', label: `Arancel IGI (${(i.tariffRate * 100).toFixed(0)}%)`, mxn: r2(tariff), tag: inc(ddp, 'estimado') },
    { key: 'dta', label: 'DTA', mxn: r2(dta), tag: inc(ddp, 'estimado') },
    { key: 'iva', label: 'IVA de importación (acreditable)', mxn: r2(iva), tag: inc(ddp, 'estimado') },
    { key: 'broker', label: 'Agente aduanal / despacho', mxn: r2(broker), tag: inc(ddp, 'histórico') },
    { key: 'storage', label: 'Almacenaje', mxn: r2(i.storageMxn), tag: 'estimado' },
    { key: 'handling', label: 'Maniobras y manejo', mxn: r2(i.handlingMxn), tag: 'estimado' },
    { key: 'domestic', label: 'Transporte nacional (puerto → almacén)', mxn: r2(i.domesticFreightMxn), tag: 'estimado' },
    { key: 'lastMile', label: 'Última milla', mxn: r2(lastMile), tag: 'estimado' },
    { key: 'paymentFee', label: `Comisión de pago internacional (${(i.paymentFeeRate * 100).toFixed(1)}%)`, mxn: r2(paymentFee), tag: 'estimado' },
    { key: 'fxSpread', label: `Conversión de divisa (${(i.fxSpreadRate * 100).toFixed(1)}%)`, mxn: r2(fxSpread), tag: 'estimado' },
    { key: 'contingency', label: `Contingencia (${(i.contingencyRate * 100).toFixed(0)}%)`, mxn: r2(contingency), tag: 'estimado' },
  ];
  const total = subtotal + contingency;
  return {
    lines,
    totalMxn: r2(total),
    perUnitMxn: r2(total / i.qty),
    customsValueMxn: r2(customsValue),
    assumptions: [
      `Tipo de cambio ${fx.toFixed(2)} MXN/USD (indicativo)`,
      `Incoterm ${i.incoterm}: ${incotermNote(i.incoterm)}`,
      `Arancel ${(i.tariffRate * 100).toFixed(1)}% supuesto; depende de la fracción arancelaria real`,
      'IVA de importación acreditable para contribuyentes; se muestra como flujo de caja',
      'Base aduanera = mercancía + flete + seguro (valor en aduana)',
      'Comisión de pago y conversión de divisa: supuestos; dependen del proveedor de pagos autorizado',
      'No incluye certificaciones NOM ni muestras',
      'Impuestos NO definitivos: requieren clasificación arancelaria y revisión de agente aduanal',
    ],
  };
}

export function incotermNote(t: Incoterm): string {
  switch (t) {
    case 'EXW':
      return 'el comprador asume todo desde la fábrica del proveedor';
    case 'FOB':
      return 'el proveedor entrega a bordo en puerto de origen; flete y seguro por cuenta del comprador';
    case 'CIF':
      return 'el proveedor paga flete y seguro hasta puerto de destino; impuestos por cuenta del comprador';
    case 'DDP':
      return 'el proveedor entrega con impuestos pagados; verificar que el precio realmente los incluya';
  }
}
