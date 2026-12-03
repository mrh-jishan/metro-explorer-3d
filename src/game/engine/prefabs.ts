import * as THREE from 'three';
import type { PropDef } from '../types';

/**
 * Detailed props for game locations: ATMs, ticket machines, escalators,
 * immigration booths, e-gates, baggage carousels, queue lanes, kiosks,
 * screens, benches, plants and trolleys. Each prop returns its meshes, solid
 * boxes for physics (world space), floor holes it needs, and optional per-frame
 * animation and conveyors (escalator steps that carry the player).
 * Local frame: front faces +z, origin on the floor.
 */
export interface Solid { center: THREE.Vector3; size: THREE.Vector3; rotY: number }
export interface Ramp { center: THREE.Vector3; size: THREE.Vector3; rotY: number; pitch: number }
export interface Conveyor { x: number; z: number; halfW: number; halfL: number; rotY: number; vx: number; vz: number }
export interface Built {
  group: THREE.Group;
  solids: Solid[];
  ramps: Ramp[];
  holes: { x: number; z: number; w: number; d: number }[];
  conveyors: Conveyor[];
  /** Zones created by the prop (e.g. the bottom of an escalator). */
  zones: { id: string; at: [number, number]; size: [number, number]; to?: { location: string; spawn: string } }[];
  update?(dt: number): void;
  /** A lane barrier that opens (e-gates): its collider is toggled by the engine. */
  barrier?: { solid: Solid; at: { x: number; z: number }; set(open: boolean): void };
  /** Live controls for trains: window scenery speed, door displays. */
  handle?: { kind: string; set(v: { speed?: number; tunnel?: boolean; lines?: string[] }): void };
}

const mats = new Map<string, THREE.Material>();
function lam(color: number, extra: THREE.MeshLambertMaterialParameters = {}) {
  const k = `l${color}-${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, ...extra }); mats.set(k, m); }
  return m;
}
function basic(color: number, extra: THREE.MeshBasicMaterialParameters = {}) {
  const k = `b${color}-${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, ...extra }); mats.set(k, m); }
  return m;
}
const glass = () => lam(0xbfe3ef, { transparent: true, opacity: 0.35, depthWrite: false });

/** Canvas texture helper: draw with a 2D context. */
function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Helper that collects meshes and solids in a prop's local frame, then places them. */
class Kit {
  group = new THREE.Group();
  solids: { c: THREE.Vector3; s: THREE.Vector3 }[] = [];
  box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, solid = false, shadow = true): THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]> {
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow && h > 0.2;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    if (solid) this.solids.push({ c: new THREE.Vector3(x, y, z), s: new THREE.Vector3(w, h, d) });
    return mesh;
  }
  add(o: THREE.Object3D) { this.group.add(o); return o; }
  /** Finish: place at (x, z) with rotation, convert solids to world space. */
  done(p: PropDef, extra: Partial<Built> = {}): Built {
    const r = p.rotY ?? 0;
    this.group.position.set(p.at[0], 0, p.at[1]);
    this.group.rotation.y = r;
    const solids = this.solids.map(({ c, s }) => ({ center: c.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(new THREE.Vector3(p.at[0], 0, p.at[1])), size: s, rotY: r }));
    return { group: this.group, solids, ramps: [], holes: [], conveyors: [], zones: [], ...extra };
  }
}

// ---------------------------------------------------------------- ATM

function atm(p: PropDef): Built {
  const k = new Kit();
  const body = p.color ?? 0xf2f2f0, accent = p.accent ?? 0xf58220;
  const brand = p.text ?? 'ATM';
  k.box(0.9, 1.55, 0.7, 0, 0.775, 0, lam(body), true);
  // Brand header (lit) and side privacy shields.
  const header = canvasTex(512, 128, (x) => {
    x.fillStyle = hex(accent); x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#fff'; x.font = '800 64px system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText(brand, 24, 52, 470);
    if (p.sub) { x.font = '600 30px system-ui, sans-serif'; x.globalAlpha = 0.9; x.fillText(p.sub, 26, 102, 470); }
  });
  k.box(0.9, 0.3, 0.72, 0, 1.72, 0.0, lam(accent)).material = [lam(accent), lam(accent), lam(accent), lam(accent), new THREE.MeshBasicMaterial({ map: header }), lam(accent)];
  for (const sx of [-1, 1]) k.box(0.04, 0.55, 0.32, sx * 0.43, 1.32, 0.48, lam(0x9aa3a8));
  // Recessed fascia, screen with a live welcome page, keypad, slots.
  k.box(0.78, 0.7, 0.06, 0, 1.18, 0.37, lam(0x2b3136));
  const screen = canvasTex(512, 384, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, '#1d4ed8'); g.addColorStop(1, '#0b2a7a');
    x.fillStyle = g; x.fillRect(0, 0, 512, 384);
    x.fillStyle = '#fff'; x.font = '800 40px system-ui, sans-serif'; x.fillText(p.sub?.includes('ようこそ') ? 'ようこそ · Welcome' : 'Welcome', 28, 66);
    x.font = '600 24px system-ui, sans-serif'; x.fillText('Please insert your card', 28, 112);
    ['English', '日本語', '中文', '한국어'].forEach((t, i) => { x.fillStyle = '#ffffff'; x.fillRect(28 + (i % 2) * 236, 170 + Math.floor(i / 2) * 92, 216, 70); x.fillStyle = '#0b2a7a'; x.font = '700 28px system-ui, sans-serif'; x.fillText(t, 48 + (i % 2) * 236, 215 + Math.floor(i / 2) * 92); });
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), new THREE.MeshBasicMaterial({ map: screen }));
  scr.position.set(0, 1.3, 0.405);
  scr.rotation.x = -0.12;
  k.add(scr);
  // Keypad shelf (angled) with 12 keys + function keys.
  const shelf = k.box(0.6, 0.04, 0.22, 0, 0.98, 0.46, lam(0x3a4148));
  shelf.rotation.x = 0.35;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const key = k.box(0.05, 0.015, 0.035, -0.12 + c * 0.065, 1.0 + 0.0, 0.42 + r * 0.045, lam(0xd1d5db));
    key.rotation.x = 0.35; key.position.y = 1.0 - r * 0.015;
  }
  for (const [i, col] of [[0, 0xdc2626], [1, 0xf59e0b], [2, 0x16a34a]] as const) { const f = k.box(0.07, 0.015, 0.035, 0.12, 1.0 - i * 0.015, 0.42 + i * 0.045, lam(col)); f.rotation.x = 0.35; }
  // Card slot with green light, cash dispenser, receipt slot, camera.
  k.box(0.12, 0.03, 0.02, 0.24, 1.2, 0.405, lam(0x111111));
  k.box(0.03, 0.03, 0.02, 0.24, 1.24, 0.405, basic(0x22c55e));
  k.box(0.36, 0.05, 0.02, 0, 0.83, 0.405, lam(0x111111));
  k.box(0.1, 0.02, 0.02, 0.24, 1.1, 0.405, lam(0x111111));
  k.box(0.03, 0.03, 0.02, 0, 1.6, 0.405, lam(0x111111));
  return k.done(p);
}

// ---------------------------------------------------------------- ticket machine

function ticketMachine(p: PropDef): Built {
  const k = new Kit();
  const c = p.color ?? 0xe8edf2, accent = p.accent ?? 0x0f766e;
  k.box(1.1, 1.7, 0.8, 0, 0.85, 0, lam(c), true);
  k.box(1.1, 0.14, 0.82, 0, 1.77, 0, lam(accent));
  const screen = canvasTex(512, 384, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 512, 384);
    x.fillStyle = hex(accent); x.fillRect(0, 0, 512, 64);
    x.fillStyle = '#fff'; x.font = '800 32px system-ui, sans-serif'; x.fillText(p.text ?? 'Tickets', 20, 44);
    x.fillStyle = '#1d2a2f'; x.font = '700 24px system-ui, sans-serif';
    ['English', p.sub ?? 'IC card', 'Ticket', 'Charge'].forEach((t, i) => { x.fillStyle = '#e2e8f0'; x.fillRect(24 + (i % 2) * 240, 96 + Math.floor(i / 2) * 120, 220, 96); x.fillStyle = '#1d2a2f'; x.fillText(t, 44 + (i % 2) * 240, 152 + Math.floor(i / 2) * 120); });
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({ map: screen }));
  scr.position.set(-0.1, 1.2, 0.405);
  scr.rotation.x = -0.25;
  k.add(scr);
  k.box(0.18, 0.18, 0.02, 0.38, 1.25, 0.405, lam(0x1f2937));          // IC reader
  k.box(0.1, 0.1, 0.02, 0.38, 1.25, 0.415, basic(0x60a5fa));
  k.box(0.06, 0.02, 0.02, 0.38, 1.0, 0.405, lam(0x111111));           // coin slot
  k.box(0.16, 0.02, 0.02, 0.38, 0.92, 0.405, lam(0x111111));          // note slot
  k.box(0.5, 0.06, 0.03, 0, 0.55, 0.405, lam(0x111111));              // ticket / change tray
  return k.done(p);
}

// ---------------------------------------------------------------- escalator

function escalator(p: PropDef): Built {
  const L = p.length ?? 9, rise = p.rise ?? 4, W = p.width ?? 1.2;
  const down = (p.dir ?? 'down') === 'down';
  const k = new Kit();
  const r = p.rotY ?? 0;
  const pitch = Math.atan2(rise, L);
  const slopeLen = Math.hypot(L, rise);
  // Run goes from local z = -L/2 (top/start) to +L/2 (end). Down: y 0 → -rise. Up: 0 → +rise.
  const sign = down ? -1 : 1;
  const yAt = (z: number) => sign * rise * ((z + L / 2) / L);
  // Steps (instanced) moving along the slope.
  const n = Math.ceil(slopeLen / 0.4) + 6;
  const stepGeo = new THREE.BoxGeometry(W - 0.12, 0.2, 0.4);
  const steps = new THREE.InstancedMesh(stepGeo, lam(0x4b5563), n);
  k.add(steps);
  const m4 = new THREE.Matrix4();
  let phase = 0;
  const place = () => {
    for (let i = 0; i < n; i++) {
      const t = ((i * 0.4 + phase) % (n * 0.4)) - 1.2; // metres along, incl. flat landings
      const z = THREE.MathUtils.clamp(-L / 2 + t * Math.cos(pitch), -L / 2 - 0.8, L / 2 + 0.8);
      const y = z < -L / 2 ? 0 : z > L / 2 ? yAt(L / 2) : yAt(z);
      m4.makeTranslation(0, y - 0.1, z);
      steps.setMatrixAt(i, m4);
    }
    steps.instanceMatrix.needsUpdate = true;
  };
  place();
  // Balustrades: glass panels and black handrails along the slope, plus flat ends.
  const mid = new THREE.Vector3(0, yAt(0) + 0.55, 0);
  for (const sx of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, slopeLen), glass());
    g.position.set(sx * (W / 2 + 0.02), mid.y, 0);
    g.rotation.x = -sign * pitch;
    k.add(g);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, slopeLen + 1.6), lam(0x111111));
    rail.position.set(sx * (W / 2 + 0.02), mid.y + 0.46, 0);
    rail.rotation.x = -sign * pitch;
    k.add(rail);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, slopeLen + 1.6), lam(0xa8b0b6));
    skirt.position.set(sx * (W / 2 - 0.02), yAt(0) + 0.05, 0);
    skirt.rotation.x = -sign * pitch;
    k.add(skirt);
  }
  // Comb plates at both ends.
  k.box(W, 0.02, 0.5, 0, 0.01, -L / 2 - 0.9, lam(0xc9a227));
  k.box(W, 0.02, 0.5, 0, yAt(L / 2) + 0.01, L / 2 + 0.9, lam(0xc9a227));
  const world = (lx: number, lz: number) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(new THREE.Vector3(p.at[0], 0, p.at[1]));
  const extra: Partial<Built> = {
    update: (dt) => { phase = (phase + dt * 0.5 * 1) % (n * 0.4); place(); },
  };
  // Walls along the sides (solid) so you ride, not fall off.
  for (const sx of [-1, 1]) k.solids.push({ c: new THREE.Vector3(sx * (W / 2 + 0.12), yAt(0) + 0.6, 0), s: new THREE.Vector3(0.2, Math.abs(rise) + 2.4, L + 1.6) });
  const built = k.done(p, extra);
  // Ramp collider along the slope, the moving steps carry you at 0.5 m/s.
  const c = world(0, 0);
  built.ramps.push({ center: new THREE.Vector3(c.x, yAt(0) - 0.15, c.z), size: new THREE.Vector3(W, 0.3, slopeLen + 0.2), rotY: r, pitch: -sign * pitch });
  const dirW = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), r);
  built.conveyors.push({ x: c.x, z: c.z, halfW: W / 2, halfL: L / 2 + 0.6, rotY: r, vx: dirW.x * 0.5, vz: dirW.z * 0.5 });
  if (down) {
    // Hole in the floor over the run, pit walls, and a landing at the bottom.
    // The floor overlaps the first half metre of the ramp, so stepping on is a small drop, not a lip.
    const hc = world(0, 0.85);
    const ang = Math.abs(Math.sin(r)) > 0.7;
    built.holes.push({ x: hc.x, z: hc.z, w: ang ? L + 0.9 : W + 0.6, d: ang ? W + 0.6 : L + 0.9 });
    const pit = new THREE.Group();
    const pw = lam(0x6b7280);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, rise + 0.5, L + 1), pw); w.position.set(sx * (W / 2 + 0.3), -rise / 2, 0.3); pit.add(w); }
    const far = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, rise + 0.5, 0.1), pw); far.position.set(0, -rise / 2, L / 2 + 0.85); pit.add(far);
    const landing = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.1, 2), lam(0x9ca3af)); landing.position.set(0, -rise - 0.05, L / 2 + 0.3); pit.add(landing);
    built.group.add(pit);
    const lc = world(0, L / 2 + 0.3);
    built.solids.push({ center: new THREE.Vector3(lc.x, -rise - 0.1, lc.z), size: new THREE.Vector3(W + 0.6, 0.2, 2), rotY: r });
  }
  if (p.to) {
    const e = world(0, L / 2 - 0.4);
    built.zones.push({ id: `esc-end-${p.at.join('-')}`, at: [e.x, e.z], size: [Math.abs(Math.sin(r)) > 0.7 ? 1.4 : W, Math.abs(Math.sin(r)) > 0.7 ? W : 1.4], to: p.to });
  }
  return built;
}

// ---------------------------------------------------------------- immigration booth, e-gate, stanchions

function booth(p: PropDef): Built {
  const k = new Kit();
  k.box(1.8, 1.1, 1.2, 0, 0.55, 0, lam(p.color ?? 0x7c8a94), true);        // counter base
  k.box(1.9, 0.05, 0.5, 0, 1.12, 0.45, lam(0xe5e7eb));                      // passport ledge
  const g = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.03), glass()); g.position.set(0, 1.6, 0.25); k.add(g);
  k.box(0.05, 2.1, 1.2, -0.9, 1.05, 0, lam(0x5b6770));
  k.box(0.05, 2.1, 1.2, 0.9, 1.05, 0, lam(0x5b6770));
  k.box(1.9, 0.12, 1.3, 0, 2.15, 0, lam(0x3f4a52));
  // Lane number lamp
  const lamp = canvasTex(256, 128, (x) => { x.fillStyle = '#111827'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#22c55e'; x.beginPath(); x.arc(40, 64, 22, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = '800 60px system-ui'; x.fillText(p.text ?? '1', 90, 86); });
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: lamp })); lm.position.set(0, 2.45, 0.6); k.add(lm);
  k.box(0.25, 0.18, 0.2, 0.55, 1.22, 0.45, lam(0x1f2937));                 // fingerprint reader / camera
  k.box(0.12, 0.08, 0.02, 0.55, 1.25, 0.56, basic(0x60a5fa));
  return k.done(p);
}

function egate(p: PropDef): Built {
  const k = new Kit();
  const c = p.color ?? 0xe5e7eb;
  k.box(0.35, 1.1, 2.2, -0.55, 0.55, 0, lam(c), true);
  k.box(0.35, 1.1, 2.2, 0.55, 0.55, 0, lam(c), true);
  // Two pairs of glass leaves (entry and exit) that slide back into the cabinets.
  const leaf = new THREE.BoxGeometry(0.37, 1.5, 0.04);
  const leaves: { m: THREE.Mesh; side: number }[] = [];
  for (const z of [-0.6, 0.6]) for (const side of [-1, 1]) {
    const m = new THREE.Mesh(leaf, glass()); m.position.set(side * 0.19, 0.75, z); k.add(m); leaves.push({ m, side });
  }
  k.box(0.3, 0.4, 0.06, -0.55, 1.5, -0.95, lam(0x1f2937));                 // face camera + screen
  const screen = k.box(0.22, 0.28, 0.02, -0.55, 1.5, -0.92, basic(0x38bdf8));
  k.box(0.3, 0.05, 0.3, -0.55, 1.13, -0.85, basic(0x111827));               // passport scanner glass
  // Status lamps on top of the cabinets: red closed, green open.
  const red = basic(0xef4444), green = basic(0x22c55e);
  const lamps = [-0.55, 0.55].map((x) => k.box(0.2, 0.04, 0.2, x, 1.12, 0.9, red, false, false));
  let open = false, t = 0;
  const r = p.rotY ?? 0;
  const solid: Solid = { center: new THREE.Vector3(0, 0.75, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(new THREE.Vector3(p.at[0], 0, p.at[1])), size: new THREE.Vector3(0.78, 1.5, 1.3), rotY: r };
  return k.done(p, {
    barrier: {
      solid, at: { x: p.at[0], z: p.at[1] },
      set(o) { open = o; for (const l of lamps) l.material = o ? green : red; screen.material = o ? green : basic(0x38bdf8); },
    },
    update(dt) {
      const goal = open ? 1 : 0;
      if (t === goal) return;
      t = goal > t ? Math.min(1, t + dt * 2.5) : Math.max(0, t - dt * 2.5);
      for (const l of leaves) l.m.position.x = l.side * (0.19 + 0.34 * t);
    },
  });
}

function stanchions(p: PropDef): Built {
  /*
   * Serpentine queue: `count` corridors (1.2 m wide, `length` long) joined at
   * alternate ends. One entrance at the back (+z) of the first corridor and one
   * exit at the front (-z) of the last; every belt is solid, so the line can't
   * be cut. Use an odd count so the exit faces the front.
   */
  const k = new Kit();
  const L = p.length ?? 8, n = p.count ?? 3, w = 1.2, hl = L / 2;
  const x0 = -n * w / 2;
  const pm = lam(0x9ca3af), belt = lam(p.color ?? 0x1e3a8a);
  const post = new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), base = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16);
  const postAt = (x: number, z: number) => { const m = new THREE.Mesh(post, pm); m.position.set(x, 0.48, z); k.add(m); const b = new THREE.Mesh(base, pm); b.position.set(x, 0.015, z); k.add(b); };
  // A belt from (xa, za) to (xb, zb) along one axis, with posts at both ends.
  const run = (xa: number, za: number, xb: number, zb: number) => {
    const lx = Math.abs(xb - xa), lz = Math.abs(zb - za);
    if (lx < 0.05 && lz < 0.05) return;
    k.box(Math.max(lx, 0.05), 0.05, Math.max(lz, 0.05), (xa + xb) / 2, 0.9, (za + zb) / 2, belt, false);
    // Solid as a thin wall up to the belt (the capsule can't slip under).
    k.solids.push({ c: new THREE.Vector3((xa + xb) / 2, 0.5, (za + zb) / 2), s: new THREE.Vector3(Math.max(lx, 0.08), 1, Math.max(lz, 0.08)) });
    postAt(xa, za); postAt(xb, zb);
  };
  const turn = 1.1; // gap where corridors join
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * w;
    if (i === 0 || i === n) { run(x, -hl, x, hl); continue; }
    // Corridor i-1 runs to the front when i-1 is even, so it joins corridor i there.
    if ((i - 1) % 2 === 0) run(x, -hl + turn, x, hl); else run(x, -hl, x, hl - turn);
  }
  // Ends: closed except the entrance (corridor 0, back) and the exit (corridor n-1, front).
  for (let c = 0; c < n; c++) {
    const xa = x0 + c * w, xb = xa + w;
    if (c !== 0) run(xa, hl, xb, hl);
    if (c !== n - 1) run(xa, -hl, xb, -hl);
  }
  return k.done(p);
}

// ---------------------------------------------------------------- carousel

function carousel(p: PropDef): Built {
  const k = new Kit();
  const L = p.length ?? 12, R = 1.4;
  k.box(L, 0.45, 2 * R + 0.2, 0, 0.225, 0, lam(0x9aa3a8), true);              // plinth
  // Belt: straight sides + half-round ends, as slats.
  const path = (t: number): [number, number, number] => {
    const straight = L, arc = Math.PI * R, total = 2 * straight + 2 * arc;
    let s = ((t % total) + total) % total;
    if (s < straight) return [-L / 2 + s, R, 0];
    s -= straight;
    if (s < arc) { const a = s / R; return [L / 2 + Math.sin(a) * R, Math.cos(a) * R, a]; }
    s -= arc;
    if (s < straight) return [L / 2 - s, -R, Math.PI];
    s -= straight;
    const a = s / R; return [-L / 2 - Math.sin(a) * R, -Math.cos(a) * R, Math.PI + a];
  };
  const total = 2 * L + 2 * Math.PI * R;
  const nS = Math.floor(total / 0.32);
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.06, 0.62), lam(0x2b3136), nS);
  k.add(slats);
  const bags = p.count ?? 10;
  const bagColors = [0x1f2937, 0x9f1239, 0x1d4ed8, 0x065f46, 0xd97706, 0x6b7280, 0x111827, 0x7c3aed];
  const bagMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), lam(0xffffff), bags);
  for (let i = 0; i < bags; i++) bagMesh.setColorAt(i, new THREE.Color(bagColors[i % bagColors.length]));
  k.add(bagMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let phase = 0;
  const place = () => {
    for (let i = 0; i < nS; i++) {
      const [x, z, a] = path(i * (total / nS) + phase);
      m4.compose(new THREE.Vector3(x, 0.48, z), q.setFromAxisAngle(up, a), new THREE.Vector3(1, 1, 1));
      slats.setMatrixAt(i, m4);
    }
    for (let i = 0; i < bags; i++) {
      const [x, z, a] = path(i * (total / bags) * 0.9 + phase);
      m4.compose(new THREE.Vector3(x, 0.76, z), q.setFromAxisAngle(up, a + (i % 2 ? 0.3 : -0.2)), new THREE.Vector3(1, 1, 1));
      bagMesh.setMatrixAt(i, m4);
    }
    slats.instanceMatrix.needsUpdate = true; bagMesh.instanceMatrix.needsUpdate = true;
  };
  place();
  // Flight display on a post at one end.
  const scr = canvasTex(512, 256, (x) => { x.fillStyle = '#0f172a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#facc15'; x.font = '800 96px system-ui'; x.fillText(p.text ?? '3', 24, 110); x.fillStyle = '#fff'; x.font = '700 40px system-ui'; x.fillText(p.sub ?? 'Flight', 150, 80, 340); x.font = '500 30px system-ui'; x.fillText('Baggage', 150, 130); });
  k.box(0.1, 2.4, 0.1, -L / 2 - 1.8, 1.2, 0, lam(0x374151));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: scr })); s.position.set(-L / 2 - 1.8, 2.5, 0.06); k.add(s);
  const s2 = s.clone(); s2.rotation.y = Math.PI; s2.position.z = -0.06; k.add(s2);
  return k.done(p, { update: (dt) => { phase += dt * 0.45; place(); } });
}

// ---------------------------------------------------------------- small props

function kiosk(p: PropDef): Built {
  const k = new Kit();
  const c = p.color ?? 0xf1f5f9, a = p.accent ?? 0x0f766e;
  k.box(p.width ?? 2.4, 1.05, 0.9, 0, 0.525, 0, lam(c), true);
  k.box((p.width ?? 2.4) + 0.05, 0.06, 0.95, 0, 1.08, 0, lam(0xe5e7eb));
  const sign = canvasTex(512, 128, (x) => { x.fillStyle = hex(a); x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = '800 54px system-ui'; x.textBaseline = 'middle'; x.fillText(p.text ?? 'Kiosk', 20, 50, 480); if (p.sub) { x.font = '600 28px system-ui'; x.fillText(p.sub, 22, 102, 480); } });
  k.box(0.08, 2.4, 0.08, -(p.width ?? 2.4) / 2 + 0.1, 1.2, -0.35, lam(0x6b7280));
  k.box(0.08, 2.4, 0.08, (p.width ?? 2.4) / 2 - 0.1, 1.2, -0.35, lam(0x6b7280));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(p.width ?? 2.4, 0.6), new THREE.MeshBasicMaterial({ map: sign })); s.position.set(0, 2.45, -0.3); k.add(s);
  return k.done(p);
}

function board(p: PropDef): Built {
  const k = new Kit();
  const lines = p.lines ?? [];
  const tex = canvasTex(1024, 512, (x) => {
    x.fillStyle = '#0b1220'; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#facc15'; x.font = '800 54px system-ui'; x.fillText(p.text ?? 'Arrivals', 30, 70);
    x.fillStyle = '#e5e7eb'; x.font = '600 36px ui-monospace, monospace';
    lines.slice(0, 7).forEach((l, i) => { x.fillStyle = i % 2 ? '#cbd5e1' : '#f8fafc'; x.fillText(l, 30, 140 + i * 52, 964); });
  });
  k.box(0.12, 2.2, 0.12, 0, 1.1, -0.05, lam(0x374151));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: tex })); s.position.set(0, 2.6, 0.02); k.add(s);
  k.box(2.5, 1.3, 0.08, 0, 2.6, -0.04, lam(0x1f2937));
  return k.done(p);
}

function bench(p: PropDef): Built {
  const k = new Kit();
  const L = p.length ?? 3;
  k.box(L, 0.08, 0.5, 0, 0.45, 0, lam(p.color ?? 0x475569), true);
  k.box(L, 0.45, 0.06, 0, 0.7, -0.22, lam(p.color ?? 0x475569));
  for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) k.box(0.06, 0.45, 0.45, x, 0.22, 0, lam(0x9ca3af));
  return k.done(p);
}

function plant(p: PropDef): Built {
  const k = new Kit();
  k.box(0.6, 0.5, 0.6, 0, 0.25, 0, lam(0xd6d3d1), true);
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), lam(0x3f7d4e));
  leaves.position.set(0, 1.0, 0); leaves.scale.set(1, 1.3, 1); leaves.castShadow = true; k.add(leaves);
  return k.done(p);
}

function trolleys(p: PropDef): Built {
  const k = new Kit();
  for (let i = 0; i < (p.count ?? 5); i++) {
    const z = i * 0.35;
    k.box(0.55, 0.04, 0.8, 0, 0.3, z, lam(0x9ca3af));
    k.box(0.55, 0.6, 0.04, 0, 0.6, z - 0.4, lam(0x9ca3af));
    k.box(0.5, 0.04, 0.04, 0, 0.95, z - 0.42, lam(0xf59e0b));
  }
  k.solids.push({ c: new THREE.Vector3(0, 0.5, (p.count ?? 5) * 0.17), s: new THREE.Vector3(0.6, 1, (p.count ?? 5) * 0.35 + 0.8) });
  return k.done(p);
}

// ---------------------------------------------------------------- train interior

/** Scenery strip for a train window: city (buildings, sky) or tunnel (dark, passing lights). */
function sceneryTex(tunnel: boolean) {
  return canvasTex(2048, 256, (x) => {
    if (tunnel) {
      x.fillStyle = '#101416'; x.fillRect(0, 0, 2048, 256);
      for (let i = 0; i < 6; i++) { const cx = i * 341 + 60; const g = x.createRadialGradient(cx, 60, 2, cx, 60, 60); g.addColorStop(0, 'rgba(255,236,200,.95)'); g.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = g; x.fillRect(cx - 70, 0, 140, 130); }
      x.fillStyle = '#2a2f33'; for (let i = 0; i < 40; i++) x.fillRect(i * 52, 150, 30, 6);
    } else {
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9cc9e8'); g.addColorStop(0.7, '#dcecf4'); x.fillStyle = g; x.fillRect(0, 0, 2048, 256);
      let px = 0, seed = 7;
      const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      while (px < 2048) { const w = 40 + rnd() * 110, h = 50 + rnd() * 170; const c = 150 + rnd() * 70; x.fillStyle = `rgb(${c},${c + 6},${c + 10})`; x.fillRect(px, 256 - h, w - 6, h); x.fillStyle = 'rgba(30,50,70,.35)'; for (let wy = 256 - h + 10; wy < 240; wy += 16) for (let wx = px + 6; wx < px + w - 14; wx += 14) x.fillRect(wx, wy, 7, 8); px += w; }
      x.fillStyle = '#6b7280'; x.fillRect(0, 236, 2048, 20);
    }
  });
}

function trainWindow(p: PropDef): Built {
  const k = new Kit();
  const w = p.length ?? 1.4, h = p.width ?? 0.8;
  const city = sceneryTex(false), tunnel = sceneryTex(true);
  for (const t of [city, tunnel]) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(0.35, 1); }
  const mat = new THREE.MeshBasicMaterial({ map: city });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  plane.position.set(0, 1.45, 0.01);
  k.add(plane);
  k.box(w + 0.08, 0.05, 0.04, 0, 1.45 + h / 2, 0, lam(0x9ca3af));
  k.box(w + 0.08, 0.05, 0.04, 0, 1.45 - h / 2, 0, lam(0x9ca3af));
  let speed = 0, off = Math.random();
  const built = k.done(p, { update: (dt) => { off += dt * speed * 0.012; (mat.map as THREE.Texture).offset.x = off; } });
  built.handle = { kind: 'window', set: (v) => { if (v.speed !== undefined) speed = v.speed; if (v.tunnel !== undefined) mat.map = v.tunnel ? tunnel : city; } };
  return built;
}

function trainDisplay(p: PropDef): Built {
  const k = new Kit();
  const c = document.createElement('canvas');
  c.width = 768; c.height = 160;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const accent = hex(p.accent ?? 0xf59e0b);
  let lines = ['', ''], i = 0, t = 0;
  const draw = () => {
    const x = c.getContext('2d')!;
    x.fillStyle = '#05070a'; x.fillRect(0, 0, 768, 160);
    x.fillStyle = accent; x.fillRect(0, 0, 14, 160);
    x.fillStyle = '#fbbf24'; x.font = '700 34px system-ui'; x.fillText(lines[0] ?? '', 34, 52, 720);
    x.fillStyle = '#f8fafc'; x.font = '800 56px system-ui, "Noto Sans JP", "Noto Sans KR"'; x.fillText(lines[1 + (i % Math.max(1, lines.length - 1))] ?? '', 34, 124, 720);
    tex.needsUpdate = true;
  };
  draw();
  k.box(1.1, 0.26, 0.06, 0, 2.05, 0, lam(0x111827));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.21), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(0, 2.05, 0.035);
  k.add(scr);
  const built = k.done(p, { update: (dt) => { t += dt; if (t > 2.5) { t = 0; i++; draw(); } } });
  built.handle = { kind: 'display', set: (v) => { if (v.lines) { lines = v.lines; draw(); } } };
  return built;
}

function seats(p: PropDef): Built {
  // Bench (longitudinal) along local x, or rows facing -z with `count` seats per row.
  const k = new Kit();
  const c = p.color ?? 0x2f4a7a;
  if ((p.text ?? 'bench') === 'bench') {
    const L = p.length ?? 4;
    k.box(L, 0.1, 0.5, 0, 0.45, 0, lam(c), true);
    k.box(L, 0.5, 0.08, 0, 0.75, -0.22, lam(c));
    k.box(L, 0.4, 0.45, 0, 0.2, 0, lam(0x6b7280));
    for (let x = -L / 2 + 0.45; x < L / 2; x += 0.47) k.box(0.02, 0.03, 0.46, x, 0.51, 0, lam(0x1f2937));
  } else {
    const n = p.count ?? 2, W = n * 0.48;
    k.box(W, 0.12, 0.5, 0, 0.45, 0, lam(c), true);
    k.box(W, 0.75, 0.12, 0, 0.85, 0.24, lam(c));
    k.box(W, 0.12, 0.13, 0, 1.25, 0.24, lam(0xe5e7eb));
    for (let i = 0; i < n; i++) k.box(0.05, 0.25, 0.4, -W / 2 + i * 0.48, 0.62, 0, lam(0x9ca3af));
  }
  return k.done(p);
}

// ---------------------------------------------------------------- Shop shelves

type Goods = 'drinks' | 'onigiri' | 'snacks' | 'sandwich' | 'bento';
const GOODS_COLORS: Record<Goods, number[]> = {
  drinks: [0x16a34a, 0x0ea5e9, 0xf97316, 0xfacc15, 0xdc2626, 0x7c3aed, 0x854d0e, 0xe5e7eb, 0x15803d],
  onigiri: [0xf8fafc],
  snacks: [0xef4444, 0xf59e0b, 0x2563eb, 0x16a34a, 0xa855f7, 0xfde047, 0xf97316, 0x0891b2],
  sandwich: [0xfef3c7, 0xfde68a, 0xfecaca, 0xd9f99d],
  bento: [0x7f1d1d, 0x1f2937, 0x14532d],
};

/**
 * A stocked shop unit: a lit drinks fridge with glass doors, an open chiller
 * of onigiri / sandwiches / bento, or a snack gondola (double-sided with
 * count 2). Products are instanced, so a full store costs a few draw calls.
 * width: unit length (m); length: height (m). Front faces +z.
 */
function goods(p: PropDef): Built {
  const k = new Kit();
  const kind = (p.text ?? 'snacks') as Goods;
  const W = p.width ?? 3, H = p.length ?? (kind === 'drinks' ? 2.1 : kind === 'snacks' ? 1.5 : 1.8);
  const D = kind === 'drinks' ? 0.9 : 0.7;
  const sides = kind === 'snacks' && p.count === 2 ? [1, -1] : [1];
  const body = lam(p.color ?? (kind === 'drinks' ? 0x334155 : 0xe5e7eb));
  // Carcass: back, sides, top, kick plate. Solid as one block (you can't walk into shelves).
  k.box(W, H, 0.06, 0, H / 2, sides.length > 1 ? 0 : -D / 2 + 0.03, body);
  for (const sx of [-1, 1]) k.box(0.05, H, D, sx * (W / 2 - 0.025), H / 2, 0, body);
  k.box(W, 0.06, D, 0, H - 0.03, 0, body);
  k.box(W, 0.12, D, 0, 0.06, 0, lam(0x9ca3af));
  k.solids.push({ c: new THREE.Vector3(0, H / 2, 0), s: new THREE.Vector3(W, H, sides.length > 1 ? D * 2 : D) });
  if (kind === 'drinks') {
    k.box(W - 0.1, 0.04, 0.04, 0, H - 0.12, D / 2 - 0.02, basic(0xffffff));          // light bar
    k.box(W, 0.1, 0.02, 0, 0.17, D / 2, lam(p.accent ?? 0x2563eb));                    // brand strip
  } else if (kind !== 'snacks') {
    k.box(W, 0.12, 0.03, 0, H - 0.16, D / 2, lam(p.accent ?? 0xf59e0b));
  }
  // Shelves and products.
  const rows = kind === 'drinks' ? 5 : kind === 'snacks' ? 4 : 4;
  const geo: THREE.BufferGeometry =
    kind === 'drinks' ? new THREE.CylinderGeometry(0.035, 0.038, 0.24, 8) :
    kind === 'onigiri' ? new THREE.CylinderGeometry(0.07, 0.07, 0.04, 3) :
    kind === 'sandwich' ? new THREE.CylinderGeometry(0.08, 0.08, 0.06, 3) :
    kind === 'bento' ? new THREE.BoxGeometry(0.2, 0.05, 0.14) :
    new THREE.BoxGeometry(0.16, 0.22, 0.05);
  const pitch = kind === 'drinks' ? 0.085 : kind === 'snacks' ? 0.19 : kind === 'bento' ? 0.24 : 0.17;
  const perRow = Math.max(1, Math.floor((W - 0.2) / pitch));
  const depthRows = kind === 'drinks' ? 2 : kind === 'snacks' ? 1 : 2;
  const n = perRow * rows * depthRows * sides.length;
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
  const palette = GOODS_COLORS[kind] ?? GOODS_COLORS.snacks;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  let seed = Math.abs(Math.round(p.at[0] * 13 + p.at[1] * 7)) + 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let i = 0;
  for (const side of sides) for (let r = 0; r < rows; r++) {
    const y = 0.3 + r * ((H - 0.55) / rows);
    const shelfZ = side * (sides.length > 1 ? D / 2 : 0);
    k.box(W - 0.1, 0.03, D - 0.08, 0, y - 0.015, shelfZ, lam(0xd1d5db));
    k.box(W - 0.1, 0.05, 0.02, 0, y + 0.01, shelfZ + side * (D / 2 - 0.05), lam(0xfef08a));   // price rail
    for (let c = 0; c < perRow; c++) for (let d = 0; d < depthRows; d++) {
      // Leave a few gaps: real shelves are never perfectly full.
      const empty = rnd() < 0.07;
      const x = -W / 2 + 0.1 + pitch / 2 + c * pitch;
      const z = shelfZ + side * (D / 2 - 0.14 - d * (kind === 'drinks' ? 0.12 : 0.18));
      if (kind === 'onigiri' || kind === 'sandwich') q.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.35 * side, 0, Math.PI / 2, 'YXZ'));
      else q.identity();
      const h = kind === 'drinks' ? 0.12 : kind === 'snacks' ? 0.11 : kind === 'bento' ? 0.03 : 0.08;
      m4.compose(new THREE.Vector3(x, y + h, z), q, empty ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(1, kind === 'drinks' ? 0.8 + rnd() * 0.5 : 1, 1));
      inst.setMatrixAt(i, m4);
      // Same product in a column, like real facings.
      col.setHex(palette[(c + r * 3 + (side < 0 ? 5 : 0)) % palette.length]);
      inst.setColorAt(i, col);
      i++;
    }
  }
  inst.count = i;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  k.add(inst);
  // Nori wrap on onigiri: a dark band on each (second instanced layer).
  if (kind === 'onigiri') {
    const nori = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.045, 0.1), lam(0x14301f), i);
    const tmp = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (let j = 0; j < i; j++) { inst.getMatrixAt(j, tmp); tmp.decompose(pos, quat, sc); tmp.compose(pos.clone().add(new THREE.Vector3(0, -0.03, 0)), new THREE.Quaternion(), sc); nori.setMatrixAt(j, tmp); }
    k.add(nori);
  }
  if (kind === 'drinks') {
    // Glass doors with handles.
    const doors = Math.max(1, Math.round(W / 0.7));
    for (let dI = 0; dI < doors; dI++) {
      const x = -W / 2 + (dI + 0.5) * (W / doors);
      const g = new THREE.Mesh(new THREE.BoxGeometry(W / doors - 0.04, H - 0.3, 0.02), glass()); g.position.set(x, H / 2 + 0.05, D / 2 + 0.01); k.add(g);
      k.box(0.03, 0.5, 0.03, x + (W / doors) / 2 - 0.08, H / 2, D / 2 + 0.04, lam(0x9ca3af));
    }
  }
  return k.done(p);
}

function poles(p: PropDef): Built {
  // Grab poles and a hanging strap rail along local x.
  const k = new Kit();
  const L = p.length ?? 4;
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 2) k.box(0.05, 2.2, 0.05, x, 1.1, 0, lam(0xd1d5db), true);
  k.box(L, 0.04, 0.04, 0, 2.0, 0, lam(0xd1d5db));
  if (p.text === 'straps') for (let x = -L / 2 + 0.25; x < L / 2; x += 0.5) { k.box(0.02, 0.22, 0.02, x, 1.87, 0, lam(0xf5f5f4)); k.box(0.1, 0.1, 0.02, x, 1.72, 0, lam(p.accent ?? 0xfbbf24)); }
  return k.done(p);
}

export function buildProp(p: PropDef): Built {
  switch (p.kind) {
    case 'atm': return atm(p);
    case 'ticketMachine': return ticketMachine(p);
    case 'escalator': return escalator(p);
    case 'booth': return booth(p);
    case 'egate': return egate(p);
    case 'goods': return goods(p);
    case 'stanchions': return stanchions(p);
    case 'carousel': return carousel(p);
    case 'kiosk': return kiosk(p);
    case 'board': return board(p);
    case 'bench': return bench(p);
    case 'plant': return plant(p);
    case 'trolleys': return trolleys(p);
    case 'trainWindow': return trainWindow(p);
    case 'trainDisplay': return trainDisplay(p);
    case 'seats': return seats(p);
    case 'poles': return poles(p);
  }
}
