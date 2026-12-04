// Botón «ⓘ Integraciones que Grupo Pay Mex está desarrollando»: 7 categorías,
// una tarjeta por integración con estado honesto. Sin logotipos ni alianzas.
import { useEffect, useRef, useState } from 'react';
import { INTEGRATION_CATEGORIES, INTEGRATIONS, STATUS_TONE, type IntegrationStatus } from '../data/integrations';
import { Tag } from './Panel';
import { useApi, type ConnectorStatusDto } from './useApi';

const STATUSES: IntegrationStatus[] = ['CONECTADA Y VERIFICADA', 'EN DESARROLLO', 'EN PRUEBAS', 'PLANEADA', 'REQUIERE AUTORIZACIÓN', 'BLOQUEADA', 'ESTADO POR CONFIRMAR'];

export function IntegrationsModal({ onClose }: { onClose: () => void }) {
  const [filter, setFilter] = useState<IntegrationStatus | 'todas'>('todas');
  const live = useApi<ConnectorStatusDto>('/api/integrations-status');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, INTEGRATIONS.filter((i) => i.status === s).length]));
  const configured = (id: string) => (live.status === 'ok' ? live.data.connectors.find((c) => c.id === id)?.configured : undefined);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="int-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box wide integrations">
        <header className="row gap">
          <h2 id="int-title" className="grow">Integraciones que Grupo Pay Mex está desarrollando</h2>
          <button ref={closeRef} type="button" className="close" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>
        <p className="small muted">
          Estado registrado al 2026-12-04. <b>Ninguna integración externa está “CONECTADA Y VERIFICADA”</b>: ese estado exige una prueba real con fecha y evidencia. No se muestran logotipos ni se declaran alianzas o contratos inexistentes.
          {live.status === 'ok' && ` Configuración de servidor consultada ${live.data.checkedAt.slice(0, 16).replace('T', ' ')} UTC (configurado ≠ verificado).`}
        </p>
        <div className="row wrap gap status-filter" role="group" aria-label="Filtrar por estado">
          <button type="button" className={filter === 'todas' ? 'on' : ''} onClick={() => setFilter('todas')}>Todas ({INTEGRATIONS.length})</button>
          {STATUSES.map((s) => <button type="button" key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>{s} ({counts[s]})</button>)}
        </div>
        {INTEGRATION_CATEGORIES.map((cat) => {
          const items = INTEGRATIONS.filter((i) => i.category === cat && (filter === 'todas' || i.status === filter));
          if (!items.length) return null;
          return (
            <section key={cat}>
              <h3>{cat}</h3>
              <div className="int-grid">
                {items.map((i) => {
                  const cfg = i.envVars.length ? configured(i.id) : undefined;
                  return (
                    <article key={i.id} className="int-card">
                      <header className="row gap"><b className="grow">{i.name}</b><Tag tone={STATUS_TONE[i.status]}>{i.status}</Tag></header>
                      <p className="tiny">{i.purpose}</p>
                      <dl className="pc-facts tiny">
                        <dt>Datos que recibe</dt><dd>{i.dataIn}</dd>
                        <dt>Datos que envía</dt><dd>{i.dataOut}</dd>
                        <dt>Agentes</dt><dd className="mono">{i.agents.join(' ')}</dd>
                        <dt>Permisos</dt><dd>{i.permissions}</dd>
                        <dt>Última prueba</dt><dd>{i.lastTest ? `${i.lastTest.date}: ${i.lastTest.evidence}` : 'sin pruebas'}</dd>
                        {i.code && <><dt>Código</dt><dd className="mono">{i.code}</dd></>}
                        {i.envVars.length > 0 && <><dt>Servidor</dt><dd>{cfg === undefined ? 'estado no disponible' : cfg ? 'credenciales configuradas (sin verificar)' : `faltan ${i.envVars.join(', ')}`}</dd></>}
                        <dt>Limitaciones</dt><dd>{i.limitations}</dd>
                        <dt>Costos</dt><dd>{i.costs}</dd>
                        <dt>Riesgos</dt><dd>{i.risks}</dd>
                        <dt>Próximo hito</dt><dd>{i.nextMilestone ?? 'no registrado'}</dd>
                      </dl>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
