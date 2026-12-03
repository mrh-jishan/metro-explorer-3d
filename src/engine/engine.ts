import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { XZ } from '../core/projection';
import type { CityPack, Period } from '../core/types';
import type { Network } from '../sim/network';
import type { Journey } from '../sim/planner';
import { buildTerrain, GROUND, type TerrainLayer } from './layers/terrain';
import { buildTransit, type LiveFrame, type TransitLayer } from './layers/transit';
import { buildBuildings } from './layers/buildings';
import { buildTraffic, type TrafficLayer } from './layers/traffic';
import { buildDestinations, type DestinationLayer } from './layers/destinations';
import { buildAirports, type AirportLayer } from './layers/airports';
import { buildLabels, type Pick } from './layers/labels';
import { RealBuildings } from './layers/realBuildings';
import { FootprintBuildings } from './layers/footprintBuildings';
import { HeightField } from './heightfield';
import { M, disposeTree } from './util';
import { makeProjection } from '../core/projection';
import { RideController, type RideInfo, type RideRequest, type RideView } from './ride';

export type { Pick, RideInfo, RideRequest, RideView };

export interface EngineHooks {
  onPick(p: Pick): void;
  /** Called every frame with real seconds elapsed; returns sim time, period and live trains. */
  onFrame(dt: number): { time: number; period: Period; live?: LiveFrame | null };
  /** Render statistics, twice a second. */
  onStats?(s: EngineStats): void;
  /** Ride telemetry, about 5 times a second while riding. */
  onRide?(info: RideInfo | null): void;
}

export interface EngineStats { fps: number; frameMs: number; calls: number; triangles: number; pixelRatio: number }

export interface EngineLayers { traffic: boolean; buildings: boolean; trains: boolean; buses: boolean; labels: boolean }

export interface Engine {
  setCity(pack: CityPack, net: Network, opts?: { keepCamera?: boolean }): void;
  focus(p: Pick | null): void;
  setHiddenLines(ids: ReadonlySet<string>): void;
  setFocusLines(ids: ReadonlySet<string> | null): void;
  setJourney(j: Journey | null): void;
  setLayers(l: EngineLayers): void;
  setViewOffset(px: number): void;
  overview(autoRotate?: boolean): void;
  zoomBy(f: number): void;
  /** Stop rendering while another full-screen view (the travel game) is shown. */
  setPaused(p: boolean): void;
  /** Keep simulating (and riding) but don't draw: the game shows the inside of the train. */
  setHeadless(h: boolean): void;
  /** Ground area on screen (world units): centre and radius. Used to stream only visible lines. */
  viewArea(): { x: number; z: number; r: number };
  /** Board a train (or the next train at a station); null leaves ride mode. */
  ride(req: RideRequest | null): void;
  setRideView(v: RideView): void;
  dispose(): void;
}

/** Japanese train-type labels as shown on destination displays. */
const TYPE_JA: Record<string, string> = { Local: '各駅停車', Rapid: '快速', 'Commuter Rapid': '通勤快速', Express: '急行', 'Limited Express': '特急', 'Access Express': 'アクセス特急', 'Airport Rapid Limited Express': 'エアポート快特', 'Rapid Limited Express': '快特', 'Semi Express': '準急', 'Commuter Express': '通勤急行' };

const VIEW = 2600; // world units visible vertically at zoom 1
const SKY = 0xd6e6ec;

export function createEngine(container: HTMLElement, labelLayer: HTMLElement, hooks: EngineHooks): Engine {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // Full device resolution, always (no dynamic quality drops).
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 10000);
  camera.position.set(1500, 1700, 1500);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.08, screenSpacePanning: false, zoomToCursor: true,
    minZoom: 0.7, maxZoom: 70, minPolarAngle: 0.25, maxPolarAngle: 1.12, autoRotateSpeed: 0.25,
  });
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc4d6cc, 1.45));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GROUND }));
  const shadowCatcher = new THREE.Mesh(ground.geometry, new THREE.ShadowMaterial({ opacity: 0.15 }));
  shadowCatcher.position.y = 0.01;
  shadowCatcher.receiveShadow = true;
  scene.add(ground, shadowCatcher);

  const rider = new RideController();
  scene.add(rider.ghost, rider.signs);
  let lastUnder = false;
  let waitFocused = false;
  const LIGHT_DIR = new THREE.Vector3(-300, 700, -120);
  const lf = LIGHT_DIR.clone().negate().normalize();
  const lr = new THREE.Vector3().crossVectors(lf, new THREE.Vector3(0, 1, 0)).normalize();
  const lu = new THREE.Vector3().crossVectors(lr, lf);
  /** Snap the shadow camera to whole shadow-map texels so shadows don't shimmer as it moves. */
  const snapToTexels = (p: THREE.Vector3, extent: number) => {
    const texel = (2 * extent) / sun.shadow.mapSize.x;
    const x = Math.round(p.dot(lr) / texel) * texel, y = Math.round(p.dot(lu) / texel) * texel, f = p.dot(lf);
    return p.copy(lr).multiplyScalar(x).addScaledVector(lu, y).addScaledVector(lf, f);
  };
  const groundColor = new THREE.Color(GROUND), skyColor = new THREE.Color(SKY);
  let rideFog: THREE.Fog | null = null;
  // Underground: a dark haze down the tunnel, so lamps and stations fade in with depth.
  const tunnelColor = new THREE.Color(0x101417), tunnelFog = new THREE.Fog(0x101417, 8, 70);
  const selRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe2483d, transparent: true, depthWrite: false }));
  selRing.visible = false;
  selRing.renderOrder = 8;
  scene.add(selRing);

  // ---------------- city state
  let cityRoot: THREE.Group | null = null;
  let terrain: TerrainLayer | null = null;
  let transit: TransitLayer | null = null;
  let traffic: TrafficLayer | null = null;
  let dests: DestinationLayer | null = null;
  let buildings: THREE.Group | null = null;
  let realBuildings: RealBuildings | FootprintBuildings | null = null;
  let airports: AirportLayer | null = null;
  let realOn = false;
  let realSwitchT = 0;
  let procHeights: HeightField | null = null;
  let labels: ReturnType<typeof buildLabels> | null = null;
  let net: Network | null = null;
  let packCenter: [number, number] = [0, 0];
  let bounds = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };
  let layerState: EngineLayers = { traffic: true, buildings: true, trains: true, buses: true, labels: true };

  // ---------------- sizing
  let offsetX = 0;
  const res = new THREE.Vector2();
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h);
    res.set(w, h);
    const aspect = w / h;
    const view = w < h ? VIEW * 1.25 : VIEW;
    Object.assign(camera, { left: (-view * aspect) / 2, right: (view * aspect) / 2, top: view / 2, bottom: -view / 2 });
    if (offsetX) camera.setViewOffset(w, h, offsetX, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    rider.resize(aspect);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  const ppu = () => (container.clientHeight * camera.zoom) / (camera.top - camera.bottom);

  // ---------------- camera moves
  interface Fly { t0: number; dur: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromZ: number; toZ: number }
  let fly: Fly | null = null;
  const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function flyTo(x: number, z: number, zoom: number, dur = 1100) {
    controls.autoRotate = false;
    fly = { t0: performance.now(), dur: reduceMotion ? 1 : dur, fromT: controls.target.clone(), toT: new THREE.Vector3(x, 0, z), fromZ: camera.zoom, toZ: Math.min(controls.maxZoom, Math.max(controls.minZoom, zoom)) };
  }
  function fitPoints(pts: XZ[], pad = 1.4) {
    if (!pts.length) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const span = Math.max(maxX - minX, (maxZ - minZ) * 1.3, 60) * pad;
    const viewW = camera.right - camera.left;
    flyTo((minX + maxX) / 2, (minZ + maxZ) / 2, Math.min(viewW, camera.top - camera.bottom) / span * 1.2);
  }

  // ---------------- picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(ev: PointerEvent): Pick | null {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, rider.active ? rider.camera : camera);
    const pt = transit?.pickTrain(ray);
    if (pt) return { kind: 'train', id: pt.state.id, line: pt.state.line.id, dir: pt.state.dir };
    const targets: THREE.Object3D[] = [];
    if (transit) targets.push(transit.stationMesh);
    if (dests) targets.push(...dests.objects, ...dests.pins);
    const hit = ray.intersectObjects(targets, true)[0];
    if (!hit) return null;
    if (hit.object === transit?.stationMesh && hit.instanceId !== undefined) return { kind: 'station', id: transit.stationIds[hit.instanceId] };
    let o: THREE.Object3D | null = hit.object;
    while (o && !o.userData.pick) o = o.parent;
    return (o?.userData.pick as Pick) ?? null;
  }
  let down: { x: number; y: number } | null = null;
  const el = renderer.domElement;
  let drag: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
    if (rider.active) { drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); return; }
    controls.autoRotate = false; fly = null;
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || !rider.active) return;
    rider.yaw -= (e.clientX - drag.x) * 0.005;
    rider.pitch = Math.max(-0.9, Math.min(0.6, rider.pitch - (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
  });
  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('dblclick', () => { if (rider.active) rider.yaw = rider.pitch = 0; });
  el.addEventListener('pointerup', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) { const p = pick(e); if (p) hooks.onPick(p); }
    down = null;
  });
  let hoverQueued: PointerEvent | null = null;
  el.addEventListener('pointermove', (e) => { if (!e.buttons) hoverQueued = e; });
  el.addEventListener('wheel', () => { controls.autoRotate = false; fly = null; }, { passive: true });

  // Two-finger pinch where a finger lands on a map label (labels sit above the
  // canvas, so OrbitControls never sees that finger and the browser would zoom
  // the page instead). Pinches entirely on the canvas stay with OrbitControls.
  let pinchD = 0;
  const onMap = (t: Touch) => t.target instanceof Node && (t.target === el || labelLayer.contains(t.target));
  const span = (ts: TouchList) => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 2 || rider.active) return;
    const ts = [...e.touches];
    if (!ts.every(onMap) || ts.every((t) => t.target === el)) return;
    pinchD = span(e.touches);
    controls.autoRotate = false; fly = null;
    e.preventDefault();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!pinchD || e.touches.length !== 2) return;
    const d = span(e.touches);
    camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * (d / pinchD)));
    camera.updateProjectionMatrix();
    pinchD = d;
    e.preventDefault();
  };
  const onTouchEnd = (e: TouchEvent) => { if (e.touches.length < 2) pinchD = 0; };
  window.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);
  // Safari's own pinch-to-zoom gesture events: the map handles pinches, the page never zooms.
  const noGesture = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', noGesture);
  document.addEventListener('gesturechange', noGesture);

  // ---------------- loop
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  let rideAcc = 0;
  let lastCamKey = 0;
  const stats = { frames: 0, work: 0, since: performance.now() };
  let raf = 0;
  let frameNo = 0;
  let paused = false;
  let headless = false;
  function frame() {
    raf = requestAnimationFrame(frame);
    // Paused (the travel game is on screen): no simulation, no rendering.
    if (paused) { clock.getDelta(); return; }
    const workStart = performance.now();
    const dt = Math.min(clock.getDelta(), 0.1);
    const { time, period, live } = hooks.onFrame(dt);
    if (fly) {
      const k = ease(Math.min(1, (performance.now() - fly.t0) / fly.dur));
      tmp.lerpVectors(fly.fromT, fly.toT, k).sub(controls.target);
      controls.target.add(tmp);
      camera.position.add(tmp);
      camera.zoom = fly.fromZ + (fly.toZ - fly.fromZ) * k;
      camera.updateProjectionMatrix();
      if (k >= 1) fly = null;
    }
    controls.update();
    // Keep the target inside the city.
    const tg = controls.target;
    tmp.set(Math.min(bounds.maxX, Math.max(bounds.minX, tg.x)) - tg.x, -tg.y, Math.min(bounds.maxZ, Math.max(bounds.minZ, tg.z)) - tg.z);
    if (tmp.lengthSq() > 0) { tg.add(tmp); camera.position.add(tmp); }

    // Shadows only where they're visible: a box around the camera target.
    const riding = rider.active;
    const p = riding ? 20 : ppu();
    const focusPt = riding ? rider.focusPoint(tmp2) : tg;
    // Quantise the shadow area (powers of two) so zooming doesn't make shadows swim.
    const rawExtent = riding ? 160 : Math.min(400, (camera.top - camera.bottom) / camera.zoom);
    const extent = Math.pow(2, Math.ceil(Math.log2(Math.max(16, rawExtent))));
    sun.castShadow = riding ? !lastUnder : camera.zoom > 5;
    const sp = snapToTexels(tmp3.copy(focusPt), extent);
    sun.position.copy(sp).add(LIGHT_DIR);
    sun.target.position.copy(sp);
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 2000 });
    sun.shadow.camera.updateProjectionMatrix();

    const t = clock.elapsedTime;
    terrain?.update(p, res);
    // Only simulate/draw vehicles near what the camera can see.
    const viewR = riding ? (rider.view === 'aerial' ? 420 : 320) : ((camera.top - camera.bottom) / camera.zoom) * 1.1;
    transit?.update(time, period, p, res, live, focusPt, viewR);
    traffic?.update(dt, period, layerState.traffic && (riding || camera.zoom > 2.2), focusPt, riding ? 260 : viewR);
    if (riding && net && transit) {
      const info = rider.update(net, transit.placed, time, dt, transit.followPoses);
      transit.setFollow(info?.trainId || null);
      if (info?.status === 'riding') {
        const l = net.line[info.line];
        const destEn = info.info?.dest || l.heads[info.dir];
        const destJa = net.stations.find((x) => x.name === destEn)?.nameLocal ?? destEn;
        const typeEn = info.info?.type && info.info.type !== 'Bus' ? info.info.type : l.mode === 'bus' ? l.badge ?? '' : 'Local';
        const typeJa = TYPE_JA[typeEn] ?? (l.mode === 'bus' ? l.badge ?? '' : '各駅停車');
        // Bus displays are green/white in Tokyo; train displays amber or full colour.
        rider.updateSigns(transit.followPoses, { jp: `${typeJa}　${destJa}`, en: `${typeEn} for ${destEn}` }, l.mode === 'bus' ? '#9cf58a' : typeEn === 'Local' ? '#ffb02e' : '#ff5a3c', rider.view !== 'aerial' || !info.underground);
      } else rider.updateSigns([], { jp: '', en: '' }, '#ffb02e', false);
      lastUnder = !!info?.underground;
      // Waiting for the next departure: show the boarding station on the map (once).
      if (info?.status === 'waiting') { if (!waitFocused) { waitFocused = true; flyTo(info.x, info.z, Math.max(camera.zoom, 12)); } }
      else waitFocused = false;
      // Street labels would float through tunnel walls: hide them underground.
      labels?.setVisible(layerState.labels && !(info?.underground && rider.view !== 'aerial'));
      rideAcc += dt;
      if (rideAcc > 0.2) { rideAcc = 0; hooks.onRide?.(info); }
    }
    dests?.update(t, p);
    // Real 3D buildings when close to the ground (ride mode or zoomed in).
    const wantReal = !!realBuildings && layerState.buildings && (riding || camera.zoom >= 7);
    realBuildings?.update(riding ? rider.camera : camera, renderer, focusPt, wantReal);
    // Swap the generated city out only once real buildings around the focus are loaded.
    // Hysteresis: switch only after the new state has held for 1.5 s (no flip-flopping).
    const wantShow = wantReal && !!realBuildings?.readyAt(focusPt);
    if (wantShow !== realOn) { realSwitchT += dt; if (realSwitchT > 1.5 || !wantReal) { realOn = wantShow; realSwitchT = 0; dests?.setRealBuildings(realOn); airports?.setRealBuildings(realOn); } }
    else realSwitchT = 0;
    const showReal = realOn;
    if (buildings) buildings.visible = layerState.buildings && !showReal;
    if (selRing.visible) (selRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4) * 0.3;

    if (hoverQueued && frameNo % 3 === 0) {
      const h = pick(hoverQueued);
      el.style.cursor = h ? 'pointer' : '';
      labels?.setHover(h?.id ?? null);
      hoverQueued = null;
    }
    // Until a train is found, keep showing the map (no camera parked in the ground).
    const rideCam = riding && rider.following;
    // Ride sky and fog only once the camera is following a train.
    const tunnelView = rideCam && lastUnder && rider.view !== 'aerial';
    scene.fog = rideCam ? (tunnelView ? tunnelFog : rideFog) : null;
    scene.background = tunnelView ? tunnelColor : rideCam ? skyColor : groundColor;
    if (!headless) renderer.render(scene, rideCam ? rider.camera : camera);
    stats.frames++;
    stats.work += performance.now() - workStart;
    const sinceMs = performance.now() - stats.since;
    if (sinceMs > 500) {
      hooks.onStats?.({ fps: (stats.frames * 1000) / sinceMs, frameMs: stats.work / stats.frames, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio() });
      stats.frames = 0; stats.work = 0; stats.since = performance.now();
    }
    // Labels: only when the camera moved (or a few times a second while vehicles move).
    const cam = riding ? rider.camera : camera;
    const camKey = cam.matrixWorld.elements.reduce((a, v) => a + v, 0) + (cam as THREE.OrthographicCamera).zoom;
    const camMoved = Math.abs(camKey - lastCamKey) > 1e-4;
    lastCamKey = camKey;
    if (labels && (camMoved ? frameNo % 2 === 0 : frameNo % 15 === 0)) {
      if (rideCam) labels.update(rider.camera, container.clientWidth, container.clientHeight, 99, rider.view === 'aerial' ? 600 : 320);
      else labels.update(camera, container.clientWidth, container.clientHeight, camera.zoom);
    }
    frameNo++;
  }
  raf = requestAnimationFrame(frame);

  // ---------------- API
  const api: Engine = {
    setCity(pack, network, opts) {
      if (cityRoot) { scene.remove(cityRoot); disposeTree(cityRoot); }
      realBuildings?.dispose();
      realBuildings = pack.realBuildings?.length ? new RealBuildings(pack.network.center, pack.realBuildings)
        : pack.footprints ? new FootprintBuildings(pack.footprints.source, pack.network.center, pack.footprints.estimateHeightM) : null;
      labels?.dispose();
      net = network;
      packCenter = pack.network.center;
      cityRoot = new THREE.Group();
      terrain = buildTerrain(pack.terrain);
      transit = buildTransit(network);
      traffic = buildTraffic(pack.terrain);
      dests = buildDestinations(pack);
      airports = buildAirports(pack.airports ?? []);
      const bb = pack.network.bounds;
      procHeights = new HeightField(bb.minX * M, bb.minZ * M, bb.maxX * M, bb.maxZ * M);
      buildings = buildBuildings(pack, network, procHeights);
      if (realBuildings) realBuildings.heights = new HeightField(bb.minX * M, bb.minZ * M, bb.maxX * M, bb.maxZ * M);
      cityRoot.add(terrain.group, buildings, traffic.group, transit.group, dests.group, airports.group);
      if (realBuildings) cityRoot.add(realBuildings.root);
      scene.add(cityRoot);
      labels = buildLabels(labelLayer, pack, network, hooks.onPick);
      const b = pack.network.bounds;
      bounds = { minX: b.minX * M, maxX: b.maxX * M, minZ: b.minZ * M, maxZ: b.maxZ * M };
      api.setLayers(layerState);
      if (rider.active) { transit.setWorldScale(true); terrain.setWorldScale(true); }
      else if (!opts?.keepCamera) api.overview(true);
    },
    focus(p) {
      labels?.setSelected(p?.id ?? null);
      selRing.visible = false;
      if (!p || !net) return;
      if (p.kind === 'station') {
        const s = net.station[p.id];
        if (!s) return;
        selRing.visible = true;
        selRing.scale.setScalar(4 + s.lines.length);
        selRing.position.set(s.pos[0] * M, 1.4, s.pos[1] * M);
        flyTo(s.pos[0] * M, s.pos[1] * M, 12);
      } else if (p.kind === 'place') {
        const pos = dests?.positionOf(p.id);
        if (!pos) return;
        const d = dests ? (dests.objects.find((o) => o.userData.pick?.id === p.id)) : null;
        const r = d ? new THREE.Box3().setFromObject(d).getSize(tmp).length() / 2 : 30;
        selRing.visible = !!d;
        selRing.scale.setScalar(r * 0.8);
        selRing.position.set(pos.x, 0.3, pos.z);
        flyTo(pos.x, pos.z, Math.min(30, Math.max(3, 900 / Math.max(r, 20))));
      } else if (p.kind === 'point') {
        const [x, z] = makeProjection(packCenter).toXZ([p.lat, p.lon]);
        selRing.visible = true;
        selRing.scale.setScalar(6);
        selRing.position.set(x * M, 0.4, z * M);
        flyTo(x * M, z * M, 9);
      } else if (p.kind === 'line') {
        const l = net.line[p.id];
        if (l) fitPoints(l.net.path.map(([x, z]) => [x * M, z * M] as XZ), 1.2);
      }
    },
    setHiddenLines(ids) { transit?.setHidden(ids); },
    setFocusLines(ids) { transit?.setFocus(ids); },
    setJourney(j) {
      const pts = transit?.setJourney(j) ?? null;
      if (pts?.length) fitPoints(pts, 1.3);
    },
    setLayers(l) {
      layerState = l;
      transit?.setTrainsVisible(l.trains);
      transit?.setBusesVisible(l.buses);
      labels?.setBuses(l.buses);
      labels?.setVisible(l.labels);
    },
    setViewOffset(px) { offsetX = px; resize(); },
    overview(autoRotate = false) {
      // Fit the city's network bounds (Tokyo is ~3x larger than Kyoto).
      const w = bounds.maxX - bounds.minX, h = bounds.maxZ - bounds.minZ;
      const zoom = Math.max(controls.minZoom, Math.min(4, (VIEW * 1.25) / Math.max(w * 0.75, h)));
      flyTo((bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2, zoom);
      controls.autoRotate = autoRotate && !reduceMotion;
    },
    ride(req) {
      const was = rider.active;
      rider.start(req);
      if (req && !was) {
        controls.enabled = false;
        transit?.setWorldScale(true);
        terrain?.setWorldScale(true);
        rideFog = new THREE.Fog(SKY, 260, 1500);
        selRing.visible = false;
        rider.setOcclusion((a, b) => Math.min(procHeights?.clearFraction(a, b) ?? 1, realBuildings?.heights?.clearFraction(a, b) ?? 1));
      } else if (!req && was) {
        transit?.setFollow(null);
        lastUnder = false;
        controls.enabled = true;
        transit?.setWorldScale(false);
        terrain?.setWorldScale(false);
        scene.background = groundColor;
        scene.fog = null;
        labels?.setVisible(layerState.labels);
        hooks.onRide?.(null);
        // Land the map camera where the ride ended.
        const fp = rider.focusPoint(tmp2);
        flyTo(fp.x, fp.z, 10, 600);
      }
    },
    setRideView(v) { rider.view = v; rider.yaw = rider.pitch = 0; },
    setPaused(p) { paused = p; },
    setHeadless(h) { headless = h; },
    viewArea() {
      if (rider.active && rider.following) {
        // Riding: a few km around the train (the camera never sees much further).
        return { x: rider.camera.position.x, z: rider.camera.position.z, r: 450 };
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      // Half the visible height at this zoom, widened for the aspect ratio and the tilted view.
      const r = (VIEW / 2 / camera.zoom) * Math.hypot(aspect, 1) * 1.4;
      return { x: controls.target.x, z: controls.target.z, r };
    },
    zoomBy(f) {
      controls.autoRotate = false;
      fly = { t0: performance.now(), dur: 300, fromT: controls.target.clone(), toT: controls.target.clone(), fromZ: camera.zoom, toZ: Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * f)) };
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('gesturestart', noGesture);
      document.removeEventListener('gesturechange', noGesture);
      ro.disconnect();
      controls.dispose();
      if (cityRoot) disposeTree(cityRoot);
      realBuildings?.dispose();
      labels?.dispose();
      renderer.dispose();
      el.remove();
    },
  };
  return api;
}
