import { useEffect, useMemo, useState } from 'react';
import { DemoTransport, type OrchestratorTransport } from './engine/transport';
import type { RunState } from './engine/types';

export interface EngineApi {
  state: RunState;
  transport: OrchestratorTransport;
}

let singleton: DemoTransport | null = null;

function getTransport(): DemoTransport {
  if (!singleton) {
    const params = new URLSearchParams(window.location.search);
    singleton = new DemoTransport(20261204, params.get('fresh') === null);
    const speed = Number(params.get('speed'));
    if (Number.isFinite(speed) && speed > 0) singleton.setSpeed(speed);
  }
  return singleton;
}

export function useEngine(): EngineApi {
  const transport = useMemo(getTransport, []);
  const [state, setState] = useState<RunState>(transport.getState());
  useEffect(() => transport.subscribe(setState), [transport]);
  return { state, transport };
}
