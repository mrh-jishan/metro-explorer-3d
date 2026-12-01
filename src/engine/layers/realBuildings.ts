import * as THREE from 'three';
import { TilesRenderer, WGS84_ELLIPSOID } from '3d-tiles-renderer';
import { GLTFExtensionsPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// PLATEAU tiles are Draco-compressed; the decoder is self-hosted in /public/draco.
let draco: DRACOLoader | null = null;
const dracoLoader = () => {
  if (!draco) { draco = new DRACOLoader(); draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`); }
  return draco;
};
import { makeProjection, type LatLon } from '../../core/projection';
import { M } from '../util';

/**
 * Real 3D buildings streamed from PLATEAU (MLIT) 3D Tiles. One tileset per
 * ward; only wards near the camera are loaded. Each building is dropped onto
 * the flat street level of the map (PLATEAU heights follow real terrain).
 */
export interface RealTileset { code: string; name: string; url: string; bbox: [number, number, number, number] }

const LOAD_RADIUS = 200; // units (2.6 km) around the focus point
const PALETTE = [0xf4f4f1, 0xeceee9, 0xe6e9e6, 0xf1ede6];

export class RealBuildings {
  readonly root = new THREE.Group();
  private readonly sets: { def: RealTileset; box: THREE.Box2; tiles: TilesRenderer | null }[];
  private readonly material: THREE.MeshLambertMaterial;
  private pending = new Set<THREE.Object3D>();
  private camera: THREE.Camera | null = null;
  active = false;
  /** Filled as tiles load: footprint + height of every real building. */
  heights: import('../heightfield').HeightField | null = null;
  loaded = 0;

  constructor(center: LatLon, tilesets: RealTileset[]) {
    const proj = makeProjection(center);
    this.sets = tilesets.map((def) => {
      const [s, w, n, e] = def.bbox;
      const [x0, z0] = proj.toXZ([n, w]), [x1, z1] = proj.toXZ([s, e]);
      return { def, box: new THREE.Box2(new THREE.Vector2(x0 * M, z0 * M), new THREE.Vector2(x1 * M, z1 * M)), tiles: null };
    });
    // Earth-centred (ECEF) → local map frame: x east, y up, z south, 1 unit = 10 m.
    const lat = THREE.MathUtils.degToRad(center[0]), lon = THREE.MathUtils.degToRad(center[1]);
    const enuToEcef = WGS84_ELLIPSOID.getEastNorthUpFrame(lat, lon, 0, new THREE.Matrix4());
    const ecefToEnu = enuToEcef.clone().invert();
    const enuToLocal = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(new THREE.Matrix4().makeScale(M, M, M).multiply(enuToLocal).multiply(ecefToEnu));
    this.root.visible = false;
    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });
  }

  private open(i: number) {
    const set = this.sets[i];
    const tiles = new TilesRenderer(set.def.url);
    tiles.errorTarget = 12; // full detail
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: dracoLoader() }));
    tiles.addEventListener('load-model', ({ scene }: { scene: THREE.Object3D }) => {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const old = mesh.material as THREE.Material | THREE.Material[];
        (Array.isArray(old) ? old : [old]).forEach((m) => m.dispose());
        mesh.material = this.material;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
      });
      scene.visible = false; // shown once grounded
      this.pending.add(scene);
    });
    tiles.addEventListener('dispose-model', ({ scene }: { scene: THREE.Object3D }) => this.pending.delete(scene));
    this.root.add(tiles.group);
    set.tiles = tiles;
    this.loaded++;
  }

  private close(i: number) {
    const set = this.sets[i];
    if (!set.tiles) return;
    this.root.remove(set.tiles.group);
    set.tiles.dispose();
    set.tiles = null;
    this.loaded--;
  }

  /** Puts every building (by batch id) on the street level y = 0, and gives it a tint. */
  private ground(scene: THREE.Object3D) {
    const inv = new THREE.Matrix4(), m3 = new THREE.Matrix3(), dv = new THREE.Vector3();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.grounded) return;
      const geo = mesh.geometry;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const batch = (geo.attributes._batchid ?? geo.attributes.batchid) as THREE.BufferAttribute | undefined;
      const e = mesh.matrixWorld.elements;
      const minY = new Map<number, number>();
      const ext = new Map<number, [number, number, number, number, number]>(); // minX, minZ, maxX, maxZ, maxY
      for (let i = 0; i < pos.count; i++) {
        const b = batch ? batch.getX(i) : 0;
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
        const cur = minY.get(b);
        if (cur === undefined || y < cur) minY.set(b, y);
        if (this.heights) {
          const x = e[0] * px + e[4] * py + e[8] * pz + e[12], z = e[2] * px + e[6] * py + e[10] * pz + e[14];
          const r = ext.get(b);
          if (!r) ext.set(b, [x, z, x, z, y]);
          else { if (x < r[0]) r[0] = x; if (z < r[1]) r[1] = z; if (x > r[2]) r[2] = x; if (z > r[3]) r[3] = z; if (y > r[4]) r[4] = y; }
        }
      }
      if (this.heights) for (const [b, r] of ext) this.heights.raise(r[0], r[1], r[2], r[3], r[4] - (minY.get(b) ?? 0));
      inv.copy(mesh.matrixWorld).invert();
      m3.setFromMatrix4(inv);
      const shift = new Map<number, THREE.Vector3>();
      for (const [b, y] of minY) shift.set(b, dv.set(0, -y, 0).applyMatrix3(m3).clone());
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const b = batch ? batch.getX(i) : 0;
        const s = shift.get(b)!;
        pos.setXYZ(i, pos.getX(i) + s.x, pos.getY(i) + s.y, pos.getZ(i) + s.z);
        c.setHex(PALETTE[b % PALETTE.length]);
        colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      pos.needsUpdate = true;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      mesh.userData.grounded = true;
    });
  }

  update(camera: THREE.Camera, renderer: THREE.WebGLRenderer, focus: THREE.Vector3, active: boolean) {
    this.active = active;
    this.root.visible = active;
    if (!active) return;
    const p = new THREE.Vector2(focus.x, focus.z);
    this.sets.forEach((set, i) => {
      const near = set.box.distanceToPoint(p) < LOAD_RADIUS;
      if (near && !set.tiles) this.open(i);
      else if (!near && set.tiles && set.box.distanceToPoint(p) > LOAD_RADIUS * 1.5) this.close(i);
    });
    this.root.updateMatrixWorld(true);
    for (const set of this.sets) {
      if (!set.tiles) continue;
      // Only the active camera drives level of detail.
      if (this.camera && this.camera !== camera && set.tiles.hasCamera(this.camera)) set.tiles.deleteCamera(this.camera);
      if (!set.tiles.hasCamera(camera)) set.tiles.setCamera(camera);
      set.tiles.setResolutionFromRenderer(camera, renderer);
      set.tiles.update();
    }
    this.camera = camera;
    // Ground newly attached tiles once their world matrices are known.
    // Ground new tiles within a per-frame time budget so streaming never stalls a frame.
    const t0 = performance.now();
    for (const scene of this.pending) {
      if (performance.now() - t0 > 3) break;
      if (!scene.parent) continue;
      scene.updateMatrixWorld(true);
      this.ground(scene);
      scene.visible = true;
      this.pending.delete(scene);
    }
  }

  /**
   * Are real buildings actually on screen around `focus`? Only then should the
   * generated stand-ins be hidden. Outside PLATEAU coverage (or while tiles are
   * still downloading) this is false, so the city never looks empty.
   */
  readyAt(focus: THREE.Vector3): boolean {
    const p = new THREE.Vector2(focus.x, focus.z);
    const here = this.sets.filter((s) => s.box.containsPoint(p));
    if (!here.length) return false;
    return here.some((s) => {
      const t = s.tiles as (TilesRenderer & { visibleTiles?: Set<unknown>; loadProgress?: number }) | null;
      return !!t && (t.visibleTiles?.size ?? 0) > 0 && (t.loadProgress ?? 1) > 0.5;
    });
  }

  dispose() {
    this.sets.forEach((_, i) => this.close(i));
    this.material.dispose();
  }
}
