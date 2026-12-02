import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Emote } from '../types';

/**
 * Skinned people generated in code (no external assets): a 17-bone skeleton,
 * one merged mesh with vertex colours, joints that bend smoothly (vertices
 * near a joint are shared between the two bones), and animation clips built
 * from keyframes: idle / walk / run blended by speed, plus one-shot emotes
 * (bow, wave, clap, pray, nod). Origin at the feet, facing -z.
 */
export interface Person {
  root: THREE.Group;
  /** speed in m/s (0 = idle), dt in seconds. Returns true on each footstep. */
  animate(speed: number, dt: number): boolean;
  emote(e: Emote): void;
}

const SKIN = [0xf1c9a5, 0xe0ac86, 0xc68b62, 0x8d5a3b, 0xf6d7bd, 0xb57a52];
const HAIR = [0x1e1a17, 0x3b2a20, 0x5a3c26, 0x8a6a45, 0x2b2b2b, 0xc9a06a];
const PANTS = [0x2a3440, 0x3d3d45, 0x1d2630, 0x5a5048, 0x22303b, 0x6b7280, 0x1e3a5f];
const SHIRTS = [0xd9534f, 0x3b7dd8, 0xf2f2f2, 0x2f9e6e, 0xf0b429, 0x6c5ce7, 0x334155, 0xe2e8f0, 0x9f1239, 0x0e7490];

// ---------------------------------------------------------------- skeleton

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'armL', 'foreL', 'handL', 'shR', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'] as const;
type BoneName = typeof BONES[number];
const PARENT: Record<BoneName, BoneName | null> = {
  hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  shL: 'chest', armL: 'shL', foreL: 'armL', handL: 'foreL', shR: 'chest', armR: 'shR', foreR: 'armR', handR: 'foreR',
  legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR',
};
/** Bind-pose joint positions (model space, metres) for a 1.72 m adult. */
const JOINT: Record<BoneName, [number, number, number]> = {
  hips: [0, 0.95, 0], spine: [0, 1.07, 0], chest: [0, 1.27, 0], neck: [0, 1.48, 0], head: [0, 1.56, 0],
  shL: [-0.06, 1.42, 0], armL: [-0.2, 1.41, 0], foreL: [-0.22, 1.13, 0], handL: [-0.23, 0.88, 0],
  shR: [0.06, 1.42, 0], armR: [0.2, 1.41, 0], foreR: [0.22, 1.13, 0], handR: [0.23, 0.88, 0],
  legL: [-0.095, 0.92, 0], shinL: [-0.1, 0.5, 0], footL: [-0.1, 0.08, 0],
  legR: [0.095, 0.92, 0], shinR: [0.1, 0.5, 0], footR: [0.1, 0.08, 0],
};
const IDX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;

function makeSkeleton(): { bones: THREE.Bone[]; skeleton: THREE.Skeleton } {
  const bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
  BONES.forEach((n, i) => {
    const p = PARENT[n];
    const j = JOINT[n];
    if (p) {
      const pj = JOINT[p];
      bones[i].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
      bones[IDX[p]].add(bones[i]);
    } else bones[i].position.set(...j);
  });
  return { bones, skeleton: new THREE.Skeleton(bones) };
}

// ---------------------------------------------------------------- body geometry

/** A part follows `bone`; vertices within `blend` of the part's start share weight with `blendWith`. */
function part(g: THREE.BufferGeometry, color: number, bone: BoneName, opts: { from?: number; to?: number; blendWith?: BoneName; blend?: number } = {}) {
  const n = g.attributes.position.count;
  const col = new THREE.Color(color);
  const colors = new Float32Array(n * 3), si = new Float32Array(n * 4), sw = new Float32Array(n * 4);
  const pos = g.attributes.position;
  for (let i = 0; i < n; i++) {
    colors.set([col.r, col.g, col.b], i * 3);
    si[i * 4] = IDX[bone];
    sw[i * 4] = 1;
    if (opts.blendWith && opts.from !== undefined && opts.to !== undefined) {
      // 0 at the joint (start of the part), 1 at the far end
      const t = (pos.getY(i) - opts.from) / (opts.to - opts.from);
      const w = THREE.MathUtils.clamp(t / (opts.blend ?? 0.2), 0, 1);
      const k = 0.5 + 0.5 * w; // at the joint itself the two bones share 50/50
      si[i * 4 + 1] = IDX[opts.blendWith];
      sw[i * 4] = k; sw[i * 4 + 1] = 1 - k;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  if (g.index) return g.toNonIndexed();
  return g;
}

/** A tapered limb between two joints (capsule-ish cylinder). */
function limb(a: [number, number, number], b: [number, number, number], r0: number, r1: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.CylinderGeometry(r1, r0, len + r0 * 0.6, 10, 3);
  g.translate(0, (a[1] + b[1]) / 2, 0);
  g.translate((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2);
  return g;
}

interface Look { skin: number; hair: number; shirt: number; pants: number; shoes: number; hairStyle: 0 | 1 | 2 | 3; staff?: boolean; bag?: boolean; skirt?: boolean; jacket?: number }

function buildBody(look: Look): THREE.BufferGeometry {
  const J = JOINT;
  const parts: THREE.BufferGeometry[] = [];
  const P = (g: THREE.BufferGeometry, c: number, b: BoneName, o?: Parameters<typeof part>[3]) => parts.push(part(g, c, b, o));
  const top = look.jacket ?? look.shirt;
  // Torso: hips (pants), belly and chest (shirt), shoulders.
  P(new THREE.CylinderGeometry(0.155, 0.16, 0.2, 14).translate(0, 0.97, 0).scale(1, 1, 0.72), look.pants, 'hips');
  P(new THREE.CylinderGeometry(0.16, 0.155, 0.22, 14).translate(0, 1.15, 0).scale(1, 1, 0.68), top, 'spine', { from: 1.04, to: 1.26, blendWith: 'hips', blend: 0.3 });
  P(new THREE.CylinderGeometry(0.2, 0.165, 0.24, 14).translate(0, 1.36, 0).scale(1, 1, 0.66), top, 'chest', { from: 1.24, to: 1.48, blendWith: 'spine', blend: 0.3 });
  P(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.66).translate(0, 1.47, 0), top, 'chest');
  if (look.jacket) P(new THREE.BoxGeometry(0.06, 0.4, 0.02).translate(0, 1.27, -0.115), look.shirt, 'chest'); // shirt showing under an open jacket
  if (look.skirt) P(new THREE.CylinderGeometry(0.17, 0.27, 0.42, 14, 1, true).translate(0, 0.74, 0).scale(1, 1, 0.8), look.pants, 'hips');
  // Neck and head (with eyes, nose and hair)
  P(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10).translate(0, 1.52, 0), look.skin, 'neck');
  P(new THREE.SphereGeometry(0.105, 18, 14).scale(0.92, 1.12, 1).translate(0, 1.67, -0.005), look.skin, 'head');
  for (const x of [-0.035, 0.035]) P(new THREE.SphereGeometry(0.012, 8, 6).translate(x, 1.69, -0.095), 0x1b1b1b, 'head');
  P(new THREE.ConeGeometry(0.014, 0.035, 6).rotateX(-Math.PI / 2).translate(0, 1.655, -0.105), look.skin, 'head');
  const hair = look.hair;
  if (look.hairStyle === 0) P(new THREE.SphereGeometry(0.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.95, 1.1, 1.04).translate(0, 1.685, 0.008), hair, 'head');
  if (look.hairStyle === 1) { P(new THREE.SphereGeometry(0.116, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(1, 1.15, 1.06).translate(0, 1.68, 0.01), hair, 'head'); P(new THREE.CylinderGeometry(0.11, 0.1, 0.2, 14, 1, true, Math.PI * 0.15, Math.PI * 1.7).translate(0, 1.6, 0.02), hair, 'head'); }
  if (look.hairStyle === 2) { P(new THREE.SphereGeometry(0.113, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.96, 1.1, 1.05).translate(0, 1.685, 0.008), hair, 'head'); P(new THREE.SphereGeometry(0.05, 10, 8).translate(0, 1.77, 0.08), hair, 'head'); }
  if (look.hairStyle === 3) P(new THREE.SphereGeometry(0.108, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4).scale(0.95, 1.05, 1.02).translate(0, 1.7, 0.005), hair, 'head');
  if (look.staff) {
    P(new THREE.CylinderGeometry(0.115, 0.12, 0.07, 16).translate(0, 1.8, 0), look.shirt, 'head');
    P(new THREE.BoxGeometry(0.17, 0.015, 0.09).translate(0, 1.77, -0.11), 0x111111, 'head');
  }
  // Arms: upper (sleeve), forearm (sleeve or skin), hand.
  for (const s of ['L', 'R'] as const) {
    const sh = J[`arm${s}`], el = J[`fore${s}`], wr = J[`hand${s}`];
    P(new THREE.SphereGeometry(0.06, 10, 8).translate(...sh), top, `arm${s}`, { from: sh[1] + 0.05, to: sh[1] - 0.05, blendWith: `sh${s}`, blend: 0.5 });
    P(limb(sh, el, 0.058, 0.05), top, `arm${s}`, { from: sh[1], to: el[1], blendWith: 'chest', blend: 0.12 });
    P(limb(el, wr, 0.05, 0.04), look.jacket ? top : look.skin, `fore${s}`, { from: el[1], to: wr[1], blendWith: `arm${s}`, blend: 0.25 });
    P(new THREE.SphereGeometry(0.045, 10, 8).scale(0.8, 1.25, 0.6).translate(wr[0], wr[1] - 0.06, wr[2]), look.skin, `hand${s}`);
    // Legs: thigh, shin, shoe.
    const hp = J[`leg${s}`], kn = J[`shin${s}`], an = J[`foot${s}`];
    P(limb(hp, kn, 0.085, 0.066), look.pants, `leg${s}`, { from: hp[1], to: kn[1], blendWith: 'hips', blend: 0.12 });
    P(limb(kn, an, 0.064, 0.048), look.skirt ? look.skin : look.pants, `shin${s}`, { from: kn[1], to: an[1], blendWith: `leg${s}`, blend: 0.22 });
    P(new THREE.BoxGeometry(0.1, 0.07, 0.25).translate(an[0], 0.035, an[2] - 0.045), look.shoes, `foot${s}`);
  }
  if (look.bag) P(new THREE.BoxGeometry(0.28, 0.34, 0.13).translate(0, 1.25, 0.15), 0x2d3748, 'chest');
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- animation clips

type Pose = Partial<Record<BoneName, [number, number, number]>>;
const q = new THREE.Quaternion(), e = new THREE.Euler();
/** Build a clip from poses at times (Euler XYZ radians per bone). */
function clip(name: string, keys: { t: number; p: Pose }[]): THREE.AnimationClip {
  const used = new Set<BoneName>();
  keys.forEach((k) => Object.keys(k.p).forEach((b) => used.add(b as BoneName)));
  const tracks: THREE.KeyframeTrack[] = [];
  for (const b of used) {
    const times: number[] = [], values: number[] = [];
    for (const k of keys) {
      const r = k.p[b] ?? [0, 0, 0];
      q.setFromEuler(e.set(r[0], r[1], r[2]));
      times.push(k.t); values.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, values));
  }
  return new THREE.AnimationClip(name, keys[keys.length - 1].t, tracks);
}

const ARMS_DOWN: Pose = { armL: [0, 0, -0.06], armR: [0, 0, 0.06] };
function gait(name: string, T: number, s: number): THREE.AnimationClip {
  // Legs: +x swings forward (feet move to -z), knees bend with -x.
  const k = (t: number, sw: number, kneeL: number, kneeR: number, bob: number): { t: number; p: Pose } => ({ t, p: {
    hips: [0, sw * 0.12, 0], spine: [-0.04 * s - bob, 0, 0], chest: [0, -sw * 0.18, 0], head: [0.03 * s, sw * 0.08, 0],
    legL: [0.45 * s * sw, 0, 0], legR: [-0.45 * s * sw, 0, 0], shinL: [-kneeL, 0, 0], shinR: [-kneeR, 0, 0],
    footL: [kneeL * 0.3 - 0.1 * sw * s, 0, 0], footR: [kneeR * 0.3 + 0.1 * sw * s, 0, 0],
    armL: [-0.5 * s * sw, 0, -0.08], armR: [0.5 * s * sw, 0, 0.08], foreL: [0.25 + 0.35 * s * Math.max(0, -sw), 0, 0], foreR: [0.25 + 0.35 * s * Math.max(0, sw), 0, 0],
  } });
  const b = 0.05 * s;
  return clip(name, [
    k(0, 1, 0.12, 0.55 * s, 0), k(T * 0.25, 0, 0.25 * s, 0.25 * s, b), k(T * 0.5, -1, 0.55 * s, 0.12, 0),
    k(T * 0.75, 0, 0.25 * s, 0.25 * s, b), k(T, 1, 0.12, 0.55 * s, 0),
  ]);
}

let CLIPS: Record<string, THREE.AnimationClip> | null = null;
function clips() {
  if (CLIPS) return CLIPS;
  const idle = clip('idle', [
    { t: 0, p: { ...ARMS_DOWN, chest: [0.01, 0, 0], head: [0, 0, 0], foreL: [0.12, 0, 0], foreR: [0.12, 0, 0] } },
    { t: 1.8, p: { ...ARMS_DOWN, chest: [-0.025, 0.03, 0], head: [0.02, -0.06, 0], foreL: [0.16, 0, 0], foreR: [0.14, 0, 0] } },
    { t: 3.6, p: { ...ARMS_DOWN, chest: [0.01, 0, 0], head: [0, 0, 0], foreL: [0.12, 0, 0], foreR: [0.12, 0, 0] } },
  ]);
  const bow = clip('bow', [
    { t: 0, p: { ...ARMS_DOWN, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] } },
    { t: 0.45, p: { ...ARMS_DOWN, spine: [-0.35, 0, 0], chest: [-0.2, 0, 0], head: [-0.15, 0, 0], legL: [0.08, 0, 0], legR: [0.08, 0, 0] } },
    { t: 1.2, p: { ...ARMS_DOWN, spine: [-0.35, 0, 0], chest: [-0.2, 0, 0], head: [-0.15, 0, 0], legL: [0.08, 0, 0], legR: [0.08, 0, 0] } },
    { t: 1.7, p: { ...ARMS_DOWN, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] } },
  ]);
  const nod = clip('nod', [{ t: 0, p: { head: [0, 0, 0] } }, { t: 0.2, p: { head: [-0.3, 0, 0] } }, { t: 0.45, p: { head: [0.05, 0, 0] } }, { t: 0.7, p: { head: [0, 0, 0] } }]);
  const waveKeys = [0, 0.3, 0.55, 0.8, 1.05, 1.3, 1.7].map((t, i) => ({ t, p: {
    ...ARMS_DOWN,
    armR: i === 0 || i === 6 ? [0, 0, 0.06] : [0, 0, 2.6],
    foreR: i === 0 || i === 6 ? [0, 0, 0] : [0, 0, i % 2 ? 0.45 : -0.2],
    head: [0, i === 0 || i === 6 ? 0 : -0.15, 0],
  } as Pose }));
  const wave = clip('wave', waveKeys);
  const clapKeys = [0, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.5].map((t, i) => {
    const open = i % 2 === 1;
    const up = i > 0 && i < 7;
    return { t, p: {
      armL: up ? [1.1, 0, open ? -0.25 : 0.12] : [0, 0, -0.06], armR: up ? [1.1, 0, open ? 0.25 : -0.12] : [0, 0, 0.06],
      foreL: up ? [0.9, 0, 0] : [0, 0, 0], foreR: up ? [0.9, 0, 0] : [0, 0, 0],
    } as Pose };
  });
  const clap = clip('clap', clapKeys);
  const prayPose: Pose = { armL: [0.55, 0, 0.32], armR: [0.55, 0, -0.32], foreL: [1.75, 0, 0], foreR: [1.75, 0, 0], head: [-0.25, 0, 0], spine: [-0.12, 0, 0] };
  const pray = clip('pray', [{ t: 0, p: { ...ARMS_DOWN } }, { t: 0.5, p: prayPose }, { t: 2.4, p: prayPose }, { t: 3, p: { ...ARMS_DOWN } }]);
  CLIPS = { idle, walk: gait('walk', 1.05, 1), run: gait('run', 0.68, 1.6), bow, nod, wave, clap, pray };
  return CLIPS;
}

// ---------------------------------------------------------------- person

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const bodyCache = new Map<string, THREE.BufferGeometry>();

export function makePerson(opts: { shirt?: number; seed?: number; backpack?: boolean; staff?: boolean } = {}): Person {
  const s = opts.seed ?? Math.floor(Math.random() * 1000);
  const pick = <T,>(a: T[], k: number) => a[Math.abs(k) % a.length];
  const look: Look = {
    skin: pick(SKIN, s), hair: pick(HAIR, s >> 1), pants: pick(PANTS, s >> 2), shoes: pick([0x1b1b1b, 0x3f2a1d, 0xf2f2f2, 0x334155], s >> 3),
    shirt: opts.staff ? 0x1f3b63 : opts.shirt ?? pick(SHIRTS, s), hairStyle: (s % 4) as Look['hairStyle'],
    staff: opts.staff, bag: opts.backpack, skirt: !opts.staff && s % 5 === 2, jacket: !opts.staff && s % 6 === 1 ? pick([0x1f2937, 0x78350f, 0x475569], s) : undefined,
  };
  const key = JSON.stringify(look);
  let geo = bodyCache.get(key);
  if (!geo) { geo = buildBody(look); bodyCache.set(key, geo); }
  const { bones, skeleton } = makeSkeleton();
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.add(bones[0]);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const root = new THREE.Group();
  const scale = 0.93 + ((s * 37) % 100) / 100 * 0.14;
  mesh.scale.setScalar(scale);
  root.add(mesh);

  const mixer = new THREE.AnimationMixer(mesh);
  const C = clips();
  const idle = mixer.clipAction(C.idle), walk = mixer.clipAction(C.walk), run = mixer.clipAction(C.run);
  for (const a of [idle, walk, run]) { a.play(); a.setEffectiveWeight(0); }
  idle.setEffectiveWeight(1);
  idle.time = (s % 10) / 10 * C.idle.duration;
  let emoteAction: THREE.AnimationAction | null = null;
  let stride = 0, wW = 0, rW = 0;
  return {
    root,
    animate(speed, dt) {
      // Blend weights by speed, and sync the gait to the ground speed.
      const tw = THREE.MathUtils.clamp(speed / 1.4, 0, 1), tr = THREE.MathUtils.clamp((speed - 1.8) / 1.6, 0, 1);
      wW += (tw * (1 - tr) - wW) * Math.min(1, dt * 8);
      rW += (tr - rW) * Math.min(1, dt * 8);
      const busy = emoteAction?.isRunning() ? 1 : 0;
      idle.setEffectiveWeight(Math.max(0, 1 - wW - rW) * (1 - busy));
      walk.setEffectiveWeight(wW * (1 - busy * 0.8));
      run.setEffectiveWeight(rW);
      walk.timeScale = speed > 0.1 ? Math.max(0.6, speed / 1.35) : 1;
      run.timeScale = speed > 0.1 ? Math.max(0.7, speed / 3.6) : 1;
      mixer.update(dt);
      // Footsteps: two per gait cycle (~0.7 m per step walking).
      const prev = stride;
      stride += (speed * dt) / 0.72;
      return speed > 0.3 && Math.floor(stride) !== Math.floor(prev);
    },
    emote(name) {
      emoteAction?.fadeOut(0.2);
      const a = mixer.clipAction(C[name]);
      a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; a.setEffectiveWeight(1);
      a.fadeIn(0.2).play();
      emoteAction = a;
    },
  };
}
