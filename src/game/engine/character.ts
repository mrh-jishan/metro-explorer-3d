import * as THREE from 'three';

/**
 * A low-poly person (~1.7 m) built from simple shapes, with a procedural walk
 * cycle: arms and legs swing from shoulders and hips, the body bobs.
 * Origin at the feet, facing -z.
 */
export interface Person {
  root: THREE.Group;
  /** speed in m/s (0 = idle), dt in seconds. */
  animate(speed: number, dt: number): void;
}

const SKIN = [0xf1c9a5, 0xe0ac86, 0xc68b62, 0x8d5a3b, 0xf6d7bd];
const HAIR = [0x1e1a17, 0x3b2a20, 0x5a3c26, 0x8a6a45, 0x2b2b2b];
const PANTS = [0x2a3440, 0x3d3d45, 0x1d2630, 0x5a5048, 0x22303b];

const geo = {
  torso: new THREE.CapsuleGeometry(0.17, 0.42, 4, 10),
  head: new THREE.SphereGeometry(0.115, 16, 12),
  hair: new THREE.SphereGeometry(0.122, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  limb: new THREE.CapsuleGeometry(0.055, 0.5, 4, 8),
  arm: new THREE.CapsuleGeometry(0.045, 0.46, 4, 8),
  shoe: new THREE.BoxGeometry(0.1, 0.06, 0.22),
  bag: new THREE.BoxGeometry(0.26, 0.32, 0.12),
};
const mats = new Map<number, THREE.MeshLambertMaterial>();
const mat = (c: number) => { let m = mats.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); mats.set(c, m); } return m; };

export function makePerson(opts: { shirt?: number; seed?: number; backpack?: boolean; staff?: boolean } = {}): Person {
  const s = opts.seed ?? Math.floor(Math.random() * 1000);
  const shirt = opts.shirt ?? [0xd9534f, 0x3b7dd8, 0xf2f2f2, 0x2f9e6e, 0xf0b429, 0x6c5ce7, 0x334155][s % 7];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (g: THREE.BufferGeometry, c: number, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(g, mat(c));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  add(geo.torso, opts.staff ? 0x1f3b63 : shirt, body, 0, 1.18, 0);
  add(geo.head, SKIN[s % SKIN.length], body, 0, 1.6, 0);
  const hair = add(geo.hair, HAIR[(s >> 2) % HAIR.length], body, 0, 1.61, 0.01);
  hair.rotation.x = -0.25;
  if (opts.staff) {
    // Station staff cap.
    const cap = add(new THREE.CylinderGeometry(0.12, 0.125, 0.06, 16), 0x1f3b63, body, 0, 1.71, 0);
    add(new THREE.BoxGeometry(0.18, 0.015, 0.09), 0x111111, cap, 0, -0.02, -0.12);
  }
  if (opts.backpack) add(geo.bag, 0x2d3748, body, 0, 1.2, 0.17);

  const limb = (g: THREE.BufferGeometry, c: number, x: number, y: number, len: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    add(g, c, pivot, 0, -len / 2, 0);
    return pivot;
  };
  const legL = limb(geo.limb, PANTS[s % PANTS.length], -0.09, 0.86, 0.72);
  const legR = limb(geo.limb, PANTS[s % PANTS.length], 0.09, 0.86, 0.72);
  add(geo.shoe, 0x1b1b1b, legL, 0, -0.8, -0.04);
  add(geo.shoe, 0x1b1b1b, legR, 0, -0.8, -0.04);
  const armL = limb(geo.arm, opts.staff ? 0x1f3b63 : shirt, -0.24, 1.42, 0.6);
  const armR = limb(geo.arm, opts.staff ? 0x1f3b63 : shirt, 0.24, 1.42, 0.6);
  add(geo.head, SKIN[s % SKIN.length], armL, 0, -0.62, 0).scale.setScalar(0.4);
  add(geo.head, SKIN[s % SKIN.length], armR, 0, -0.62, 0).scale.setScalar(0.4);

  let phase = (s % 10) / 10 * Math.PI * 2, amp = 0;
  return {
    root,
    animate(speed, dt) {
      const target = Math.min(1, speed / 1.6);
      amp += (target - amp) * Math.min(1, dt * 8);
      phase += dt * (4 + speed * 2.4);
      const sw = Math.sin(phase) * 0.6 * amp;
      legL.rotation.x = sw; legR.rotation.x = -sw;
      armL.rotation.x = -sw * 0.8; armR.rotation.x = sw * 0.8;
      body.position.y = Math.abs(Math.cos(phase)) * 0.04 * amp;
      // Idle: a slow breath.
      if (amp < 0.05) body.position.y = Math.sin(phase * 0.25) * 0.005;
    },
  };
}
