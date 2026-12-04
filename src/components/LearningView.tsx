// Mejora 7 — Cerebro autoevaluativo con gobierno: registro de predicciones,
// resultados, métricas, drift, utilidad de señales, backtesting y registro de
// modelos con aprobación humana y rollback auditado. Datos DEMO deterministas.
import { useMemo, useState } from 'react';
import { BACKTEST_SPLIT, INITIAL_REGISTRY, LEARNING_RECORDS, RECENT_FROM } from '../data/operations';
import { backtest, driftReport, evaluate, govern, GovernanceError, joinRecords, signalUsefulness, type GovAction, type Registry } from '../domain/governance';
import { DemoBadge, Tag } from './Panel';
import { Field, Notice, nowIso, pct } from './ui';

const CYCLE = ['Registrar predicción', 'Registrar resultado', 'Medir error', 'Detectar drift', 'Proponer mejora', 'Entrenar aislado', 'Backtest fuera de muestra', 'Comparar vigente vs candidato', 'Aprobación humana', 'Despliegue versionado con rollback'];
const CANDIDATE = 'trend-v1.4';

export function LearningView() {
  const pairs = useMemo(() => joinRecords(LEARNING_RECORDS.predictions, LEARNING_RECORDS.outcomes), []);
  const [threshold, setThreshold] = useState(0.5);
  const ev = evaluate(pairs, pairs.map((x) => x.p.prob), threshold);
  const drift = useMemo(() => driftReport(LEARNING_RECORDS.predictions.slice(0, RECENT_FROM), LEARNING_RECORDS.predictions.slice(RECENT_FROM)), []);
  const useful = useMemo(() => signalUsefulness(pairs), [pairs]);
  const bt = useMemo(() => backtest(pairs, BACKTEST_SPLIT), [pairs]);
  const [reg, setReg] = useState<Registry>(INITIAL_REGISTRY);
  const [actor, setActor] = useState('humano:');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const act = (action: GovAction, version: string) => {
    try {
      const detail = action === 'backtest' ? bt.reason : '';
      const who = action === 'entrenar' || action === 'backtest' ? 'AG-32' : actor.trim();
      setReg(govern(reg, action, version, who, nowIso().slice(0, 16).replace('T', ' '), detail, action === 'backtest' ? bt.passed : undefined));
      setMsg({ tone: 'ok', text: `${action} ${version}: registrado en auditoría.` });
    } catch (e) {
      setMsg({ tone: 'err', text: e instanceof GovernanceError || e instanceof Error ? e.message : 'Error' });
    }
  };
  const cand = reg.models.find((m) => m.version === CANDIDATE);
  const stage = !cand ? 0 : cand.state === 'candidato' ? 5 : cand.state === 'entrenado (aislado)' ? 6 : cand.state === 'validado' ? 8 : cand.state === 'aprobado' ? 9 : 10;

  const metrics: [string, string][] = [
    ['Precision', ev.precision.toFixed(2)], ['Recall', ev.recall.toFixed(2)], ['F1', ev.f1.toFixed(2)], ['PR-AUC', ev.prAuc.toFixed(3)],
    ['Brier', ev.brier.toFixed(3)], ['MAE unidades', ev.maeUnits.toFixed(1)], ['RMSE unidades', ev.rmseUnits.toFixed(1)],
    ['Conversión', pct(ev.conversionRate, 2)], ['Margen medio', pct(ev.avgMarginPct, 1)], ['Error de costo (MAPE)', pct(ev.costErrorPct, 1)],
    ['Entrega a tiempo', pct(ev.onTimeRate)], ['Devoluciones', pct(ev.returnRate, 1)], ['Cancelaciones', pct(ev.cancelRate, 1)],
  ];

  return (
    <div className="view learning">
      <header className="view-head">
        <h2>Cerebro autoevaluativo y gobernanza <DemoBadge /></h2>
        <p className="muted small">Registro DEMO de {pairs.length} predicciones versionadas con su resultado a 30 días. Autoevolutivo = mejora controlada: AG-32 entrena y evalúa, pero <b>solo una persona aprueba</b> y todo despliegue tiene rollback.</p>
      </header>
      <ol className="cycle">{CYCLE.map((c, i) => <li key={c} className={i < stage ? 'done' : i === stage ? 'active' : ''}><span className="n">{i + 1}</span>{c}</li>)}</ol>

      <div className="grid2">
        <section className="card">
          <h3>Evaluación del modelo vigente ({reg.production})</h3>
          <Field label={`Umbral de decisión: ${threshold.toFixed(2)}`}><input type="range" min={0.2} max={0.8} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} /></Field>
          <dl className="metrics">{metrics.flatMap(([k, v]) => [<dt key={`k${k}`}>{k}</dt>, <dd key={`v${k}`}>{v}</dd>])}</dl>
        </section>
        <section className="card">
          <h3>Drift (PSI: referencia vs últimos {LEARNING_RECORDS.predictions.length - RECENT_FROM})</h3>
          <table className="tbl">
            <thead><tr><th>Señal</th><th>PSI</th><th>Nivel</th></tr></thead>
            <tbody>{drift.map((d) => <tr key={d.feature}><td>{d.label}</td><td className="num">{d.psi.toFixed(3)}</td><td><Tag tone={d.level === 'estable' ? 'ok' : d.level === 'moderado' ? 'warn' : 'err'}>{d.level}</Tag></td></tr>)}</tbody>
          </table>
          <h3>¿Qué señales predicen éxito?</h3>
          <table className="tbl">
            <thead><tr><th>Señal</th><th>Efecto (d)</th><th>Veredicto</th></tr></thead>
            <tbody>{useful.map((u) => <tr key={u.feature}><td>{u.label}</td><td className="num">{u.effect.toFixed(2)}</td><td><Tag tone={u.verdict === 'útil' ? 'ok' : u.verdict === 'débil' ? 'muted' : 'err'}>{u.verdict}</Tag></td></tr>)}</tbody>
          </table>
          <p className="tiny muted">“Engañosa”: el modelo vigente la premia pero se asocia a fracaso (p. ej. muchos creadores = saturación).</p>
        </section>
      </div>

      <section className="card">
        <h3>Backtest fuera de muestra — corte {bt.splitDate}</h3>
        <p className="small">Entrenamiento {bt.trainN} · prueba {bt.testN}. {bt.reason}. <Tag tone={bt.passed ? 'ok' : 'err'}>{bt.passed ? 'supera' : 'no supera'}</Tag></p>
        <table className="tbl">
          <thead><tr><th>Modelo</th><th>Brier ↓</th><th>PR-AUC ↑</th><th>F1</th></tr></thead>
          <tbody>
            <tr><td>Vigente {reg.production}</td><td>{bt.champion.brier.toFixed(3)}</td><td>{bt.champion.prAuc.toFixed(3)}</td><td>{bt.champion.f1.toFixed(2)}</td></tr>
            <tr><td>Candidato {CANDIDATE} (logística)</td><td>{bt.challenger.brier.toFixed(3)}</td><td>{bt.challenger.prAuc.toFixed(3)}</td><td>{bt.challenger.f1.toFixed(2)}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="card">
        <h3>Registro de modelos</h3>
        <Field label="Actor de la acción (aprobar/desplegar/rollback exige prefijo humano:)"><input value={actor} maxLength={60} onChange={(e) => setActor(e.target.value)} /></Field>
        <table className="tbl">
          <thead><tr><th>Versión</th><th>Estado</th><th>Backtest</th><th>Aprobó</th><th>Acciones</th></tr></thead>
          <tbody>
            {reg.models.map((m) => (
              <tr key={m.version}>
                <td className="mono">{m.version}<br /><span className="tiny muted">{m.note}</span></td>
                <td><Tag tone={m.state === 'producción' ? 'ok' : m.state === 'rechazado' ? 'err' : m.state === 'retirado' ? 'muted' : 'warn'}>{m.state}</Tag></td>
                <td>{m.backtestPassed === null ? '—' : m.backtestPassed ? 'superado' : 'no superado'}</td>
                <td className="tiny">{m.approvedBy ?? '—'}</td>
                <td className="row wrap gap">
                  {(['entrenar', 'backtest', 'aprobar', 'desplegar', 'rollback'] as GovAction[]).map((a) => <button key={a} type="button" className="btn small ghost" onClick={() => act(a, m.version)}>{a}</button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {msg && <Notice tone={msg.tone} text={msg.text} onClose={() => setMsg(null)} />}
        <h4>Auditoría</h4>
        <ul className="audit tiny">{[...reg.audit].reverse().map((a) => <li key={`${a.at}-${a.action}-${a.version}`}><span className="mono">{a.at}</span> · <b>{a.actor}</b> · {a.action} {a.version} — {a.detail}</li>)}</ul>
      </section>
    </div>
  );
}
