import { useState } from 'react';
import { LEARNING_LOG } from '../data/demo';
import { averagePrecision, brier, ece, mae, prf, rmse } from '../domain/learning';
import { DemoBadge, Tag } from './Panel';

const CYCLE = [
  'Registrar predicción (versionada)',
  'Registrar resultado',
  'Medir error',
  'Detectar drift',
  'Proponer mejora',
  'Entrenar aislado',
  'Backtesting / fuera de muestra',
  'Comparar actual vs candidato',
  'Aprobación humana',
  'Despliegue versionado con rollback',
];

export function LearningView() {
  const [threshold, setThreshold] = useState(0.5);
  const [approvedCandidate, setApprovedCandidate] = useState(false);
  const { probs, outcomes, forecastUnits, actualUnits, models } = LEARNING_LOG;
  const preds = probs.map((p) => p >= threshold);
  const { precision, recall, f1 } = prf(preds, outcomes);
  const rows: [string, string][] = [
    ['Precision', precision.toFixed(2)],
    ['Recall', recall.toFixed(2)],
    ['F1', f1.toFixed(2)],
    ['PR-AUC (AP)', averagePrecision(probs, outcomes).toFixed(2)],
    ['Brier Score', brier(probs, outcomes).toFixed(3)],
    ['ECE (5 bins)', ece(probs, outcomes).toFixed(3)],
    ['MAE pronóstico (u)', mae(forecastUnits, actualUnits).toFixed(1)],
    ['RMSE pronóstico (u)', rmse(forecastUnits, actualUnits).toFixed(1)],
  ];
  return (
    <div className="view">
      <header className="view-head">
        <h2>Aprendizaje continuo y gobernanza de modelos <DemoBadge /></h2>
        <p className="muted small">Autoevolutivo = mejora controlada. AG-32 nunca despliega cambios sin pruebas fuera de muestra y aprobación humana. Métricas calculadas en vivo sobre un registro DEMO de {probs.length} predicciones.</p>
      </header>
      <ol className="cycle">
        {CYCLE.map((c, i) => <li key={c} className={i === 8 && !approvedCandidate ? 'active' : i < 8 || approvedCandidate ? 'done' : ''}><span className="n">{i + 1}</span>{c}</li>)}
      </ol>
      <div className="grid2">
        <section className="card">
          <h3>Métricas de evaluación</h3>
          <label className="small">Umbral de clasificación: {threshold.toFixed(2)} <input type="range" min={0.2} max={0.8} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} /></label>
          <dl className="metrics">{rows.flatMap(([k, v]) => [<dt key={`k${k}`}>{k}</dt>, <dd key={`v${k}`}>{v}</dd>])}</dl>
          <p className="tiny muted">Brier/ECE se muestran porque el registro contiene probabilidades. Conversión, margen incremental, error de costo, entrega puntual y devoluciones: sin datos reales todavía.</p>
        </section>
        <section className="card">
          <h3>Versiones de modelo</h3>
          <table className="tbl">
            <thead><tr><th>Versión</th><th>Estado</th><th>Desplegado</th><th>Nota</th></tr></thead>
            <tbody>
              {models.map((m) => (
                <tr key={m.version}>
                  <td className="mono">{m.version}</td>
                  <td><Tag tone={m.status === 'producción' ? 'ok' : m.status === 'candidato' ? 'warn' : 'muted'}>{m.version === 'trend-v1.4' && approvedCandidate ? 'aprobado para despliegue gradual (demo)' : m.status}</Tag></td>
                  <td>{m.deployedAt}</td>
                  <td className="tiny">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row gap">
            <button type="button" className="btn small ok" disabled={approvedCandidate} onClick={() => setApprovedCandidate(true)}>Aprobar candidato v1.4 (demo)</button>
            <button type="button" className="btn small ghost" disabled={!approvedCandidate} onClick={() => setApprovedCandidate(false)}>Rollback a v1.2</button>
          </div>
        </section>
      </div>
    </div>
  );
}
