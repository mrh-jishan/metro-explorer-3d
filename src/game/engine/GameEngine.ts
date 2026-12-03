import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { BoxDef, Emote, InteractableDef, LocationDef, SignDef, ZoneDef } from '../types';
import { Input } from './input';
import { makePerson, type Person } from './character';
import { buildProp, type Built, type Conveyor } from './prefabs';

/**
 * The travel game's 3D engine: one location at a time at metre scale, a
 * Rapier kinematic character controller, a third-person camera that never
 * goes through walls, walkers, interactables (prompt when near and facing),
 * trigger zones and an objective marker. Knows nothing about Preact: it talks
 * to the UI through the hooks.
 */
export interface GameHooks {
  onPrompt(it: InteractableDef | null): void;
  onUse(it: InteractableDef): void;
  onZone(zone: ZoneDef, side: number): void;
  /** Called after a location finishes loading. */
  onLoaded?(loc: LocationDef): void;
  /** Which interactables are available right now (flags). */
  isAvailable(it: InteractableDef): boolean;
  /** The player's foot touched the ground (for footstep sounds). */
  onStep?(outdoor: boolean): void;
}

type Rapier = typeof RAPIER_NS;
let rapierP: Promise<Rapier> | null = null;
function loadRapier(): Promise<Rapier> {
  rapierP ??= import('@dimforge/rapier3d-compat').then(async (m) => { const R = (m.default ?? m) as Rapier; await R.init(); return R; });
  return rapierP;
}

const RADIUS = 0.3, HALF = 0.55; // capsule: 1.7 m tall
const WALK = 1.5, RUN = 4.6; // m/s

export class GameEngine {
  readonly input: Input;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  private R!: Rapier;
  private world!: RAPIER_NS.World;
  private body!: RAPIER_NS.RigidBody;
  private collider!: RAPIER_NS.Collider;
  private controller!: RAPIER_NS.KinematicCharacterController;
  private player = makePerson({ shirt: 0xe4572e, seed: 3, backpack: true });
  private level = new THREE.Group();
  private walls: THREE.Object3D[] = [];
  private loc: LocationDef | null = null;
  private boxColliders: (RAPIER_NS.Collider | null)[] = [];
  private walkers: { p: Person; path: [number, number][]; i: number; t: number; speed: number }[] = [];
  private idlers: { p: Person; emote?: Emote; next: number }[] = [];
  private conveyors: Conveyor[] = [];
  private propUpdates: ((dt: number) => void)[] = [];
  private extraZones: ZoneDef[] = [];
  private handles: NonNullable<Built['handle']>[] = [];
  private barriers: (NonNullable<Built['barrier']> & { collider: RAPIER_NS.Collider })[] = [];
  /** Live train controls (window scenery, door displays) of the current location. */
  trainControls(v: { speed?: number; tunnel?: boolean; lines?: string[] }) {
    for (const h of this.handles) h.set(h.kind === 'display' ? { lines: v.lines } : { speed: v.speed, tunnel: v.tunnel });
  }
  private marker = new THREE.Group();
  private markerTarget: THREE.Vector3 | null = null;
  private heading = 0;
  private vy = 0;
  private speed = 0;
  private inside = new Set<string>();
  private near: InteractableDef | null = null;
  private raf = 0;
  private last = performance.now();
  private paused = false;
  private ray = new THREE.Raycaster();
  private camPos = new THREE.Vector3();
  private ready: Promise<void>;
  private timers: number[] = [];

  constructor(private readonly container: HTMLElement, private readonly hooks: GameHooks) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.input = new Input(this.renderer.domElement);
    this.scene.add(this.level, this.player.root, this.marker);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xb9c4c9, 1.6);
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(12, 30, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
    sun.shadow.bias = -0.0005;
    this.scene.add(hemi, sun, sun.target);
    this.sun = sun;

    // Objective marker: a floating, bobbing chevron with a ring on the floor.
    const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), new THREE.MeshBasicMaterial({ color: 0xffc23a }));
    chevron.rotation.x = Math.PI;
    chevron.position.y = 2.4;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32), new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.marker.add(chevron, ring);
    this.marker.visible = false;

    this.resize();
    window.addEventListener('resize', this.resize);
    this.ready = loadRapier().then((R) => {
      this.R = R;
    });
    this.raf = requestAnimationFrame(this.frame);
  }
  private sun: THREE.DirectionalLight;

  private resize = () => {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 72 : 60; // wider on phones held upright
    this.camera.updateProjectionMatrix();
  };

  async load(loc: LocationDef, spawn: string) {
    await this.ready;
    const R = this.R;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.world?.free();
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.loc = loc;
    this.level.clear();
    this.walls = [];
    this.boxColliders = [];
    this.walkers = [];
    this.idlers = [];
    this.inside.clear();
    this.near = null;
    this.hooks.onPrompt(null);
    const sky = loc.outdoor ? loc.sky ?? 0xcfe3ec : 0xe8ebec;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, 30, 110);

    const [W, D] = loc.size;
    const H = loc.ceiling ?? 6;
    // Props first: escalators going down cut holes in the floor.
    const props: Built[] = (loc.props ?? []).map((p) => buildProp(p));
    const holes = props.flatMap((p) => p.holes);
    // Floor (with holes) and its physics: strips between hole edges along x.
    const shape = new THREE.Shape([new THREE.Vector2(-W / 2, -D / 2), new THREE.Vector2(W / 2, -D / 2), new THREE.Vector2(W / 2, D / 2), new THREE.Vector2(-W / 2, D / 2)]);
    for (const h of holes) shape.holes.push(new THREE.Path([new THREE.Vector2(h.x - h.w / 2, -(h.z - h.d / 2)), new THREE.Vector2(h.x - h.w / 2, -(h.z + h.d / 2)), new THREE.Vector2(h.x + h.w / 2, -(h.z + h.d / 2)), new THREE.Vector2(h.x + h.w / 2, -(h.z - h.d / 2))]));
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: loc.floor }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.level.add(floor);
    const xs = [...new Set([-W / 2, W / 2, ...holes.flatMap((h) => [h.x - h.w / 2, h.x + h.w / 2])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i], x1 = xs[i + 1], xm = (x0 + x1) / 2;
      if (x1 - x0 < 1e-3) continue;
      const cuts = holes.filter((h) => xm > h.x - h.w / 2 && xm < h.x + h.w / 2).map((h) => [h.z - h.d / 2, h.z + h.d / 2]).sort((a, b) => a[0] - b[0]);
      let z = -D / 2;
      for (const [a, b] of [...cuts, [D / 2, D / 2]]) {
        if (a - z > 1e-3) this.world.createCollider(R.ColliderDesc.cuboid((x1 - x0) / 2, 0.1, (a - z) / 2).setTranslation(xm, -0.1, (z + a) / 2));
        z = Math.max(z, b);
      }
    }
    this.conveyors = props.flatMap((p) => p.conveyors);
    this.propUpdates = props.filter((p) => p.update).map((p) => p.update!);
    this.extraZones = props.flatMap((p) => p.zones);
    this.handles = props.filter((p) => p.handle).map((p) => p.handle!);
    this.barriers = props.filter((p) => p.barrier).map((p) => {
      const b = p.barrier!, sd = b.solid;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sd.rotY);
      const collider = this.world.createCollider(R.ColliderDesc.cuboid(sd.size.x / 2, sd.size.y / 2, sd.size.z / 2).setTranslation(sd.center.x, sd.center.y, sd.center.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
      return { ...b, collider };
    });
    for (const p of props) {
      this.level.add(p.group);
      for (const sd of p.solids) {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sd.rotY);
        this.world.createCollider(R.ColliderDesc.cuboid(sd.size.x / 2, sd.size.y / 2, sd.size.z / 2).setTranslation(sd.center.x, sd.center.y, sd.center.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
      }
      for (const rp of p.ramps) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rp.pitch, rp.rotY, 0, 'YXZ'));
        this.world.createCollider(R.ColliderDesc.cuboid(rp.size.x / 2, rp.size.y / 2, rp.size.z / 2).setTranslation(rp.center.x, rp.center.y, rp.center.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
      }
    }
    // Perimeter walls (the edges of the location) and a ceiling indoors.
    const wallMat = new THREE.MeshLambertMaterial({ color: loc.wall });
    for (const [x, z, w, d] of [[0, -D / 2, W, 0.3], [0, D / 2, W, 0.3], [-W / 2, 0, 0.3, D], [W / 2, 0, 0.3, D]] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wallMat);
      m.position.set(x, H / 2, z);
      m.receiveShadow = true;
      if (!loc.outdoor) this.level.add(m);
      this.walls.push(m);
      this.world.createCollider(R.ColliderDesc.cuboid(w / 2, H / 2, d / 2).setTranslation(x, H / 2, z));
    }
    if (!loc.outdoor) {
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ color: 0xf4f5f4, side: THREE.BackSide }));
      ceil.rotation.x = -Math.PI / 2;
      ceil.position.y = H;
      this.level.add(ceil);
      // Ceiling light panels in a grid.
      const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const lg = new THREE.PlaneGeometry(2.4, 0.5);
      for (let x = -W / 2 + 4; x < W / 2 - 2; x += 6) for (let z = -D / 2 + 3; z < D / 2 - 2; z += 5) {
        const l = new THREE.Mesh(lg, lamp);
        l.rotation.x = Math.PI / 2;
        l.position.set(x, H - 0.01, z);
        this.level.add(l);
      }
    }
    loc.boxes.forEach((b, i) => this.boxColliders[i] = this.addBox(b));
    loc.signs.forEach((s) => this.addSign(s));
    for (const d of loc.decals ?? []) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(d.size[0], d.size[1]), new THREE.MeshBasicMaterial({ color: d.color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      m.rotation.set(-Math.PI / 2, 0, d.rotY ?? 0);
      m.position.set(d.at[0], 0.005, d.at[1]);
      this.level.add(m);
    }
    for (const s of loc.standing ?? []) {
      const p = makePerson({ shirt: s.shirt, staff: s.staff, seed: Math.floor(Math.abs(s.at[0] * 7 + s.at[1] * 13)) });
      p.root.position.set(s.at[0], 0, s.at[1]);
      p.root.rotation.y = s.heading;
      this.level.add(p.root);
      this.idlers.push({ p, emote: s.emote ?? (s.staff ? 'bow' : undefined), next: 2 + Math.random() * 6 });
    }
    (loc.walkers ?? []).forEach((w, k) => {
      const p = makePerson({ shirt: w.shirt, seed: k * 17 + 5, backpack: k % 3 === 0 });
      this.level.add(p.root);
      this.walkers.push({ p, path: w.path, i: 0, t: (k * 0.37) % 1, speed: w.speed ?? 1.3 });
    });

    // Player
    const sp = loc.spawns[spawn] ?? Object.values(loc.spawns)[0];
    this.body = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(sp.at[0], HALF + RADIUS + 0.02, sp.at[1]));
    this.collider = this.world.createCollider(R.ColliderDesc.capsule(HALF, RADIUS), this.body);
    this.controller = this.world.createCharacterController(0.02);
    this.controller.enableAutostep(0.35, 0.25, true);
    this.controller.enableSnapToGround(0.5);
    this.controller.setMaxSlopeClimbAngle((40 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((50 * Math.PI) / 180);
    this.controller.setSlideEnabled(true);
    this.heading = sp.heading;
    this.input.yaw = sp.heading; // camera behind the player
    this.player.root.position.set(sp.at[0], 0, sp.at[1]);
    this.camPos.set(0, 0, 0);
    this.hooks.onLoaded?.(loc);
  }

  private addBox(b: BoxDef): RAPIER_NS.Collider | null {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), new THREE.MeshLambertMaterial({ color: b.color, emissive: b.emissive ?? 0 }));
    m.position.set(...b.at);
    m.rotation.y = b.rotY ?? 0;
    m.castShadow = b.size[1] > 0.3;
    m.receiveShadow = true;
    this.level.add(m);
    if (!b.solid) return null;
    if (b.size[1] > 1.2) this.walls.push(m);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rotY ?? 0);
    return this.world.createCollider(this.R.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setTranslation(...b.at).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
  }

  private addSign(s: SignDef) {
    const px = 256;
    const c = document.createElement('canvas');
    c.width = Math.round(px * s.size[0] / s.size[1]); c.height = px;
    const x = c.getContext('2d')!;
    x.fillStyle = s.bg; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = s.fg; x.textBaseline = 'middle';
    let left = 28;
    if (s.arrow) { x.font = `900 ${px * 0.6}px system-ui, sans-serif`; x.fillText(s.arrow, 24, px / 2); left = px * 0.62; }
    x.font = `800 ${s.sub ? px * 0.36 : px * 0.46}px "Plus Jakarta Sans", "Noto Sans JP", system-ui, sans-serif`;
    x.fillText(s.text, left, s.sub ? px * 0.34 : px / 2, c.width - left - 20);
    if (s.sub) { x.font = `600 ${px * 0.24}px "Noto Sans JP", system-ui, sans-serif`; x.globalAlpha = 0.85; x.fillText(s.sub, left, px * 0.74, c.width - left - 20); x.globalAlpha = 1; }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...s.size), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    m.position.set(...s.at);
    // Keep signs off the room's walls (inner faces at ±size/2 - 0.15), or they flicker against them.
    const [W, D] = this.loc!.size, mx = W / 2 - 0.15 - 0.05, mz = D / 2 - 0.15 - 0.05;
    m.position.x = Math.max(-mx, Math.min(mx, m.position.x));
    m.position.z = Math.max(-mz, Math.min(mz, m.position.z));
    m.rotation.y = s.rotY ?? 0;
    // Back face so signs read from both sides when hanging.
    const back = m.clone(); back.rotation.y += Math.PI; back.position.add(new THREE.Vector3(0, 0, 0.01).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.rotY ?? 0));
    this.level.add(m, back);
  }

  /** Point the objective marker at an interactable or zone (null hides it). */
  setMarker(target: string | null) {
    const loc = this.loc;
    const it = loc?.interactables.find((i) => i.id === target);
    const z = loc?.zones?.find((zz) => zz.id === target);
    const at = it?.at ?? z?.at;
    this.markerTarget = at ? new THREE.Vector3(at[0], 0, at[1]) : null;
    this.marker.visible = !!at;
    if (at) this.marker.position.set(at[0], 0, at[1]);
  }

  /** Where to go to reach another location: a door, or an escalator that leads there (or any door). */
  exitToward(location: string): { x: number; z: number; door?: string } | null {
    const loc = this.loc;
    if (!loc) return null;
    const d = loc.interactables.find((i) => i.kind === 'door' && i.to?.location === location);
    if (d) return { x: d.at[0], z: d.at[1], door: d.id };
    const z = [...(loc.zones ?? []), ...this.extraZones].find((zz) => zz.to?.location === location);
    if (z) return { x: z.at[0], z: z.at[1] };
    const any = loc.interactables.find((i) => i.kind === 'door');
    return any ? { x: any.at[0], z: any.at[1], door: any.id } : null;
  }

  /** Point the marker at a position (objective elsewhere: the way out). */
  setMarkerAt(p: { x: number; z: number } | null) {
    this.markerTarget = p ? new THREE.Vector3(p.x, 0, p.z) : null;
    this.marker.visible = !!p;
    if (p) this.marker.position.set(p.x, 0, p.z);
  }

  /**
   * Open the e-gate nearest the player (within 4 m): the glass slides back and
   * stays open until you have walked through (or 12 s), then closes behind you.
   */
  openNearestEgate(): boolean {
    const p = this.player.root.position;
    let best: (typeof this.barriers)[number] | null = null, bd = 4;
    for (const b of this.barriers) { const d = Math.hypot(b.at.x - p.x, b.at.z - p.z); if (d < bd) { bd = d; best = b; } }
    if (!best) return false;
    const b = best, world = this.world;
    b.collider.setEnabled(false); b.set(true);
    const t0 = performance.now(), side0 = Math.sign(p.z - b.at.z) || 1;
    const tick = window.setInterval(() => {
      if (this.world !== world) { clearInterval(tick); return; }
      const q = this.player.root.position;
      const through = Math.sign(q.z - b.at.z) !== side0 && Math.abs(q.z - b.at.z) > 0.9 && Math.abs(q.x - b.at.x) < 1.5;
      const inLane = Math.abs(q.x - b.at.x) < 0.7 && Math.abs(q.z - b.at.z) < 0.9;
      // Close once you are through (or after 12 s), never on top of you.
      if ((through || performance.now() - t0 > 12_000) && !inLane) { clearInterval(tick); b.collider.setEnabled(true); b.set(false); }
    }, 150);
    this.timers.push(tick);
    return true;
  }

  /** Open a gate: its blocking box stops colliding for a few seconds. */
  openGate(it: InteractableDef, ms = 2500) {
    const c = it.blocks !== undefined ? this.boxColliders[it.blocks] : null;
    if (!c) return;
    c.setEnabled(false);
    const mesh = this.level.children.find((o) => o instanceof THREE.Mesh && o.position.x === this.loc!.boxes[it.blocks!].at[0] && o.position.z === this.loc!.boxes[it.blocks!].at[2]) as THREE.Mesh | undefined;
    if (mesh) mesh.visible = false;
    // Close again later, unless the level (and its physics world) changed meanwhile.
    const world = this.world;
    this.timers.push(window.setTimeout(() => { if (this.world !== world) return; c.setEnabled(true); if (mesh) mesh.visible = true; }, ms));
  }

  private dbgMove: { x: number; z: number } | null = null;
  /** Tests: walk in a world direction (x, z) until called with (0, 0). */
  debugMove(x: number, z: number) { this.dbgMove = x || z ? { x, z } : null; }

  /** Move the player (tests and debugging). */
  teleport(x: number, z: number, heading = this.heading) {
    this.body?.setTranslation({ x, y: HALF + RADIUS + 0.02, z }, true);
    this.body?.setNextKinematicTranslation({ x, y: HALF + RADIUS + 0.02, z });
    this.heading = heading;
  }

  /** Play a gesture on the player (bow, wave, clap, pray, nod). */
  emote(e: Emote) { this.player.emote(e); }

  setPaused(p: boolean) { this.paused = p; this.input.enabled = !p; if (!p) this.last = performance.now(); }
  setInputEnabled(on: boolean) { this.input.enabled = on; }
  /** Player position on the floor (for minimap / UI). */
  playerPos() { return { x: this.player.root.position.x, z: this.player.root.position.z, heading: this.heading }; }
  markerPos() { return this.markerTarget ? { x: this.markerTarget.x, z: this.markerTarget.z } : null; }
  location() { return this.loc; }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused || !this.world || !this.loc) return;
    this.input.poll(dt);
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private step(dt: number) {
    const { move, run } = this.input;
    // Movement relative to the camera.
    const yaw = this.input.yaw;
    // The camera sits at (sin yaw, cos yaw) from the player and looks at them:
    // forward on the floor is the opposite, right is forward turned 90°.
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const dm = this.dbgMove;
    const mvx = dm ? dm.x : fx * move.y - fz * move.x, mvz = dm ? dm.z : fz * move.y + fx * move.x;
    const want = Math.hypot(mvx, mvz) > 0.05;
    const target = want ? (run ? RUN : WALK) * Math.min(1, dm ? 1 : Math.hypot(move.x, move.y)) : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * 10);
    if (want) {
      const h = Math.atan2(-mvx, -mvz);
      let d = h - this.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.heading += d * Math.min(1, dt * 12);
    }
    const vx = want ? (mvx / Math.hypot(mvx, mvz)) * this.speed : 0, vz = want ? (mvz / Math.hypot(mvx, mvz)) * this.speed : 0;
    // Escalator steps carry you along.
    let cx = 0, cz = 0;
    const bp = this.body.translation();
    for (const c of this.conveyors) {
      const dx = bp.x - c.x, dz = bp.z - c.z;
      const lx = dx * Math.cos(c.rotY) - dz * Math.sin(c.rotY), lz = dx * Math.sin(c.rotY) + dz * Math.cos(c.rotY);
      if (Math.abs(lx) < c.halfW && Math.abs(lz) < c.halfL) { cx += c.vx; cz += c.vz; }
    }
    // Gravity as a vertical speed: small while grounded (no sliding down slopes), falling otherwise.
    this.vy = this.controller.computedGrounded() ? -0.4 : Math.max(-12, this.vy - 9.81 * dt);
    const desired = { x: (vx + cx) * dt, y: this.vy * dt, z: (vz + cz) * dt };
    this.controller.computeColliderMovement(this.collider, desired);
    const mv = this.controller.computedMovement();
    const p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z });
    this.world.step();
    const np = this.body.translation();
    const actual = Math.hypot(mv.x, mv.z) / Math.max(dt, 1e-3);
    this.player.root.position.set(np.x, np.y - HALF - RADIUS, np.z);
    this.player.root.rotation.y = this.heading;
    if (this.player.animate(Math.min(actual, this.speed + 0.1), dt)) this.hooks.onStep?.(!!this.loc!.outdoor);
    // Standing people idle, and staff bow now and then.
    for (const s of this.idlers) {
      s.p.animate(0, dt);
      if (s.emote && (s.next -= dt) <= 0) { s.p.emote(s.emote); s.next = 8 + Math.random() * 8; }
    }

    // Walkers
    for (const w of this.walkers) {
      const a = w.path[w.i], b = w.path[(w.i + 1) % w.path.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      w.t += (w.speed * dt) / len;
      if (w.t >= 1) { w.t -= 1; w.i = (w.i + 1) % w.path.length; }
      const x = a[0] + (b[0] - a[0]) * w.t, z = a[1] + (b[1] - a[1]) * w.t;
      w.p.root.position.set(x, 0, z);
      w.p.root.rotation.y = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
      w.p.animate(w.speed, dt);
    }

    // Interactables: nearest available one within reach that the player roughly faces.
    let best: InteractableDef | null = null, bestD = Infinity;
    for (const it of this.loc!.interactables) {
      if (!this.hooks.isAvailable(it)) continue;
      const d = Math.hypot(it.at[0] - np.x, it.at[1] - np.z);
      if (d > (it.radius ?? 1.6) || d >= bestD) continue;
      best = it; bestD = d;
    }
    if (best !== this.near) { this.near = best; this.hooks.onPrompt(best); }
    if (this.input.consumeUse() && this.near) this.hooks.onUse(this.near);

    // Props animate (escalator steps, carousels).
    for (const u of this.propUpdates) u(dt);
    // Zones
    for (const z of [...(this.loc!.zones ?? []), ...this.extraZones]) {
      const inZ = Math.abs(np.x - z.at[0]) < z.size[0] / 2 && Math.abs(np.z - z.at[1]) < z.size[1] / 2;
      // Side: across the zone's long axis (a walkway along x reports north/south).
      const side = z.size[0] > z.size[1] ? Math.sign(np.z - z.at[1]) : Math.sign(np.x - z.at[0]);
      if (inZ && !this.inside.has(z.id)) { this.inside.add(z.id); this.hooks.onZone(z, side); }
      else if (!inZ) this.inside.delete(z.id);
    }

    // Marker bob
    if (this.marker.visible) {
      this.marker.children[0].position.y = 2.4 + Math.sin(performance.now() / 300) * 0.12;
      this.marker.children[0].rotation.y += dt * 2;
    }

    // Third-person camera: behind and above, pulled in when a wall is in the way.
    const head = new THREE.Vector3(np.x, np.y + 0.55, np.z);
    const dist = this.input.dist;
    // If a wall is close behind, rise over the shoulder (steeper angles) until
    // there's room; in small rooms the camera ends up looking down from above.
    let dir = new THREE.Vector3(), d = 0, hit: THREE.Intersection | undefined;
    for (const p of [this.input.pitch, 0.7, 0.95, 1.25]) {
      const pp = Math.max(p, this.input.pitch);
      const cand = new THREE.Vector3(Math.sin(yaw) * Math.cos(pp), Math.sin(pp), Math.cos(yaw) * Math.cos(pp));
      this.ray.set(head, cand);
      this.ray.far = dist;
      const h = this.ray.intersectObjects(this.walls, false)[0];
      const dd = h ? Math.max(0.6, h.distance - 0.3) : dist;
      if (dd > d) { d = dd; dir = cand; hit = h; }
      if (dd >= Math.min(2.6, dist)) break;
    }
    // Never look at the back of your own head from a few centimetres.
    this.player.root.visible = d > 0.9;
    const want3 = head.clone().addScaledVector(dir, d);
    if (!this.camPos.lengthSq()) this.camPos.copy(want3);
    this.camPos.lerp(want3, Math.min(1, dt * 12));
    if (hit) this.camPos.copy(want3); // never lag through a wall
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(head.x, head.y + 0.15, head.z);
    // Shadows follow the player.
    this.sun.position.set(np.x + 12, 30, np.z + 8);
    this.sun.target.position.set(np.x, 0, np.z);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
    window.removeEventListener('resize', this.resize);
    this.input.dispose();
    this.world?.free();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
