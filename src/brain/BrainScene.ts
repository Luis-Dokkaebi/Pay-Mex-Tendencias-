// Escena three.js del cerebro vivo: nodos de agentes, vínculos dirigidos con pulsos,
// rotación libre 360° en 3 ejes (TrackballControls), zoom, vistas y enfoque por nodo.
import * as THREE from 'three';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { AGENTS, EDGES, EDGE_TYPE_META, LAYERS, type Edge } from '../data/agents';
import { STATUS_COLOR, type AgentStatus } from '../engine/types';
import { seededRng } from '../engine/driver';
import { agentPosition, buildBrainCloud, buildFibers } from './geometry';

export type ViewName = 'initial' | 'front' | 'lateral' | 'top';

export interface BrainCallbacks {
  onHover: (agentId: string | null, x: number, y: number) => void;
  onSelect: (agentId: string | null) => void;
  onAutoRotateChange: (on: boolean) => void;
  onDoubleTap: () => void;
}

interface NodeObj {
  id: string;
  group: THREE.Group;
  core: THREE.Mesh;
  glow: THREE.Sprite;
  ring: THREE.Sprite;
  hit: THREE.Mesh;
  label: CSS2DObject;
  color: THREE.Color;
}

interface EdgeObj {
  edge: Edge;
  curve: THREE.QuadraticBezierCurve3;
  line: Line2;
  material: LineMaterial;
}

interface Tween {
  t: number;
  dur: number;
  fromDir: THREE.Vector3;
  rot: THREE.Quaternion;
  fromDist: number;
  toDist: number;
  fromUp: THREE.Vector3;
  toUp: THREE.Vector3;
  fromRoot: THREE.Quaternion;
  toRoot: THREE.Quaternion;
}

const PULSES_PER_EDGE = 2;
const AUTO_ROTATE_SPEED = 0.32;

function radialTexture(inner: string, ring = false): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  if (ring) {
    g.strokeStyle = inner;
    g.lineWidth = 7;
    g.shadowColor = inner;
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(64, 64, 44, 0, Math.PI * 2);
    g.stroke();
  } else {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const POINT_VERT = /* glsl */ `
  attribute float aSize; attribute float aPhase; attribute vec3 aColor;
  uniform float uTime; uniform float uPixelRatio;
  varying vec3 vColor; varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.55 + 0.45 * sin(uTime * 1.6 + aPhase);
    gl_PointSize = aSize * uPixelRatio * (0.75 + 0.45 * tw) * (2.2 / -mv.z);
    vColor = aColor; vAlpha = 0.35 + 0.65 * tw;
  }`;
const POINT_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor * (0.5 + 1.1 * core * core), core * vAlpha);
  }`;

export class BrainScene {
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: TrackballControls;
  private root = new THREE.Group();
  private nodes = new Map<string, NodeObj>();
  private edges: EdgeObj[] = [];
  private pulseGeom = new THREE.BufferGeometry();
  private pulsePhase: number[] = [];
  private pointMat: THREE.ShaderMaterial;
  private sparkGeom = new THREE.BufferGeometry();
  private sparkSegs: Float32Array;
  private sparkState: { seg: number; t: number; speed: number }[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-9, -9);
  private pointerDirty = false;
  private hovered: string | null = null;
  private selected: string | null = null;
  private highlight = new Set<string>();
  private statuses: Record<string, AgentStatus> = {};
  private autoRotate = true;
  private showLabels = true;
  private tween: Tween | null = null;
  private clock = new THREE.Timer();
  private raf = 0;
  private downAt = { x: 0, y: 0, t: 0 };
  private lastTap = { x: 0, y: 0, t: 0 };
  private resizeObs: ResizeObserver;
  private disposed = false;
  private glowTex = radialTexture('#fff');
  private ringTex = radialTexture('#ffffff', true);

  constructor(private container: HTMLElement, private cb: BrainCallbacks) {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.className = 'brain-canvas';
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(w, h);
    this.labelRenderer.domElement.className = 'brain-labels';
    container.appendChild(this.labelRenderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.05, 120);
    this.camera.position.copy(this.viewPosition('initial'));
    this.scene.add(this.root);
    this.scene.fog = new THREE.FogExp2(0x030712, 0.045);

    this.controls = new TrackballControls(this.camera, this.renderer.domElement);
    this.controls.rotateSpeed = 3.2;
    this.controls.zoomSpeed = 1.1;
    this.controls.noPan = true;
    this.controls.minDistance = 1.4;
    this.controls.maxDistance = 11;
    this.controls.dynamicDampingFactor = 0.14;
    this.controls.addEventListener('start', () => this.setAutoRotate(false));

    this.pointMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: this.renderer.getPixelRatio() } },
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const rng = seededRng(7);
    this.buildEnvironment(rng);
    this.buildBrain(rng);
    this.buildNodes();
    this.buildEdges();
    this.sparkSegs = this.buildSparks(rng);

    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('dblclick', this.onDblClick);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.loop();
  }

  // ---------- construcción ----------
  private buildEnvironment(rng: () => number): void {
    // Campo de estrellas / partículas lejanas
    const n = 2200;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const phase = new Float32Array(n);
    const pal = ['#00e5ff', '#7c4dff', '#ff2fa8', '#ffb020', '#2f7bff'].map((x) => new THREE.Color(x));
    for (let i = 0; i < n; i += 1) {
      const r = 5 + rng() * 14;
      const a = rng() * Math.PI * 2;
      const y = (rng() - 0.5) * 12;
      pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
      const cc = pal[Math.floor(rng() * pal.length)];
      col.set([cc.r, cc.g, cc.b], i * 3);
      size[i] = 6 + rng() * 14;
      phase[i] = rng() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.scene.add(new THREE.Points(g, this.pointMat));

    // Haces de luz radiales en el piso (flujo de datos)
    const lines: number[] = [];
    const lcol: number[] = [];
    for (let i = 0; i < 140; i += 1) {
      const a = rng() * Math.PI * 2;
      const r0 = 0.3 + rng() * 0.6;
      const r1 = 6 + rng() * 8;
      lines.push(Math.cos(a) * r0, -1.55, Math.sin(a) * r0, Math.cos(a) * r1, -1.55, Math.sin(a) * r1);
      const cc = pal[Math.floor(rng() * pal.length)];
      lcol.push(cc.r, cc.g, cc.b, 0, 0, 0);
    }
    // Columnas verticales de luz
    for (let i = 0; i < 46; i += 1) {
      const a = rng() * Math.PI * 2;
      const r = 3.5 + rng() * 6;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      lines.push(x, -1.55, z, x, 2 + rng() * 5, z);
      const cc = pal[Math.floor(rng() * pal.length)];
      lcol.push(cc.r, cc.g, cc.b, 0, 0, 0);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    lg.setAttribute('color', new THREE.Float32BufferAttribute(lcol, 3));
    this.scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));

    // Pedestal luminoso bajo el cerebro
    const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0x22d3ee, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.scale.set(3.2, 0.5, 1);
    disc.position.set(0, -1.5, -0.2);
    this.scene.add(disc);
  }

  private buildBrain(rng: () => number): void {
    const cloud = buildBrainCloud(7500, rng);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cloud.positions, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(cloud.colors, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(cloud.sizes, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(cloud.phases, 1));
    this.root.add(new THREE.Points(g, this.pointMat));

    const fib = buildFibers(cloud.hubs, 0.32, 3);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fib.positions, 3));
    fg.setAttribute('color', new THREE.BufferAttribute(fib.colors, 3));
    this.root.add(new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.fiberPositions = fib.positions;
  }

  private fiberPositions: Float32Array = new Float32Array(0);

  private buildSparks(rng: () => number): Float32Array {
    const segs = this.fiberPositions;
    const nSeg = segs.length / 6;
    const n = Math.min(160, nSeg);
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3).fill(1);
    const size = new Float32Array(n).fill(16);
    const phase = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      this.sparkState.push({ seg: Math.floor(rng() * nSeg), t: rng(), speed: 0.4 + rng() * 1.2 });
      phase[i] = rng() * 6.28;
    }
    this.sparkGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkGeom.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.sparkGeom.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.sparkGeom.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.root.add(new THREE.Points(this.sparkGeom, this.pointMat));
    return segs;
  }

  private buildNodes(): void {
    const byLayer = new Map<string, string[]>();
    AGENTS.forEach((a) => byLayer.set(a.layer, [...(byLayer.get(a.layer) ?? []), a.id]));
    AGENTS.forEach((a) => {
      const list = byLayer.get(a.layer)!;
      const pos = agentPosition(a.layer, list.indexOf(a.id), list.length);
      const color = new THREE.Color(LAYERS[a.layer].color);
      const isCore = a.layer === 'CORE';
      const group = new THREE.Group();
      group.position.copy(pos);
      const core = new THREE.Mesh(new THREE.SphereGeometry(isCore ? 0.075 : 0.034, 20, 20), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.4) }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(isCore ? 0.7 : 0.28);
      const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ringTex, color: 0x64748b, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.scale.setScalar(isCore ? 0.32 : 0.16);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(isCore ? 0.13 : 0.085, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.userData.agentId = a.id;
      const div = document.createElement('div');
      div.className = `node-label${isCore ? ' core' : ''}`;
      div.textContent = isCore ? 'AG-00 ORCHESTRATOR' : a.id;
      div.style.setProperty('--c', LAYERS[a.layer].color);
      const label = new CSS2DObject(div);
      label.position.set(0, isCore ? 0.16 : 0.075, 0);
      group.add(core, glow, ring, hit, label);
      this.root.add(group);
      this.nodes.set(a.id, { id: a.id, group, core, glow, ring, hit, label, color });
    });
  }

  private buildEdges(): void {
    const pulsePos: number[] = [];
    const pulseCol: number[] = [];
    const pulseSize: number[] = [];
    const pulsePhaseAttr: number[] = [];
    EDGES.forEach((edge, i) => {
      const a = this.nodes.get(edge.from)!.group.position;
      const b = this.nodes.get(edge.to)!.group.position;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const touchesCore = edge.from === 'AG-00' || edge.to === 'AG-00';
      const ctrl = touchesCore ? mid.clone().add(new THREE.Vector3(0, 0.18, 0)) : mid.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.08, 0));
      const curve = new THREE.QuadraticBezierCurve3(a.clone(), ctrl, b.clone());
      const pts = curve.getPoints(28);
      const geom = new LineGeometry();
      geom.setPositions(pts.flatMap((p) => [p.x, p.y, p.z]));
      const meta = EDGE_TYPE_META[edge.type];
      const material = new LineMaterial({
        color: new THREE.Color(meta.color).getHex(),
        linewidth: 1.6,
        transparent: true,
        opacity: 0.38,
        dashed: meta.dashed,
        dashSize: 0.05,
        gapSize: 0.035,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      material.resolution.set(this.container.clientWidth || 800, this.container.clientHeight || 600);
      const line = new Line2(geom, material);
      line.computeLineDistances();
      this.root.add(line);
      this.edges.push({ edge, curve, line, material });
      const c = new THREE.Color(meta.color);
      for (let k = 0; k < PULSES_PER_EDGE; k += 1) {
        pulsePos.push(a.x, a.y, a.z);
        pulseCol.push(c.r, c.g, c.b);
        pulseSize.push(20);
        pulsePhaseAttr.push(i * 1.7 + k);
        this.pulsePhase.push((k / PULSES_PER_EDGE + i * 0.137) % 1);
      }
    });
    this.pulseGeom.setAttribute('position', new THREE.Float32BufferAttribute(pulsePos, 3));
    this.pulseGeom.setAttribute('aColor', new THREE.Float32BufferAttribute(pulseCol, 3));
    this.pulseGeom.setAttribute('aSize', new THREE.Float32BufferAttribute(pulseSize, 1));
    this.pulseGeom.setAttribute('aPhase', new THREE.Float32BufferAttribute(pulsePhaseAttr, 1));
    this.root.add(new THREE.Points(this.pulseGeom, this.pointMat));
  }

  // ---------- API pública ----------
  setStatuses(statuses: Record<string, AgentStatus>): void {
    this.statuses = statuses;
  }

  setSelection(selected: string | null, highlight: string[] = []): void {
    this.selected = selected;
    this.highlight = new Set(highlight);
    this.nodes.forEach((n) => n.label.element.classList.toggle('sel', n.id === selected));
  }

  setLabels(on: boolean): void {
    this.showLabels = on;
    this.labelRenderer.domElement.style.display = on ? '' : 'none';
  }

  setAutoRotate(on: boolean): void {
    if (this.autoRotate === on) return;
    this.autoRotate = on;
    this.cb.onAutoRotateChange(on);
  }

  isAutoRotate(): boolean {
    return this.autoRotate;
  }

  private viewDistance(): number {
    const aspect = this.camera ? this.camera.aspect : 1.6;
    return aspect < 0.8 ? 7.2 : aspect < 1.2 ? 5.6 : 4.5;
  }

  private viewPosition(view: ViewName): THREE.Vector3 {
    const d = this.viewDistance();
    switch (view) {
      case 'front':
        return new THREE.Vector3(0, 0.15, 1).normalize().multiplyScalar(d);
      case 'lateral':
        return new THREE.Vector3(1, 0.05, 0).normalize().multiplyScalar(d);
      case 'top':
        return new THREE.Vector3(0, 1, 0.001).normalize().multiplyScalar(d);
      default:
        return new THREE.Vector3(3.6, 0.7, 1.0).normalize().multiplyScalar(d);
    }
  }

  setView(view: ViewName): void {
    this.setAutoRotate(false);
    const up = view === 'top' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    this.flyTo(this.viewPosition(view), up, new THREE.Quaternion());
  }

  /** Centrar: vuelve a la vista inicial y reinicia la rotación del cerebro. */
  reset(): void {
    this.setView('initial');
  }

  /** Orienta la cámara hacia el nodo seleccionado. */
  focusAgent(id: string): void {
    const n = this.nodes.get(id);
    if (!n) return;
    this.setAutoRotate(false);
    const world = n.group.getWorldPosition(new THREE.Vector3());
    const dir = world.lengthSq() < 0.05 ? this.camera.position.clone().normalize() : world.clone().normalize();
    const dist = this.viewDistance() * (id === 'AG-00' ? 0.8 : 0.6);
    this.flyTo(dir.multiplyScalar(dist), this.camera.up.clone(), this.root.quaternion.clone());
  }

  zoom(factor: number): void {
    this.setAutoRotate(false);
    const d = THREE.MathUtils.clamp(this.camera.position.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    this.flyTo(this.camera.position.clone().setLength(d), this.camera.up.clone(), this.root.quaternion.clone(), 0.35);
  }

  /** Captura PNG del lienzo (para el informe de capturas). */
  snapshot(): string {
    return this.renderer.domElement.toDataURL('image/png');
  }

  private flyTo(toPos: THREE.Vector3, toUp: THREE.Vector3, toRoot: THREE.Quaternion, dur = 0.9): void {
    const fromDir = this.camera.position.clone().normalize();
    const toDir = toPos.clone().normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(fromDir, toDir);
    if (fromDir.dot(toDir) < -0.999) rot.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    this.tween = {
      t: 0,
      dur,
      fromDir,
      rot,
      fromDist: this.camera.position.length(),
      toDist: toPos.length(),
      fromUp: this.camera.up.clone(),
      toUp: toUp.clone().normalize(),
      fromRoot: this.root.quaternion.clone(),
      toRoot,
    };
    this.controls.enabled = false;
  }

  // ---------- eventos ----------
  private toNdc(e: PointerEvent | MouseEvent): void {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    this.toNdc(e);
    this.pointerDirty = true;
    this.lastClient = { x: e.clientX, y: e.clientY };
  };

  private lastClient = { x: 0, y: 0 };

  private onPointerLeave = (): void => {
    this.pointer.set(-9, -9);
    if (this.hovered) {
      this.hovered = null;
      this.cb.onHover(null, 0, 0);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y);
    const now = performance.now();
    if (moved > 7 || now - this.downAt.t > 450) return;
    // doble toque (táctil) → vista inicial
    if (e.pointerType !== 'mouse' && now - this.lastTap.t < 320 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 30) {
      this.lastTap = { x: 0, y: 0, t: 0 };
      this.cb.onDoubleTap();
      return;
    }
    this.lastTap = { x: e.clientX, y: e.clientY, t: now };
    this.toNdc(e);
    const id = this.pick();
    this.cb.onSelect(id);
  };

  private onDblClick = (): void => this.cb.onDoubleTap();

  private pick(): string | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects([...this.nodes.values()].map((n) => n.hit), false);
    return hits.length ? (hits[0].object.userData.agentId as string) : null;
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    this.edges.forEach((e) => e.material.resolution.set(w, h));
    this.controls.handleResize();
  }

  // ---------- bucle ----------
  private related(edge: Edge): boolean {
    if (this.selected && (edge.from === this.selected || edge.to === this.selected)) return true;
    return this.highlight.size > 0 && (this.highlight.has(edge.from) || this.highlight.has(edge.to));
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const time = this.clock.getElapsed();
    this.pointMat.uniforms.uTime.value = time;

    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const k = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
      const q = new THREE.Quaternion().slerp(tw.rot, k);
      const dir = tw.fromDir.clone().applyQuaternion(q);
      this.camera.position.copy(dir.multiplyScalar(THREE.MathUtils.lerp(tw.fromDist, tw.toDist, k)));
      this.camera.up.copy(tw.fromUp.clone().lerp(tw.toUp, k).normalize());
      this.camera.lookAt(0, 0, 0);
      this.root.quaternion.slerpQuaternions(tw.fromRoot, tw.toRoot, k);
      if (tw.t >= 1) {
        this.tween = null;
        this.controls.enabled = true;
      }
    } else {
      if (this.autoRotate) this.root.rotation.y += dt * AUTO_ROTATE_SPEED;
      this.controls.update();
    }

    this.updateNodes(time);
    this.updateEdges(dt);
    this.updateSparks(dt);
    this.updateHover();
    this.renderer.render(this.scene, this.camera);
    if (this.showLabels) this.labelRenderer.render(this.scene, this.camera);
  };

  private updateNodes(time: number): void {
    const focusMode = !!this.selected || this.highlight.size > 0;
    const neighbors = new Set<string>();
    if (this.selected) {
      neighbors.add(this.selected);
      EDGES.forEach((e) => {
        if (e.from === this.selected) neighbors.add(e.to);
        if (e.to === this.selected) neighbors.add(e.from);
      });
    }
    this.highlight.forEach((h) => neighbors.add(h));
    this.nodes.forEach((n) => {
      const st = this.statuses[n.id] ?? 'idle';
      const ringMat = n.ring.material as THREE.SpriteMaterial;
      ringMat.color.set(STATUS_COLOR[st]);
      const base = n.id === 'AG-00' ? 0.32 : 0.16;
      const pulse = st === 'running' ? 1 + 0.35 * Math.sin(time * 6 + n.id.length) : st === 'awaiting_approval' ? 1 + 0.25 * Math.sign(Math.sin(time * 4)) : 1;
      n.ring.scale.setScalar(base * pulse * (n.id === this.selected ? 1.5 : 1));
      ringMat.opacity = st === 'idle' ? 0.12 : 0.95;
      const dim = focusMode && !neighbors.has(n.id);
      const glowMat = n.glow.material as THREE.SpriteMaterial;
      glowMat.opacity = dim ? 0.18 : n.id === this.hovered || n.id === this.selected ? 1 : 0.8;
      const gs = (n.id === 'AG-00' ? 0.7 : 0.28) * (n.id === this.selected ? 1.8 : n.id === this.hovered ? 1.4 : 1) * (st === 'running' ? 1 + 0.15 * Math.sin(time * 8) : 1);
      n.glow.scale.setScalar(gs);
      n.label.element.classList.toggle('dim', dim);
    });
  }

  private updateEdges(dt: number): void {
    const pos = this.pulseGeom.getAttribute('position') as THREE.BufferAttribute;
    const size = this.pulseGeom.getAttribute('aSize') as THREE.BufferAttribute;
    const focusMode = !!this.selected || this.highlight.size > 0;
    this.edges.forEach((eo, i) => {
      const rel = this.related(eo.edge);
      const src = this.statuses[eo.edge.from] ?? 'idle';
      const dst = this.statuses[eo.edge.to] ?? 'idle';
      const active = src === 'running' || (src === 'done' && (dst === 'running' || dst === 'queued'));
      eo.material.opacity = focusMode ? (rel ? 0.95 : 0.04) : active ? 0.75 : 0.3;
      eo.material.linewidth = rel ? 3.2 : active ? 2.2 : 1.4;
      const speed = (active ? 0.55 : 0.16) * (rel ? 1.4 : 1);
      for (let k = 0; k < PULSES_PER_EDGE; k += 1) {
        const idx = i * PULSES_PER_EDGE + k;
        this.pulsePhase[idx] = (this.pulsePhase[idx] + dt * speed) % 1;
        const p = eo.curve.getPoint(this.pulsePhase[idx]); // origen → destino (dirección del flujo)
        pos.setXYZ(idx, p.x, p.y, p.z);
        size.setX(idx, focusMode ? (rel ? 34 : 0) : active ? 30 : 13);
      }
    });
    pos.needsUpdate = true;
    size.needsUpdate = true;
  }

  private updateSparks(dt: number): void {
    const segs = this.sparkSegs;
    const nSeg = segs.length / 6;
    if (!nSeg) return;
    const pos = this.sparkGeom.getAttribute('position') as THREE.BufferAttribute;
    this.sparkState.forEach((s, i) => {
      s.t += dt * s.speed;
      if (s.t >= 1) {
        s.t = 0;
        s.seg = (s.seg * 7 + 13 + i) % nSeg;
      }
      const o = s.seg * 6;
      pos.setXYZ(i, segs[o] + (segs[o + 3] - segs[o]) * s.t, segs[o + 1] + (segs[o + 4] - segs[o + 1]) * s.t, segs[o + 2] + (segs[o + 5] - segs[o + 2]) * s.t);
    });
    pos.needsUpdate = true;
  }

  private updateHover(): void {
    if (!this.pointerDirty) return;
    this.pointerDirty = false;
    const id = this.pick();
    if (id !== this.hovered) {
      this.hovered = id;
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    }
    const r = this.container.getBoundingClientRect();
    this.cb.onHover(id, this.lastClient.x - r.left, this.lastClient.y - r.top);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('dblclick', this.onDblClick);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.renderer.dispose();
    el.remove();
    this.labelRenderer.domElement.remove();
  }
}
