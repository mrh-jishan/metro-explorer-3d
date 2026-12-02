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

export class RealBuildings {
  readonly root = new THREE.Group();
  private readonly sets: { def: RealTileset; box: THREE.Box2; tiles: TilesRenderer | null }[];
  private readonly material: THREE.MeshLambertMaterial;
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
    // Parse one tile at a time so a burst of downloads doesn't stack up in one frame.
    (tiles as unknown as { parseQueue: { maxJobs: number } }).parseQueue.maxJobs = 1;
    // Ground each tile BEFORE the renderer counts it as loaded: it keeps drawing the
    // previous level of detail until then, so a tile never blinks out while it's swapped.
    tiles.registerPlugin({
      name: 'GroundTiles',
      processTileModel: (scene: THREE.Object3D) => {
        this.root.updateWorldMatrix(true, false);
        tiles.group.updateWorldMatrix(false, false);
        scene.matrixWorld.multiplyMatrices(tiles.group.matrixWorld, scene.matrix);
        for (const c of scene.children) c.updateMatrixWorld(true);
        return this.ground(scene);
      },
    } as never);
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
    });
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

  // Two workers process tiles in parallel without touching the frame loop.
  private workers = [0, 1].map(() => new Worker(new URL('./groundWorker.ts', import.meta.url), { type: 'module' }));
  private jobs = new Map<number, { mesh: THREE.Mesh; scene: THREE.Object3D }>();
  private jobId = 0;
  private sceneJobs = new Map<THREE.Object3D, { left: number; done: () => void }>();
  private wired = false;

  private wire() {
    if (this.wired) return;
    this.wired = true;
    for (const w of this.workers) w.onmessage = (ev: MessageEvent<{ id: number; pos: Float32Array; colors: Float32Array; footprints: number[] }>) => {
      const job = this.jobs.get(ev.data.id);
      this.jobs.delete(ev.data.id);
      if (!job) return;
      const geo = job.mesh.geometry;
      geo.setAttribute('position', new THREE.BufferAttribute(ev.data.pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(ev.data.colors, 3));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const f = ev.data.footprints;
      if (this.heights) for (let k = 0; k < f.length; k += 5) this.heights.raise(f[k], f[k + 1], f[k + 2], f[k + 3], f[k + 4]);
      const sj = this.sceneJobs.get(job.scene);
      if (sj && --sj.left <= 0) { this.sceneJobs.delete(job.scene); sj.done(); }
    };
  }

  /** Sends each mesh of a new tile to a worker; resolves when all are done. */
  private ground(scene: THREE.Object3D): Promise<void> {
    this.wire();
    const inv = new THREE.Matrix4(), m3 = new THREE.Matrix3();
    let count = 0;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.grounded) return;
      mesh.userData.grounded = true;
      let geo = mesh.geometry;
      if (geo.index) { geo = geo.toNonIndexed(); mesh.geometry.dispose(); mesh.geometry = geo; }
      const pos = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
      const batchAttr = (geo.attributes._batchid ?? geo.attributes.batchid) as THREE.BufferAttribute | undefined;
      const batch = batchAttr ? Float32Array.from(batchAttr.array as ArrayLike<number>) : null;
      inv.copy(mesh.matrixWorld).invert();
      m3.setFromMatrix4(inv);
      const id = ++this.jobId;
      this.jobs.set(id, { mesh, scene });
      const copy = new Float32Array(pos);
      this.workers[id % this.workers.length].postMessage({ id, pos: copy, batch, e: [...mesh.matrixWorld.elements], inv3: [...m3.elements] }, [copy.buffer]);
      count++;
    });
    if (!count) return Promise.resolve();
    return new Promise<void>((done) => this.sceneJobs.set(scene, { left: count, done }));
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
    this.workers.forEach((w) => w.terminate());
    this.sets.forEach((_, i) => this.close(i));
    this.material.dispose();
  }
}
