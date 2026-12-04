// Las seis escenas del video. Cada una recibe el tiempo local `t` (segundos),
// su duración `d` y las cifras reales de la app (`f`).
import shotBrain from '../../screenshots/01-vista-general.jpg';
import shotRadar from '../../screenshots/20-radar-opportunity-score.jpg';
import shotInfluencer from '../../screenshots/22-ficha-influencer-comentarios.jpg';
import shotSuppliers from '../../screenshots/24b-proveedores-costo-total-y-rfq-aprobada.jpg';
import shotOps from '../../screenshots/27b-operaciones-fx-conciliacion-seguimiento.jpg';
import shotLearning from '../../screenshots/28b-gobernanza-backtest-despliegue-rollback.jpg';
import { AgentGraph } from './AgentGraph';
import { pulse, tween } from './anim';
import type { VideoFacts } from './facts';
import { Appear, Card, DemoTag, LogoSlot, mxn, Phone, Shot } from './parts';

export const SHOT_URLS = [shotBrain, shotRadar, shotInfluencer, shotSuppliers, shotOps, shotLearning];

export interface SceneProps { t: number; d: number; f: VideoFacts; logo: boolean }

const KIND_TONE: Record<string, string> = { 'intención de compra': 'ok', 'pregunta de compra': 'ok', objeción: 'err', queja: 'err', elogio: 'muted' };

export function Hook({ t, d, f, logo }: SceneProps) {
  const feedY = -tween(t, 1, d, 0, 260, (p) => p);
  return (
    <>
      <div className="split-left">
        <div className="feed-phone">
          <div className="feed" style={{ transform: `translateY(${feedY}px)` }}>
            <div className="feed-video"><span className="feed-emoji">{f.hero.emoji}</span><span className="feed-meta"><b>{f.hero.creator}</b> · {f.hero.creatorPlatform}<br />{f.hero.caption}</span></div>
            {f.hero.comments.map((c, i) => (
              <Appear key={c.text} t={t} at={1.5 + i * 1.4} className="bubble"><span>“{c.text}”</span></Appear>
            ))}
          </div>
        </div>
        <p className="tiny-note">Ilustración con publicaciones y comentarios ficticios de la demo <DemoTag /></p>
      </div>
      <div className="split-right">
        <div className="hero-logo" style={{ opacity: 1 - tween(t, 6.5, 7.5) }}><LogoSlot available={logo} height={150} /></div>
        <Shot src={shotBrain} t={t} t0={7} t1={d + 1} box={{ x: 40, y: 150, w: 880, h: 523 }} zoom={[1, 1.18]} origin="50% 45%" label="Pay Mex Living Neural Brain · interfaz real" />
        <Appear t={t} at={9} className="run-pill" style={{ boxShadow: `0 0 ${20 + 30 * pulse(t)}px rgba(16,185,129,0.8)` }}>▶ Ejecutar</Appear>
        <Appear t={t} at={10} className="agents-ring"><b>{f.agentCount}</b><span>agentes · 6 capas</span></Appear>
      </div>
    </>
  );
}

export function Detection({ t, d, f }: SceneProps) {
  const graphOut = tween(t, 8.5, 9.5);
  const top = f.topCreators[0];
  return (
    <>
      <AgentGraph t={t} size={900} x={80 - graphOut * 600} y={90} opacity={1 - graphOut} lit={{ CORE: 1, A: tween(t, 1.5, 3), B: tween(t, 4.5, 6) }} focus={['AG-00', 'AG-01', 'AG-02', 'AG-06', 'AG-12']} />
      <div className="layer-list" style={{ opacity: 1 - graphOut }}>
        {f.layerCounts.map((l, i) => (
          <Appear key={l.id} t={t} at={0.6 + i * 0.35} className={`layer-row${l.id === 'A' || l.id === 'B' ? ' on' : ''}`}>
            <i style={{ background: l.color }} />{l.name}<b>{l.count}</b>
          </Appear>
        ))}
      </div>
      <Shot src={shotInfluencer} t={t} t0={9} t1={16.5} box={{ x: 120, y: 110, w: 1100, h: 688 }} zoom={[1.02, 1.3]} origin="20% 60%" label="Ficha de creador · comentarios clasificados" />
      {t >= 9 && t < 16.5 && (
        <div className="side-stack">
          <Appear t={t} at={9.6}><Card><small>Creador #1 del ranking (sin contar seguidores)</small><b className="big">{top.handle}</b><span>{top.platform} · score {top.score}/100</span></Card></Appear>
          {f.hero.intentShare !== null && <Appear t={t} at={10.6}><Card><small>Intención de compra alta</small><b className="big">{Math.round(f.hero.intentShare * 100)}%</b><span>de {f.hero.commentsAnalyzed} comentarios analizados</span></Card></Appear>}
          {f.hero.comments.slice(0, 4).map((c, i) => (
            <Appear key={c.text} t={t} at={11.6 + i * 0.7}><span className={`chip ${KIND_TONE[c.kind] ?? 'muted'}`}>“{c.text}” → {c.kind}</span></Appear>
          ))}
        </div>
      )}
      <Shot src={shotRadar} t={t} t0={16.5} t1={d + 1} box={{ x: 120, y: 110, w: 1100, h: 688 }} zoom={[1, 1.15]} origin="30% 30%" label="Radar · Opportunity Score" />
      {t >= 16.5 && (
        <div className="side-stack">
          <Appear t={t} at={17}><Card><small>Opportunity Score · pesos</small>
            {f.weights.map((w, i) => (
              <div key={w.key} className="wbar"><span>{w.label}</span><i style={{ width: `${tween(t, 17.4 + i * 0.25, 18 + i * 0.25) * w.weight * 4}%` }} /><b>{w.weight}</b></div>
            ))}
            <span className="tiny">Penalizaciones explicables: saturación, pico sin persistencia, margen bajo</span>
          </Card></Appear>
        </div>
      )}
    </>
  );
}

export function Sourcing({ t, d, f }: SceneProps) {
  const h = f.hero;
  return (
    <>
      <AgentGraph t={t} size={620} x={40} y={150} lit={{ CORE: 0.6, C: tween(t, 0.5, 2), D: tween(t, 2, 3.5) }} focus={['AG-21', 'AG-22', 'AG-23', 'AG-25']} />
      <div className="countries">
        {h.countries.map((c, i) => <Appear key={c} t={t} at={3 + i * 0.4} className="country">{c}</Appear>)}
      </div>
      <Shot src={shotSuppliers} t={t} t0={5.5} t1={d + 1} box={{ x: 760, y: 130, w: 1110, h: 650 }} zoom={[1, 1.12]} origin="40% 40%" label="Proveedores · comparados por costo total" />
      <Appear t={t} at={7} className="product-card">
        <div className="pc-head"><span className="pc-emoji">{h.emoji}</span><div><b>{h.name}</b><span>Opportunity Score <b>{h.score}</b>/100</span></div><DemoTag /></div>
        <dl>
          <dt>Mejor por costo total</dt><dd>{h.supplierCountry} · {h.incoterm} · US${h.unitPriceUsd.toFixed(2)}/u</dd>
          <dt>Pedido mínimo (MOQ)</dt><dd>{h.moq.toLocaleString('es-MX')} u</dd>
          <dt>Costo puesto en México</dt><dd>{mxn(h.landedPerUnitMxn, 2)}/u <small>estimado</small></dd>
          <dt>Precio de referencia</dt><dd>{mxn(h.refPriceMxn)} · margen bruto est. {Math.round(h.grossMarginPct * 100)}%</dd>
        </dl>
      </Appear>
      <Appear t={t} at={d - 7} className="rfq-badge"><b>Cotización (RFQ) preparada</b><span>Solo una persona la aprueba. Un agente no puede aprobarla.</span></Appear>
    </>
  );
}

export function Customs({ t, d, f }: SceneProps) {
  const rowsShown = Math.floor(tween(t, 1.5, 11, 0, f.customs.length + 0.99, (p) => p));
  const stagesDone = Math.floor(tween(t, 9, d - 2, 0, f.stages.length, (p) => p));
  const perUnit = f.hero.landedPerUnitMxn;
  return (
    <>
      <Phone title="Despacho / Aduana" style={{ left: 140, top: 70 }}>
        <p className="vp-sub">{f.hero.name} × {f.hero.qty.toLocaleString('es-MX')} u</p>
        {f.customs.map((g, i) => (
          <div key={g.label} className={`vp-row${i < rowsShown ? ' on' : ''}`}><span>{g.label}</span><b>{mxn(g.mxn)}</b></div>
        ))}
        <div className={`vp-total${rowsShown >= f.customs.length ? ' on' : ''}`}><span>Costo puesto en México</span><b>{mxn(f.hero.landedTotalMxn)}</b><small>{mxn(perUnit, 2)} por pieza · estimado</small></div>
        <p className="vp-note">Calculado por AG-25 con supuestos visibles. La fracción arancelaria la confirma tu agente aduanal.</p>
      </Phone>
      <AgentGraph t={t} size={400} x={720} y={150} lit={{ D: 0.4, E: tween(t, 0.5, 2), F: tween(t, 1.5, 3) }} focus={['AG-25', 'AG-26', 'AG-27', 'AG-31']} />
      <Shot src={shotOps} t={t} t0={3} t1={d + 1} box={{ x: 1180, y: 130, w: 680, h: 390 }} zoom={[1.1, 1.3]} origin="60% 80%" label="Pagos y logística · interfaz real" />
      <div className="steps">
        <h4>Seguimiento por etapa <DemoTag /></h4>
        {f.stages.map((s, i) => {
          const state = i < stagesDone ? 'done' : i === stagesDone ? 'now' : 'todo';
          return <div key={s} className={`step ${state}`}><i /><span>{s}</span><small>{state === 'done' ? '✓ evidencia' : state === 'now' ? 'en curso' : 'pendiente'}</small></div>;
        })}
      </div>
    </>
  );
}

const CYCLE = ['Registrar', 'Medir error', 'Drift', 'Entrenar aislado', 'Backtest', 'Aprobación humana', 'Despliegue', 'Rollback'];

export function Learning({ t, d, f }: SceneProps) {
  const step = Math.floor(tween(t, 1, 11, 0, CYCLE.length - 0.01, (p) => p));
  const toDelivery = tween(t, d - 7.5, d - 6.5);
  const b = f.backtest;
  return (
    <>
      <div style={{ opacity: 1 - toDelivery }}>
        <AgentGraph t={t} size={460} x={50} y={130} lit={{ CORE: 0.5, F: 1 }} focus={['AG-31', 'AG-32']} />
        <Shot src={shotLearning} t={t} t0={0.5} t1={d - 6.5} box={{ x: 560, y: 130, w: 1300, h: 600 }} zoom={[1, 1.2]} origin="50% 60%" label="Aprendizaje · backtest, aprobación y rollback" />
        <div className="cycle">{CYCLE.map((c, i) => <span key={c} className={i < step ? 'done' : i === step ? 'now' : ''}>{c}</span>)}</div>
        <Appear t={t} at={5} className="metric-card"><small>Backtest fuera de muestra</small><span>Brier {b.championBrier.toFixed(3)} → <b>{b.challengerBrier.toFixed(3)}</b> ↓</span><span>PR-AUC {b.championPrAuc.toFixed(3)} → <b>{b.challengerPrAuc.toFixed(3)}</b> ↑</span><DemoTag /></Appear>
      </div>
      {toDelivery > 0 && (
        <div className="delivery" style={{ opacity: toDelivery }}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const k = tween(t, d - 6.5 + i * 0.35, d - 5.9 + i * 0.35);
            return <div key={i} className="box" style={{ left: 260 + (i % 3) * 170, top: 560 - Math.floor(i / 3) * 150 - (1 - k) * 300, opacity: k }}>{f.hero.emoji}</div>;
          })}
          <Phone title="Mis pedidos" style={{ left: 1120, top: 80 }}>
            <p className="vp-sub">{f.hero.name} × {f.hero.qty.toLocaleString('es-MX')}</p>
            <div className="vp-delivered">✓ Entregado<br /><small>Etapa {f.stages.length} de {f.stages.length}</small></div>
            <ul className="vp-steps">{f.stages.map((s) => <li key={s}><i />{s}</li>)}</ul>
          </Phone>
          <p className="tiny-note abs">Ilustración</p>
        </div>
      )}
    </>
  );
}

export function Closing({ t, logo }: SceneProps) {
  return (
    <div className="closing">
      <Appear t={t} at={0.3} className="closing-logo"><LogoSlot available={logo} height={170} light /></Appear>
      <Phone title="Pay Mex" style={{ left: 1240, top: 120, transform: `translateY(${(1 - tween(t, 0.8, 1.8)) * 60}px)` }}>
        <div className="vp-tagline">Compra barato.<br />Haz lana con PayMex BTC.<br /><small>Aquí el mexicano no compra caro: vende en mayoreo.</small></div>
      </Phone>
      <Appear t={t} at={2.5} className="closing-line">Pay Mex: el mundo conectado en tus manos.</Appear>
      <p className="closing-legal">Interfaz real de Pay Mex Living Neural Brain · cifras y perfiles DEMO · Pay Mex no es banco ni custodia fondos.</p>
    </div>
  );
}
