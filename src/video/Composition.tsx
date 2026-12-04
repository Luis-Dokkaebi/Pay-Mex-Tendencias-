// Composición completa: elige la escena del fotograma y dibuja las capas fijas
// (logotipo, etiqueta DEMO, título de escena, subtítulos y barra de progreso).
import type { ComponentType } from 'react';
import { tween } from './anim';
import type { VideoFacts } from './facts';
import { LogoSlot } from './parts';
import { Closing, Customs, Detection, Hook, Learning, Sourcing, type SceneProps } from './Scenes';
import { captionAt, DURATION_SEC, FPS, sceneAt, type SceneId } from './timeline';

const SCENE_VIEW: Record<SceneId, ComponentType<SceneProps>> = {
  gancho: Hook, deteccion: Detection, proveedores: Sourcing, aduana: Customs, aprendizaje: Learning, cierre: Closing,
};

const FADE_SEC = 0.45;

export function Composition({ frame, facts, logo }: { frame: number; facts: VideoFacts; logo: boolean }) {
  const sec = frame / FPS;
  const scene = sceneAt(sec);
  const t = sec - scene.start;
  const d = scene.end - scene.start;
  const fade = Math.min(tween(t, 0, FADE_SEC), 1 - tween(t, d - FADE_SEC, d));
  const View = SCENE_VIEW[scene.id];
  const caption = captionAt(sec);
  const isClosing = scene.id === 'cierre';
  return (
    <div className={`video-stage${isClosing ? ' light' : ''}`}>
      <div className="scene" style={{ opacity: scene.id === 'gancho' && t < FADE_SEC ? 1 : fade }}>
        <View t={t} d={d} f={facts} logo={logo} />
      </div>
      {!isClosing && <div className="corner-logo"><LogoSlot available={logo} height={44} /></div>}
      <div className="corner-demo">Interfaz real · datos DEMO</div>
      {!isClosing && (
        <div className="scene-title" style={{ opacity: Math.min(1, tween(t, 0.2, 0.8)) }}>
          <b>{scene.title}</b><span>{scene.layers}</span>
        </div>
      )}
      {caption && <div className="caption"><span>{caption}</span></div>}
      <div className="progress"><i style={{ width: `${(sec / DURATION_SEC) * 100}%` }} /></div>
    </div>
  );
}
