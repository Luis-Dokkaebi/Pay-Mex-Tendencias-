import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AGENT_BY_ID, AGENTS, EDGE_TYPE_META, LAYERS, type EdgeType, type LayerId } from './data/agents';
import { DEMO_LABEL } from './data/demo';
import { STATUS_LABEL, type AgentStatus } from './engine/types';
import { useEngine } from './useEngine';
import { BrainCanvas, type BrainHandle } from './components/BrainCanvas';
import { AgentCard } from './components/AgentCard';
import { BottomStrip, LeftPanel, RightPanel } from './components/SidePanels';
import { AgentCatalog } from './components/AgentCatalog';
import { ProductsView } from './components/ProductsView';
import { InfluencersView } from './components/InfluencersView';
import { MerchantView } from './components/MerchantView';
import { LearningView } from './components/LearningView';
import { RadarView } from './components/RadarView';
import { SuppliersView } from './components/SuppliersView';
import { ProfitView } from './components/ProfitView';
import { OperationsView } from './components/OperationsView';
import { JourneyView } from './components/JourneyView';
import { IntegrationsModal } from './components/IntegrationsModal';
import { PhonePreview } from './components/PhonePreview';

const VIEWS = [
  ['cerebro', 'Cerebro'],
  ['agentes', 'Agentes (33)'],
  ['radar', 'Radar'],
  ['tendencias', 'Tendencias'],
  ['influencers', 'Influencers'],
  ['proveedores', 'Proveedores'],
  ['rentabilidad', 'Costo y rentabilidad'],
  ['comerciantes', 'Comerciantes'],
  ['operaciones', 'Pagos y logística'],
  ['aprendizaje', 'Aprendizaje'],
  ['recorrido', 'Recorrido'],
] as const;
type View = (typeof VIEWS)[number][0];

function parseHash(): { view: View; param?: string } {
  const [, view, param] = window.location.hash.split('/');
  const v = VIEWS.find(([k]) => k === view)?.[0] ?? 'cerebro';
  return { view: v, param: param ? decodeURIComponent(param).slice(0, 40) : undefined };
}

const DEFAULT_OBJECTIVE = 'Detectar productos en tendencia en México esta semana y preparar sourcing en Asia';

export function App() {
  const { state, transport } = useEngine();
  const brain = useRef<BrainHandle>(null);
  const [route, setRoute] = useState(parseHash);
  const [nav, setNav] = useState<{ list: string[]; idx: number }>({ list: [], idx: -1 });
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [layerHighlight, setLayerHighlight] = useState<LayerId | null>(null);
  const [labels, setLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [objective, setObjective] = useState(DEFAULT_OBJECTIVE);
  const [overlay, setOverlay] = useState<null | 'integraciones' | 'telefono'>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);
  const selected = nav.idx >= 0 ? nav.list[nav.idx] : null;

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (view: string, param?: string) => {
    window.location.hash = `/${view}${param ? `/${encodeURIComponent(param)}` : ''}`;
  };

  const statuses = useMemo(
    () => Object.fromEntries(Object.entries(state.agents).map(([k, v]) => [k, v.status])) as Record<string, AgentStatus>,
    [state.agents],
  );
  const highlight = useMemo(() => (layerHighlight ? AGENTS.filter((a) => a.layer === layerHighlight).map((a) => a.id) : []), [layerHighlight]);

  const openAgent = useCallback((id: string | null, focus = true) => {
    if (!id) {
      setNav((n) => ({ ...n, idx: -1 }));
      return;
    }
    setNav((n) => {
      const list = [...n.list.slice(0, n.idx + 1), id].slice(-50);
      return { list, idx: list.length - 1 };
    });
    if (focus) brain.current?.focus(id);
  }, []);

  const openFromElsewhere = (id: string) => {
    go('cerebro');
    openAgent(id);
  };

  const step = (d: number) => {
    const idx = Math.min(nav.list.length - 1, Math.max(0, nav.idx + d));
    setNav({ ...nav, idx });
    brain.current?.focus(nav.list[idx]);
  };

  const backToOrchestrator = () => {
    openAgent('AG-00', false);
    brain.current?.reset();
  };

  const run = (e: FormEvent) => {
    e.preventDefault();
    transport.start(objective);
  };

  const hoverAgent = hover ? AGENT_BY_ID[hover.id] : null;
  const hoverRt = hover ? state.agents[hover.id] : null;
  const isBrain = route.view === 'cerebro';

  return (
    <div className={`app view-${route.view}`}>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>◉</span>
          <div>
            <h1>PAY MEX <span>LIVING NEURAL BRAIN</span></h1>
            <p className="tagline">From social signals to products at your door.</p>
          </div>
        </div>
        <form className="objective" onSubmit={run}>
          <label htmlFor="obj" className="sr-only">Objetivo</label>
          <input id="obj" value={objective} maxLength={240} onChange={(e) => setObjective(e.target.value)} placeholder="Objetivo para el Meta-Orchestrator…" />
          <button type="submit" className="btn run">▶ Ejecutar</button>
        </form>
        <div className="topbar-actions">
          <button type="button" className="btn phone-btn" onClick={() => setOverlay('telefono')}>📱 Ver cómo usuario de Pay Mex</button>
          <button type="button" className="btn ghost info-btn" onClick={() => setOverlay('integraciones')}>ⓘ Integraciones que Grupo Pay Mex está desarrollando</button>
        </div>
        <div className="mode">
          <span className="demo-badge strong">{DEMO_LABEL}</span>
          <div className="seg" role="group" aria-label="Modo de datos">
            <button type="button" className="on" aria-pressed="true">Demo</button>
            <button type="button" disabled title="Modo real: backend de orquestación no conectado (pendiente)">Real</button>
          </div>
        </div>
      </header>

      <nav className="tabsbar" aria-label="Secciones">
        {VIEWS.map(([k, label]) => (
          <button type="button" key={k} className={route.view === k ? 'on' : ''} onClick={() => go(k)}>{label}</button>
        ))}
      </nav>

      <main className="main">
        <LeftPanel state={state} onSelectAgent={openFromElsewhere} onOpen={go} />

        <section className={`center${isBrain ? '' : ' hidden-brain'}`} aria-label="Cerebro 3D">
          <BrainCanvas
            ref={brain}
            statuses={statuses}
            selected={selected}
            highlight={highlight}
            labels={labels}
            onSelect={(id) => openAgent(id)}
            onHover={(id, x, y) => setHover(id ? { id, x, y } : null)}
            onAutoRotateChange={setAutoRotate}
            onDoubleTap={() => brain.current?.reset()}
          />
          <div className="brain-title">
            <span>AG-00 · META-ORCHESTRATOR</span>
            <b>{state.status === 'idle' ? 'En espera de objetivo' : STATUS_LABEL[state.agents['AG-00'].status]}</b>
          </div>
          <div className="toolbar" role="toolbar" aria-label="Controles del cerebro">
            <button type="button" onClick={() => brain.current?.reset()} title="Centrar cerebro (o doble clic)">⊙ Centrar</button>
            <button type="button" onClick={() => brain.current?.setView('front')}>Frontal</button>
            <button type="button" onClick={() => brain.current?.setView('lateral')}>Lateral</button>
            <button type="button" onClick={() => brain.current?.setView('top')}>Superior</button>
            <button type="button" className={autoRotate ? 'on' : ''} aria-pressed={autoRotate} onClick={() => brain.current?.setAutoRotate(!autoRotate)}>⟳ 360° auto</button>
            <button type="button" onClick={() => brain.current?.zoom(0.8)} aria-label="Acercar">＋</button>
            <button type="button" onClick={() => brain.current?.zoom(1.25)} aria-label="Alejar">－</button>
            <button type="button" onClick={backToOrchestrator}>⌂ Orquestador</button>
            <button type="button" className={labels ? 'on' : ''} aria-pressed={labels} onClick={() => setLabels(!labels)}>IDs</button>
          </div>
          <div className="legend">
            <div className="legend-row">
              {(Object.keys(LAYERS) as LayerId[]).map((l) => (
                <button type="button" key={l} className={layerHighlight === l ? 'on' : ''} onClick={() => setLayerHighlight(layerHighlight === l ? null : l)} title={`Resaltar ${LAYERS[l].name}`}>
                  <i style={{ background: LAYERS[l].color }} />{l === 'CORE' ? 'AG-00' : `Capa ${l}`}
                </button>
              ))}
            </div>
            <div className="legend-row edges-legend">
              {(Object.keys(EDGE_TYPE_META) as EdgeType[]).map((t) => (
                <span key={t}><i className={EDGE_TYPE_META[t].dashed ? 'dashed' : ''} style={{ borderColor: EDGE_TYPE_META[t].color }} />{EDGE_TYPE_META[t].label}</span>
              ))}
              <span className="tiny muted">● pulsos = dirección del flujo</span>
            </div>
          </div>
          <p className="gesture-hint">Arrastra: rotar 360° · Rueda/pellizco: zoom · Doble clic/toque: vista inicial · Clic en nodo: ficha</p>
          {hover && hoverAgent && hoverRt && (
            <div className="tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }} role="tooltip">
              <b className="mono">{hoverAgent.id}</b> {hoverAgent.name}
              <div className="tiny">Estado: {STATUS_LABEL[hoverRt.status]}</div>
              <div className="tiny muted">Tarea: {hoverRt.status === 'running' ? hoverAgent.processes[0] : hoverRt.lastResult ?? hoverAgent.outputs[0]}</div>
            </div>
          )}
          {selected && (
            <AgentCard
              agentId={selected}
              state={state}
              canBack={nav.idx > 0}
              canForward={nav.idx < nav.list.length - 1}
              onNavigate={(id) => openAgent(id)}
              onBack={() => step(-1)}
              onForward={() => step(1)}
              onClose={() => openAgent(null)}
              onFocus={(id) => brain.current?.focus(id)}
            />
          )}
        </section>

        {!isBrain && (
          <section className="center-view">
            {route.view === 'agentes' && <AgentCatalog state={state} onOpen={openFromElsewhere} />}
            {route.view === 'tendencias' && <ProductsView selectedId={route.param} onSelect={(id) => go('tendencias', id)} onOpenMerchant={() => go('comerciantes')} />}
            {route.view === 'radar' && <RadarView selectedId={route.param} onSelect={(id) => go('radar', id)} onOpenSuppliers={(id) => go('proveedores', id)} />}
            {route.view === 'influencers' && <InfluencersView selected={route.param} onOpen={(h) => go('influencers', h)} />}
            {route.view === 'proveedores' && <SuppliersView key={route.param} productId={route.param} onSelect={(id) => go('proveedores', id)} />}
            {route.view === 'rentabilidad' && <ProfitView key={route.param} productId={route.param} onSelect={(id) => go('rentabilidad', id)} />}
            {route.view === 'comerciantes' && <MerchantView />}
            {route.view === 'operaciones' && <OperationsView />}
            {route.view === 'aprendizaje' && <LearningView />}
            {route.view === 'recorrido' && <JourneyView />}
          </section>
        )}

        <RightPanel state={state} onSelectAgent={openFromElsewhere} onOpen={go} />
      </main>

      {overlay === 'integraciones' && <IntegrationsModal onClose={closeOverlay} />}
      {overlay === 'telefono' && <PhonePreview onClose={closeOverlay} />}

      <footer>
        <BottomStrip state={state} onApprove={(id) => transport.approve(id)} onReject={(id) => transport.reject(id)} onSelectAgent={openFromElsewhere} />
        <p className="legal tiny muted">
          Pay Mex convierte señales de consumo en oportunidades comerciales. Conectores preparados en servidor (YouTube, Banxico, Shopify, WooCommerce, Magento) requieren credenciales: <b>ninguno verificado aún</b>. Datos de demostración etiquetados como DEMO. Pay Mex no es banco ni custodia fondos; Bitcoin/stablecoins son opcionales y desacoplados (no implementados).
        </p>
      </footer>
    </div>
  );
}
