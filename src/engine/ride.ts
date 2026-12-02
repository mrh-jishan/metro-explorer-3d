import * as THREE from 'three';
import type { Network, TrainInfo } from '../sim/network';
import type { CarPose, PlacedTrain } from './layers/transit';
import { M } from './util';

export type RideView = 'cab' | 'chase' | 'aerial';

/** What to ride: a specific train, or the next train on a line/direction at a station. */
export interface RideRequest { trainId?: string; line: string; dir: 0 | 1; boardAt?: string }

export interface RideInfo {
  /** 'waiting': boarding at a station no train is heading to yet (e.g. a line's first stop). */
  status: 'riding' | 'searching' | 'updating' | 'no-train' | 'waiting';
  trainId: string;
  line: string;
  dir: 0 | 1;
  /** Chainage along the line, metres. */
  d: number;
  /** World position (units) and heading of the train. */
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  atStation: string | null;
  underground: boolean;
  next: { station: string; distM: number } | null;
  info?: TrainInfo;
}

const STOP_TOL_M = 20;

/**
 * Follows one train with a perspective camera. Trains are matched by id each
 * frame; if the id disappears (e.g. a simulated timetable changes period),
 * the nearest train on the same line and direction takes over.
 */
export class RideController {
  readonly camera: THREE.PerspectiveCamera;
  view: RideView = 'chase';
  private req: RideRequest | null = null;
  private trainId: string | null = null;
  private last = { x: 0, z: 0, ang: 0, init: false };
  private waiting = false;
  private waitPos: { x: number; z: number } | null = null;
  private lostFor = 0;
  private speed = { d: 0, t: 0, kmh: 0, init: false };
  /** User look-around offsets (radians), from dragging. */
  yaw = 0;
  pitch = 0;
  private smoothPos = new THREE.Vector3();
  private smoothLook = new THREE.Vector3();
  private wasUnder = false;
  /** Translucent copy of the followed train, drawn through the ground when it's underground. */
  readonly ghost = new THREE.Group();
  private ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false });
  private ghostBoxes: THREE.Mesh[] = [];
  private clearFraction: ((from: THREE.Vector3, to: THREE.Vector3) => number) | null = null;
  private pull = 1; // 0..1 fraction of the chase distance kept clear of buildings
  private frameNo = 0;
  private pullTarget = 1;
  setOcclusion(f: ((from: THREE.Vector3, to: THREE.Vector3) => number) | null) { this.clearFraction = f; }

  constructor() {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.5, 1700); // fog ends at 1500; larger near plane = finer depth precision
    this.ghost.renderOrder = 20;
    this.ghost.visible = false;
    // Beacon: a pin above the underground train, visible through everything.
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 });
    this.beacon = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 8).translate(0, 4.5, 0), pinMat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 4).rotateX(Math.PI).translate(0, 11, 0), this.ghostMat);
    stem.renderOrder = head.renderOrder = 21;
    this.beacon.add(stem, head);
    this.ghost.add(this.beacon);
    this.signCanvas.width = 512; this.signCanvas.height = 96;
    this.signTex = new THREE.CanvasTexture(this.signCanvas);
    this.signTex.colorSpace = THREE.SRGBColorSpace;
    this.signTex.anisotropy = 4;
    const signMat = new THREE.MeshBasicMaterial({ map: this.signTex, toneMapped: false });
    for (const [w, hgt] of [[0.22, 0.05], [0.22, 0.05], [0.16, 0.035], [0.16, 0.035]]) this.signs.add(new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), signMat));
    this.signs.visible = false;
  }
  private beacon: THREE.Group;
  /** LED destination displays on the followed train (front, rear, both sides). */
  readonly signs = new THREE.Group();
  private signCanvas = document.createElement('canvas');
  private signTex: THREE.CanvasTexture;
  private signText = '';

  private drawSign(text: string, color: string) {
    if (text === this.signText) return;
    this.signText = text;
    const c = this.signCanvas, x = c.getContext('2d')!;
    x.fillStyle = '#0b0d0e';
    x.fillRect(0, 0, c.width, c.height);
    // LED dot matrix look: text, then a fine grid over it.
    x.fillStyle = color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '700 40px "Zen Kaku Gothic New", "Hiragino Sans", "Plus Jakarta Sans", sans-serif';
    let size = 40;
    while (x.measureText(text).width > c.width - 16 && size > 18) { size -= 2; x.font = `700 ${size}px "Zen Kaku Gothic New", "Hiragino Sans", "Plus Jakarta Sans", sans-serif`; }
    x.fillText(text, c.width / 2, c.height / 2 + 2);
    x.fillStyle = 'rgba(11,13,14,0.55)';
    for (let i = 0; i < c.width; i += 3) x.fillRect(i, 0, 1, c.height);
    for (let j = 0; j < c.height; j += 3) x.fillRect(0, j, c.width, 1);
    this.signTex.needsUpdate = true;
  }

  /** Positions the displays on the head and tail cars and sets the text. */
  updateSigns(poses: CarPose[], lines: { jp: string; en: string }, ledColor: string, show: boolean) {
    this.signs.visible = show && poses.length > 0;
    if (!this.signs.visible) return;
    const phase = Math.floor(performance.now() / 3500) % 2;
    this.drawSign(phase ? lines.en : lines.jp, ledColor);
    const [front, rear, left, right] = this.signs.children as THREE.Mesh[];
    const h = poses[0], t = poses[poses.length - 1];
    const place = (m: THREE.Mesh, p: CarPose, along: number, side: number, rot: number, y: number) => {
      const fx = Math.cos(p.ang), fz = -Math.sin(p.ang), nx = Math.sin(p.ang), nz = Math.cos(p.ang);
      m.position.set(p.x + fx * along + nx * side, p.y + y, p.z + fz * along + nz * side);
      m.rotation.set(0, p.ang + rot, 0);
    };
    place(front, h, h.len / 2 + 0.014, 0, Math.PI / 2, 0.37);
    place(rear, t, -(t.len / 2 + 0.014), 0, -Math.PI / 2, 0.37);
    place(left, h, -h.len * 0.3, 0.152, 0, 0.33);
    place(right, h, -h.len * 0.3, -0.152, Math.PI, 0.33);
  }

  private updateGhost(poses: CarPose[], color: string, show: boolean) {
    this.ghost.visible = show && poses.length > 0;
    if (!this.ghost.visible) return;
    this.ghostMat.color.set(color).lerp(new THREE.Color(0xffffff), 0.25);
    while (this.ghostBoxes.length < poses.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.ghostMat);
      m.userData.car = true;
      m.renderOrder = 20;
      this.ghostBoxes.push(m);
      this.ghost.add(m);
    }
    const h = poses[0];
    this.beacon.position.set(h.x, 0, h.z);
    this.beacon.rotation.y = performance.now() / 600;
    this.ghostBoxes.forEach((m, i) => {
      const p = poses[i];
      m.visible = !!p;
      if (!p) return;
      m.position.set(p.x, p.y + 0.25, p.z);
      m.rotation.set(0, p.ang, 0);
      m.scale.set(p.len * 0.97, 0.6, 0.55);
    });
  }

  get active() { return !!this.req; }
  /** A train has been found and the camera is following it. */
  get following() { return !!this.req && this.last.init; }

  start(req: RideRequest | null) {
    this.req = req;
    this.trainId = req?.trainId ?? null;
    this.last.init = false;
    this.speed.init = false;
    this.lostFor = 0;
    this.yaw = this.pitch = 0;
    this.ghost.visible = false;
    this.signs.visible = false;
    this.signText = '';
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Directional distance from chainage d to a stop at stopD (metres ahead). */
  private ahead(net: Network, line: string, dir: 0 | 1, d: number, stopD: number): number {
    const l = net.line[line];
    const raw = dir === 0 ? stopD - d : d - stopD;
    return l.loop ? ((raw % l.net.length) + l.net.length) % l.net.length : raw;
  }

  private pick(net: Network, placed: PlacedTrain[]): PlacedTrain | null {
    const req = this.req!;
    if (this.trainId) {
      const hit = placed.find((p) => p.state.id === this.trainId);
      if (hit) return hit;
    }
    const same = placed.filter((p) => p.state.line.id === req.line && p.state.dir === req.dir);
    if (!same.length) return null;
    let best: PlacedTrain | null = null;
    this.waiting = false;
    if (!this.last.init && req.boardAt) {
      // The next train that will reach the boarding station.
      const stop = net.line[req.line]?.net.stops.find((s) => s.station === req.boardAt);
      if (stop) {
        let bestAhead = Infinity;
        for (const p of same) {
          const a = this.ahead(net, req.line, req.dir, p.state.d, stop.d);
          if (a >= -STOP_TOL_M && a < bestAhead) { bestAhead = a; best = p; }
        }
        // None on its way yet (boarding at the first stop, before the next departure):
        // wait at the station. Never ride some other train that won't stop here.
        if (!best) { this.waiting = true; return null; }
      }
    }
    if (!best) {
      // Continue with the train nearest to where we were (or any train on the line).
      let bestDist = Infinity;
      for (const p of same) {
        const dd = this.last.init ? Math.hypot(p.x - this.last.x, p.z - this.last.z) : 0;
        if (dd < bestDist) { bestDist = dd; best = p; }
      }
    }
    if (best) this.trainId = best.state.id;
    return best;
  }

  /** Per-frame update. Returns telemetry for the HUD. */
  update(net: Network, placed: PlacedTrain[], simTime: number, dt: number, poses: CarPose[] = []): RideInfo | null {
    if (!this.req) return null;
    const req = this.req;
    const bs = req.boardAt ? net.station[req.boardAt] : undefined;
    this.waitPos = bs ? { x: bs.pos[0] * M, z: bs.pos[1] * M } : null;
    const tr = this.pick(net, placed);
    if (!tr) {
      this.lostFor += dt;
      // Live feeds can briefly drop a vehicle between snapshots: wait longer before giving up.
      // Live feeds have gaps between valid snapshots: hold position rather than give up.
      if (this.waiting) {
        this.lostFor = 0;
        const s = net.station[req.boardAt ?? ''];
        return { status: 'waiting', trainId: '', line: req.line, dir: req.dir, d: 0, x: s ? s.pos[0] * M : this.last.x, z: s ? s.pos[1] * M : this.last.z, heading: this.last.ang, speedKmh: 0, atStation: req.boardAt ?? null, underground: false, next: null };
      }
      return { status: this.lostFor > (this.trainId?.startsWith('odpt.') ? 45 : 2) ? 'no-train' : this.last.init ? 'updating' : 'searching', trainId: '', line: req.line, dir: req.dir, d: 0, x: this.last.x, z: this.last.z, heading: this.last.ang, speedKmh: 0, atStation: null, underground: false, next: null };
    }
    this.lostFor = 0;

    // Smooth position/heading (handles angle wrap).
    if (!this.last.init) { this.last = { x: tr.x, z: tr.z, ang: tr.ang, init: true }; }
    let da = tr.ang - this.last.ang;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    // Position: locked to the train. Easing it made the camera lag by a varying
    // amount whenever frame times varied, so everything near the camera shook
    // back and forth ("flicker" while running). Only real jumps (a live-data
    // correction, switching trains) are eased.
    const jump = Math.hypot(tr.x - this.last.x, tr.z - this.last.z);
    const k = jump > 3 ? 1 - Math.exp(-dt * 6) : 1;
    this.last.ang += da * (1 - Math.exp(-dt * 4));
    this.last.x += (tr.x - this.last.x) * k;
    this.last.z += (tr.z - this.last.z) * k;

    // Camera
    const fwd = new THREE.Vector3(Math.cos(this.last.ang), 0, -Math.sin(this.last.ang));
    const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const base = new THREE.Vector3(this.last.x, tr.y, this.last.z);
    let eye: THREE.Vector3, look: THREE.Vector3;
    const under = tr.underground;
    if (this.view === 'cab') {
      // From the leading car's actual pose (not the smoothed one), just ahead of the
      // windscreen, so the camera never ends up inside our own train's body.
      let front: CarPose | null = null, best = -Infinity;
      for (const p of poses) { const s = (p.x - base.x) * fwd.x + (p.z - base.z) * fwd.z; if (s > best) { best = s; front = p; } }
      if (front) {
        const f = new THREE.Vector3(Math.cos(front.ang), 0, -Math.sin(front.ang));
        if (f.dot(fwd) < 0) f.negate();
        eye = new THREE.Vector3(front.x, front.y + 0.3, front.z).addScaledVector(f, front.len / 2 + 0.06);
        look = eye.clone().addScaledVector(f, 50).add(new THREE.Vector3(0, -0.4, 0));
      } else {
        eye = base.clone().addScaledVector(fwd, tr.len / 2 + 0.06).add(new THREE.Vector3(0, 0.3, 0));
        look = eye.clone().addScaledVector(fwd, 50);
      }
    } else if (this.view === 'chase' && under) {
      // Inside the tunnel: ride above the second car (cars follow the track,
      // so the camera stays inside the tunnel on curves), looking past the cab.
      // Above the third car, high in the tunnel (ceiling ~1.05 above the rails), looking down the line.
      const c1 = poses[2] ?? poses[poses.length - 1];
      if (c1) {
        eye = new THREE.Vector3(c1.x, c1.y + 0.88, c1.z);
        look = base.clone().addScaledVector(fwd, tr.len * 3).add(new THREE.Vector3(0, 0.3, 0));
      } else {
        eye = base.clone().addScaledVector(fwd, -(tr.len / 2 + 1.5)).add(new THREE.Vector3(0, 0.62, 0));
        look = base.clone().addScaledVector(fwd, 12).add(new THREE.Vector3(0, 0.3, 0));
      }
    } else if (this.view === 'chase') {
      eye = base.clone().addScaledVector(fwd, -(tr.len / 2 + 22)).add(new THREE.Vector3(0, 8, 0));
      look = base.clone().addScaledVector(fwd, 30).add(new THREE.Vector3(0, 1, 0));
    } else {
      eye = base.clone().addScaledVector(fwd, -80).addScaledVector(side, 35).add(new THREE.Vector3(0, 75, 0));
      look = base.clone();
    }
    // Above ground: if buildings block the view of the train, move the camera in.
    if (this.view !== 'cab' && !under) {
      if (this.frameNo++ % 3 === 0 && this.clearFraction) {
        const target = base.clone().add(new THREE.Vector3(0, 0.4, 0));
        const f = this.clearFraction(target, eye);
        this.pullTarget = f >= 1 ? 1 : Math.max(0.18, f - 0.05);
      }
      this.pull += (this.pullTarget - this.pull) * (1 - Math.exp(-dt * (this.pullTarget < this.pull ? 10 : 2)));
      const target = base.clone().add(new THREE.Vector3(0, 0.4, 0));
      eye = target.clone().lerp(eye, this.pull);
    } else this.pull = this.pullTarget = 1;
    this.updateGhost(poses, tr.state.line.color, under && this.view === 'aerial');

    // Look-around: rotate the look direction around the eye.
    const dirV = look.clone().sub(eye);
    dirV.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const right = new THREE.Vector3().crossVectors(dirV, new THREE.Vector3(0, 1, 0)).normalize();
    dirV.applyAxisAngle(right, this.pitch);
    look = eye.clone().add(dirV);
    // Snap when crossing a portal so the camera never sits inside the ground.
    // Rigid follow (no lag): eased only right after a jump, so frame-time jitter can't shake the view.
    const ck = this.view === 'cab' || under !== this.wasUnder || jump <= 3 ? 1 : 1 - Math.exp(-dt * 5);
    this.wasUnder = under;
    if (!this.smoothPos.lengthSq()) { this.smoothPos.copy(eye); this.smoothLook.copy(look); }
    this.smoothPos.lerp(eye, ck);
    this.smoothLook.lerp(look, ck);
    // Near plane per view: close in the cab (platforms ~2 m away), farther elsewhere for depth precision.
    // Underground the camera is a few metres from the walls, but a tiny near plane ruins depth precision down the tunnel.
    const near = this.view === 'cab' ? 0.15 : under ? 0.3 : 0.5;
    if (this.camera.near !== near) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothLook);

    // Speed from chainage change per simulated second.
    const l = tr.state.line;
    if (!this.speed.init || this.speed.d === undefined) this.speed = { d: tr.state.d, t: simTime, kmh: 0, init: true };
    const dts = simTime - this.speed.t;
    if (dts >= 1 || dts < 0) {
      let dd = Math.abs(tr.state.d - this.speed.d);
      if (l.loop && dd > l.net.length / 2) dd = l.net.length - dd;
      const kmh = dts > 0 ? (dd / dts) * 3.6 : 0;
      this.speed = { d: tr.state.d, t: simTime, kmh: this.speed.kmh * 0.5 + Math.min(kmh, 300) * 0.5, init: true };
    }

    // Station context
    let atStation: string | null = null;
    let next: RideInfo['next'] = null;
    let bestAhead = Infinity;
    for (const s of l.net.stops) {
      if (Math.abs(s.d - tr.state.d) < STOP_TOL_M) atStation = s.station;
      const a = this.ahead(net, l.id, tr.state.dir, tr.state.d, s.d);
      if (a > STOP_TOL_M && a < bestAhead) { bestAhead = a; next = { station: s.station, distM: a }; }
    }
    return {
      status: 'riding', trainId: tr.state.id, line: l.id, dir: tr.state.dir, d: tr.state.d,
      x: this.last.x, z: this.last.z, heading: this.last.ang,
      speedKmh: atStation ? 0 : this.speed.kmh, atStation, underground: tr.underground, next, info: tr.state.info,
    };
  }

  /** World position of the camera target for shadows/labels. */
  focusPoint(out: THREE.Vector3) {
    // Before a train is found, look around the boarding station (vehicles are
    // culled by distance from this point, so the coming train must be in range).
    if (!this.last.init && this.waitPos) return out.set(this.waitPos.x, 0, this.waitPos.z);
    return out.set(this.last.x, 0, this.last.z);
  }
}

/** Distance between two world points, in metres. */
export const metres = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz) / M;
