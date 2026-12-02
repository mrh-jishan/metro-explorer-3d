import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Low-poly vehicle models built from code. Each model is split in two
 * geometries sharing one transform:
 *   - `neutral`: fixed colours baked as vertex colours (glass, roof, bogies…)
 *   - `livery`: white parts tinted per instance (line colour stripe, car paint)
 * Units: 1 = 10 m. Models point along +x, sit on y = 0, centred on x and z.
 */
export interface VehicleModel {
  /** Fixed colours (glass, roof, bogies, lights). */
  neutral: THREE.BufferGeometry;
  /** Car body, tinted per instance (stainless, red, yellow…). */
  body: THREE.BufferGeometry;
  /** Bands and stripes, tinted per instance (the line colour). */
  livery: THREE.BufferGeometry;
  length: number;
}

const GLASS = 0x22313a, ROOF = 0xb9c1c6, DARK = 0x2a2f33, LIGHT = 0xfff4c8, RED_LIGHT = 0xd8322a;

function part(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

/** Bevelled body: rounded-rectangle cross-section extruded along x. */
function body(len: number, w: number, h: number, r: number, y0: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, h - r);
  s.quadraticCurveTo(hw, h, hw - r, h);
  s.lineTo(-hw + r, h);
  s.quadraticCurveTo(-hw, h, -hw, h - r);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1, curveSegments: 3 });
  // Extrusion runs along +z: rotate so it runs along +x, then centre.
  g.rotateY(Math.PI / 2);
  g.translate(-len / 2, y0, 0);
  return g;
}

const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts, false)!;

/** Commuter / metro car. `cab` adds a driver's front at +x. */
export function railCar(cab: boolean, stainless = true): VehicleModel {
  const L = 1.95, W = 0.29, H = 0.36, Y = 0.07;
  void stainless;
  const bodyParts: THREE.BufferGeometry[] = [part(body(L, W, H, 0.07, Y), 0xffffff)];
  const neutral: THREE.BufferGeometry[] = [
    part(box(L * 0.9, 0.09, W + 0.01, 0, Y + 0.19, 0), GLASS), // window band
    part(box(L * 0.86, 0.025, W * 0.7, 0, Y + H, 0), ROOF),
    part(box(0.28, 0.04, W * 0.55, -L * 0.25, Y + H + 0.02, 0), ROOF), // AC units
    part(box(0.28, 0.04, W * 0.55, L * 0.25, Y + H + 0.02, 0), ROOF),
    part(box(0.34, 0.06, W * 0.75, -L * 0.33, 0.01, 0), DARK), // bogies
    part(box(0.34, 0.06, W * 0.75, L * 0.33, 0.01, 0), DARK),
  ];
  // Doors: darker vertical slots on both sides.
  for (const x of [-0.6, -0.2, 0.2, 0.6]) neutral.push(part(box(0.11, 0.27, W + 0.012, x * L * 0.9, Y + 0.02, 0), 0xc4cbcf));
  const livery: THREE.BufferGeometry[] = [
    part(box(L + 0.01, 0.07, W + 0.016, 0, Y + 0.11, 0), 0xffffff), // body band (taller, readable at a distance)
    part(box(L + 0.01, 0.025, W + 0.016, 0, Y + 0.3, 0), 0xffffff), // band above the windows
    part(box(L * 0.92, 0.012, W * 0.82, 0, Y + H + 0.004, 0), 0xffffff), // roof stripe: line colour visible from above
  ];
  if (cab) {
    neutral.push(part(box(0.02, 0.12, W * 0.8, L / 2 + 0.012, Y + 0.18, 0), GLASS)); // windscreen
    neutral.push(part(box(0.022, 0.035, W * 0.55, L / 2 + 0.014, Y + 0.305, 0), 0xffa21f)); // lit destination display
    for (const sd of [-1, 1]) neutral.push(part(box(0.14, 0.03, 0.004, -L * 0.3, Y + 0.3, sd * (W / 2 + 0.009)), 0xffa21f)); // side displays
    neutral.push(part(box(0.02, 0.03, 0.05, L / 2 + 0.014, Y + 0.08, W * 0.3), LIGHT));
    neutral.push(part(box(0.02, 0.03, 0.05, L / 2 + 0.014, Y + 0.08, -W * 0.3), LIGHT));
    livery.push(part(box(0.025, 0.11, W + 0.004, L / 2 + 0.005, Y + 0.06, 0), 0xffffff)); // coloured front skirt
  }
  return { neutral: merge(neutral), body: merge(bodyParts), livery: merge(livery), length: L };
}

/** High-speed car; the cab car has a long aerodynamic nose. */
export function highSpeedCar(cab: boolean): VehicleModel {
  const L = 2.5, W = 0.33, H = 0.36, Y = 0.07;
  const neutral: THREE.BufferGeometry[] = [];
  const livery: THREE.BufferGeometry[] = [];
  const bodyParts: THREE.BufferGeometry[] = [];
  const bodyLen = cab ? L * 0.62 : L;
  const bx = cab ? -L / 2 + bodyLen / 2 : 0;
  bodyParts.push(part(body(bodyLen, W, H, 0.12, Y).translate(bx, 0, 0), 0xffffff));
  neutral.push(part(box(bodyLen * 0.92, 0.06, W + 0.01, bx, Y + 0.2, 0), GLASS));
  neutral.push(part(box(0.4, 0.06, W * 0.75, bx - bodyLen * 0.3, 0.01, 0), DARK));
  neutral.push(part(box(0.4, 0.06, W * 0.75, bx + bodyLen * 0.3, 0.01, 0), DARK));
  livery.push(part(box(bodyLen + 0.01, 0.04, W + 0.016, bx, Y + 0.13, 0), 0xffffff));
  if (cab) {
    // Nose: a stretched half-ellipsoid from the end of the body.
    const noseLen = L - bodyLen;
    const nose = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2);
    nose.scale(noseLen, H * 0.9, W / 2);
    nose.translate(bx + bodyLen / 2, Y + H * 0.45, 0);
    bodyParts.push(part(nose, 0xffffff));
    const wind = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2);
    wind.scale(noseLen * 0.45, 0.07, W * 0.32).translate(bx + bodyLen / 2 + noseLen * 0.12, Y + H * 0.62, 0);
    neutral.push(part(wind, GLASS));
    livery.push(part(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(noseLen * 0.98, 0.05, W / 2 + 0.006).translate(bx + bodyLen / 2, Y + 0.12, 0), 0xffffff));
  }
  return { neutral: merge(neutral), body: merge(bodyParts), livery: merge(livery), length: L };
}

/** Gangway (bellows) between two coaches: fills the wedge that opens on curves. */
export function gangway(): VehicleModel {
  const W = 0.25, H = 0.3, Y = 0.09, L = 0.16;
  const neutral = [part(box(L, H, W, 0, Y, 0), 0x2f3438)];
  for (const x of [-0.05, 0, 0.05]) neutral.push(part(box(0.012, H + 0.01, W + 0.01, x, Y - 0.005, 0), 0x1f2326)); // folds
  return { neutral: merge(neutral), body: merge([part(box(0.001, 0.001, 0.001, 0, 0, 0), 0xffffff)]), livery: merge([part(box(0.001, 0.001, 0.001, 0, 0, 0), 0xffffff)]), length: L };
}

/** City bus (Toei style: cream body, coloured band). */
export function bus(): VehicleModel {
  const L = 1.1, W = 0.25, H = 0.3, Y = 0.04;
  const bodyParts = [part(body(L, W, H, 0.04, Y), 0xffffff)];
  const neutral = [
    part(box(L * 0.82, 0.09, W + 0.01, -0.03, Y + 0.17, 0), GLASS),
    part(box(0.02, 0.13, W * 0.85, L / 2 + 0.012, Y + 0.13, 0), GLASS),
    part(box(0.3, 0.03, W * 0.6, 0, Y + H, 0), ROOF),
    ...[-0.32, 0.36].flatMap((x) => [part(box(0.12, 0.08, 0.04, x * L, 0, W / 2 - 0.02), DARK), part(box(0.12, 0.08, 0.04, x * L, 0, -W / 2 + 0.02), DARK)]),
    part(box(0.02, 0.025, 0.04, L / 2 + 0.014, Y + 0.05, W * 0.35), LIGHT),
    part(box(0.02, 0.025, 0.04, L / 2 + 0.014, Y + 0.05, -W * 0.35), LIGHT),
  ];
  const livery = [part(box(L + 0.01, 0.05, W + 0.014, 0, Y + 0.09, 0), 0xffffff)];
  return { neutral: merge(neutral), body: merge(bodyParts), livery: merge(livery), length: L };
}

export type CarKind = 'sedan' | 'taxi' | 'van';

/** Road vehicles. Livery = paint, neutral = glass, wheels, lights (and taxi roof sign). */
export function roadCar(kind: CarKind): VehicleModel {
  const van = kind === 'van';
  const L = van ? 0.5 : 0.45, W = 0.18, Y = 0.035;
  const lowH = van ? 0.17 : 0.07;
  const livery = [part(body(L, W, lowH, 0.02, Y), 0xffffff)];
  if (van) livery.push(part(box(0.12, 0.08, W, L / 2 - 0.06, Y, 0), 0xffffff));
  else livery.push(part(body(L * 0.55, W * 0.9, 0.065, 0.03, Y + lowH).translate(-0.02, 0, 0), 0xffffff));
  const cabinX = van ? L / 2 - 0.06 : -0.02;
  const neutral = [
    part(box(van ? 0.012 : L * 0.5, 0.045, W * 0.92 + 0.005, van ? L / 2 - 0.001 : cabinX, Y + lowH + (van ? -0.08 : 0.01), 0), GLASS),
    ...(van ? [part(box(0.012, 0.05, W * 0.8, L / 2 + 0.005, Y + 0.09, 0), GLASS)] : [part(box(0.012, 0.05, W * 0.8, cabinX + L * 0.28, Y + lowH + 0.005, 0), GLASS)]),
    ...[-0.32, 0.32].flatMap((x) => [part(box(0.09, 0.07, 0.03, x * L, 0, W / 2 - 0.01), DARK), part(box(0.09, 0.07, 0.03, x * L, 0, -W / 2 + 0.01), DARK)]),
    part(box(0.012, 0.02, 0.04, L / 2 + 0.006, Y + 0.035, W * 0.32), LIGHT),
    part(box(0.012, 0.02, 0.04, L / 2 + 0.006, Y + 0.035, -W * 0.32), LIGHT),
    part(box(0.012, 0.02, 0.04, -L / 2 - 0.006, Y + 0.035, W * 0.32), RED_LIGHT),
    part(box(0.012, 0.02, 0.04, -L / 2 - 0.006, Y + 0.035, -W * 0.32), RED_LIGHT),
  ];
  if (kind === 'taxi') neutral.push(part(box(0.07, 0.03, 0.05, -0.02, Y + lowH + 0.065, 0), 0xffe9a8));
  const plates = [part(box(0.008, 0.02, 0.05, L / 2 + 0.004, Y + 0.015, 0), 0xffffff), part(box(0.008, 0.02, 0.05, -L / 2 - 0.004, Y + 0.015, 0), 0xffffff)];
  return { neutral: merge(neutral), body: merge(livery), livery: merge(plates), length: L };
}

const WHITE = new THREE.Color(0xffffff);

/** Instanced set (neutral + body + livery) for one vehicle model. */
export class VehicleBatch {
  readonly neutral: THREE.InstancedMesh;
  readonly body: THREE.InstancedMesh;
  readonly livery: THREE.InstancedMesh;
  readonly model: VehicleModel;
  count = 0;
  constructor(model: VehicleModel, max: number, group: THREE.Object3D, shadow = false) {
    this.model = model;
    this.neutral = new THREE.InstancedMesh(model.neutral, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, max));
    this.body = new THREE.InstancedMesh(model.body, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, max));
    this.livery = new THREE.InstancedMesh(model.livery, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, max));
    // One shared, dynamic matrix buffer for all three meshes: uploaded once per frame, not three times.
    this.neutral.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.body.instanceMatrix = this.neutral.instanceMatrix;
    this.livery.instanceMatrix = this.neutral.instanceMatrix;
    for (const m of [this.neutral, this.body, this.livery]) { m.frustumCulled = false; m.castShadow = shadow; m.count = 0; group.add(m); }
    this.livery.setColorAt(0, new THREE.Color(0xffffff));
    this.body.setColorAt(0, new THREE.Color(0xffffff));
  }
  get max() { return this.neutral.instanceMatrix.count; }
  begin() { this.count = 0; }
  /** Adds one vehicle: `band` tints stripes, `bodyColor` tints the body. */
  push(m: THREE.Matrix4, band: THREE.Color, bodyColor: THREE.Color = WHITE): number {
    if (this.count >= this.max) return -1;
    this.neutral.setMatrixAt(this.count, m); // shared by body + livery
    this.livery.setColorAt(this.count, band);
    this.body.setColorAt(this.count, bodyColor);
    return this.count++;
  }
  end() {
    const n = this.count;
    this.neutral.count = this.body.count = this.livery.count = n;
    if (!n) return;
    // Upload only the instances in use this frame.
    const mat = this.neutral.instanceMatrix;
    mat.clearUpdateRanges(); mat.addUpdateRange(0, n * 16); mat.needsUpdate = true;
    for (const c of [this.livery.instanceColor, this.body.instanceColor]) {
      if (!c) continue;
      c.setUsage(THREE.DynamicDrawUsage);
      c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true;
    }
  }
  set visible(v: boolean) { this.neutral.visible = this.body.visible = this.livery.visible = v; }
  get visible() { return this.neutral.visible; }
}
