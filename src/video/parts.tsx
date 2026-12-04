// Piezas reutilizables del video: logotipo, capturas reales con movimiento de cámara,
// teléfono, tarjetas y etiquetas DEMO.
import type { CSSProperties, ReactNode } from 'react';
import { tween } from './anim';

/** Ruta donde va el SVG original del logotipo. El video nunca dibuja un isotipo propio. */
export const LOGO_PATH = '/brand/paymex-logo.svg';

export function LogoSlot({ available, height, light = false }: { available: boolean; height: number; light?: boolean }) {
  if (available) return <img src={LOGO_PATH} alt="PAY MEX" style={{ height }} className="logo-img" />;
  // Sin el SVG original se muestra solo el nombre en texto, igual que el encabezado de la app.
  return (
    <span className={`wordmark${light ? ' light' : ''}`} style={{ fontSize: height * 0.5 }}>
      <b>PAY MEX</b>
      <small>LIVING NEURAL BRAIN</small>
    </span>
  );
}

export interface ShotProps {
  src: string;
  t: number;
  /** Ventana de la toma en segundos dentro de la escena. */
  t0: number;
  t1: number;
  box: { x: number; y: number; w: number; h: number };
  /** Zoom inicial y final; origen del zoom en porcentaje. */
  zoom?: [number, number];
  origin?: string;
  label?: string;
}

/** Captura real de la app dentro de un marco, con zoom lento (Ken Burns). */
export function Shot({ src, t, t0, t1, box, zoom = [1, 1.12], origin = '50% 50%', label }: ShotProps) {
  const appear = Math.min(tween(t, t0, t0 + 0.6), 1 - tween(t, t1 - 0.5, t1));
  if (appear <= 0) return null;
  const z = tween(t, t0, t1, zoom[0], zoom[1], (p) => p);
  const style: CSSProperties = { left: box.x, top: box.y + (1 - appear) * 40, width: box.w, height: box.h, opacity: appear };
  return (
    <figure className="shot" style={style}>
      <img src={src} alt="" style={{ transform: `scale(${z})`, transformOrigin: origin }} />
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}

export function Card({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return <div className={`vcard ${className}`} style={style}>{children}</div>;
}

export function Appear({ t, at, children, from = 30, style, className = '' }: { t: number; at: number; children: ReactNode; from?: number; style?: CSSProperties; className?: string }) {
  const k = tween(t, at, at + 0.5);
  if (k <= 0) return null;
  return <div className={`appear ${className}`} style={{ ...style, opacity: k, transform: `translateY(${(1 - k) * from}px)` }}>{children}</div>;
}

export function DemoTag({ text = 'DEMO' }: { text?: string }) {
  return <span className="demo-tag">{text}</span>;
}

/** Teléfono blanco y verde esmeralda (vista de usuario final). */
export function Phone({ children, style, title }: { children: ReactNode; style: CSSProperties; title: string }) {
  return (
    <div className="vphone" style={style}>
      <div className="vphone-notch" />
      <div className="vphone-status"><span>9:41</span><DemoTag /><span>5G</span></div>
      <div className="vphone-title">{title}</div>
      <div className="vphone-body">{children}</div>
    </div>
  );
}

export const mxn = (n: number, digits = 0): string => `$${n.toLocaleString('es-MX', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
