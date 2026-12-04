import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { BrainScene, type ViewName } from '../brain/BrainScene';
import type { AgentStatus } from '../engine/types';

export interface BrainHandle {
  setView: (v: ViewName) => void;
  reset: () => void;
  focus: (id: string) => void;
  setAutoRotate: (on: boolean) => void;
  zoom: (factor: number) => void;
}

interface BrainCanvasProps {
  statuses: Record<string, AgentStatus>;
  selected: string | null;
  highlight: string[];
  labels: boolean;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null, x: number, y: number) => void;
  onAutoRotateChange: (on: boolean) => void;
  onDoubleTap: () => void;
}

export const BrainCanvas = forwardRef<BrainHandle, BrainCanvasProps>(function BrainCanvas(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BrainScene | null>(null);
  const cbs = useRef(props);
  cbs.current = props;

  useEffect(() => {
    if (!host.current) return undefined;
    let s: BrainScene | null = null;
    try {
      s = new BrainScene(host.current, {
        onSelect: (id) => cbs.current.onSelect(id),
        onHover: (id, x, y) => cbs.current.onHover(id, x, y),
        onAutoRotateChange: (on) => cbs.current.onAutoRotateChange(on),
        onDoubleTap: () => cbs.current.onDoubleTap(),
      });
      scene.current = s;
    } catch (err: unknown) {
      host.current.innerHTML = `<div class="webgl-error">WebGL no disponible en este navegador: ${err instanceof Error ? err.message : 'error desconocido'}. Usa el catálogo de agentes.</div>`;
    }
    return () => {
      s?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.setStatuses(props.statuses), [props.statuses]);
  useEffect(() => scene.current?.setSelection(props.selected, props.highlight), [props.selected, props.highlight]);
  useEffect(() => scene.current?.setLabels(props.labels), [props.labels]);

  useImperativeHandle(ref, () => ({
    setView: (v) => scene.current?.setView(v),
    reset: () => scene.current?.reset(),
    focus: (id) => scene.current?.focusAgent(id),
    setAutoRotate: (on) => scene.current?.setAutoRotate(on),
    zoom: (f) => scene.current?.zoom(f),
  }));

  return <div ref={host} className="brain-host" aria-label="Cerebro neuronal 3D interactivo: arrastra para rotar, rueda o pellizco para zoom, doble clic para vista inicial" role="application" />;
});
