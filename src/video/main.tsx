// Reproductor del video y modo de renderizado por fotograma (?render=1).
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Composition } from './Composition';
import { buildFacts } from './facts';
import { LOGO_PATH } from './parts';
import { SHOT_URLS } from './Scenes';
import { DURATION_SEC, FPS, TOTAL_FRAMES, toSrt } from './timeline';
import './video.css';

declare global {
  interface Window {
    __setFrame?: (n: number) => Promise<void>;
    __video?: { fps: number; totalFrames: number; srt: string; logo: boolean };
    __videoReady?: boolean;
  }
}

const RENDER = new URLSearchParams(window.location.search).has('render');
/** Locución TTS (la genera scripts/voiceover.py mix --audio-out). */
const VOICE_URL = '/audio/pay-mex-voz.m4a';

async function logoExists(): Promise<boolean> {
  try {
    const res = await fetch(LOGO_PATH, { method: 'HEAD' });
    return res.ok && (res.headers.get('content-type') ?? '').includes('svg');
  } catch {
    return false;
  }
}

async function preload(urls: string[]): Promise<void> {
  await Promise.all(urls.map((u) => { const img = new Image(); img.src = u; return img.decode().catch(() => undefined); }));
  await document.fonts.ready;
}

function App() {
  const facts = useMemo(buildFacts, []);
  const [frame, setFrame] = useState(0);
  const [logo, setLogo] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [scale, setScale] = useState(1);
  const startRef = useRef<{ at: number; frame: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const hasLogo = await logoExists();
      await preload(hasLogo ? [...SHOT_URLS, LOGO_PATH] : SHOT_URLS);
      if (!alive) return;
      setLogo(hasLogo);
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready || !RENDER) return;
    window.__setFrame = (n: number) => new Promise((resolve) => { flushSync(() => setFrame(n)); requestAnimationFrame(() => resolve()); });
    window.__video = { fps: FPS, totalFrames: TOTAL_FRAMES, srt: toSrt(), logo };
    window.__videoReady = true;
  }, [ready, logo]);

  useEffect(() => {
    if (RENDER) return;
    const fit = () => setScale(Math.min(window.innerWidth / 1920, (window.innerHeight - 64) / 1080));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = frame / FPS;
      audio.play().catch(() => undefined); // sin audio, el reloj del navegador sigue mandando
    }
    let raf = 0;
    const tick = (now: number) => {
      if (!startRef.current) startRef.current = { at: now, frame };
      // El audio es el reloj maestro cuando está sonando: así voz y subtítulos no se desfasan.
      const next = audio && !audio.paused
        ? Math.floor(audio.currentTime * FPS)
        : startRef.current.frame + Math.floor(((now - startRef.current.at) / 1000) * FPS);
      if (next >= TOTAL_FRAMES) { setFrame(TOTAL_FRAMES - 1); setPlaying(false); return; }
      setFrame(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); startRef.current = null; audio?.pause(); };
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <p className="loading" role="status">Cargando video…</p>;
  if (RENDER) return <Composition frame={frame} facts={facts} logo={logo} />;
  const sec = frame / FPS;
  return (
    <div className="player">
      <div className="viewport" style={{ width: 1920 * scale, height: 1080 * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}><Composition frame={frame} facts={facts} logo={logo} /></div>
      </div>
      <div className="controls">
        <button type="button" onClick={() => { if (frame >= TOTAL_FRAMES - 1) setFrame(0); setPlaying((p) => !p); }}>{playing ? '❚❚ Pausa' : '▶ Reproducir'}</button>
        <input type="range" aria-label="Posición" min={0} max={TOTAL_FRAMES - 1} value={frame} onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }} />
        <span className="time">{sec.toFixed(1)} / {DURATION_SEC.toFixed(1)} s</span>
        <span className="note">Voz en off TTS (Piper, es-MX). {logo ? '' : 'Logotipo original pendiente (/brand/paymex-logo.svg).'}</span>
        <audio ref={audioRef} src={VOICE_URL} preload="auto" />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
