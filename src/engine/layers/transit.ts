import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import type { Period } from '../../core/types';
import type { XZ } from '../../core/projection';
import { trainsOn, type Line, type Network, type TrainState } from '../../sim/network';
import { dispatch } from '../../sim/dispatch';
import type { Journey } from '../../sim/planner';
import { M, PathSampler, smoothPath } from '../util';
import { bus, gangway, highSpeedCar, railCar, VehicleBatch } from '../models';
import { TrackProfile, assignDepthLevels, solveCorridors } from '../track';

const MODE_W: Record<string, number> = { metro: 1.4, rail: 1.7, monorail: 1.3, tram: 1, highspeed: 2, bus: 0.8 };
export const LINE_Y = 0.6;
const CAR_GAP = 0.03;
const EMPTY: ReadonlySet<number> = new Set();

/** Real train positions for lines with live data; other lines stay simulated. */
export interface LiveFrame { lines: ReadonlySet<string>; trains: TrainState[] }

interface LineVis { line: Line; sampler: PathSampler; track: TrackProfile; obj?: Line2; mat?: LineMaterial; casing?: Line2; casingMat?: LineMaterial; y: number }

/** A train as drawn this frame: head-car position and heading (for picking and riding). */
/** One car of the followed train (world units). */
export interface CarPose { x: number; y: number; z: number; ang: number; len: number }

export interface PlacedTrain { state: TrainState; x: number; y: number; z: number; ang: number; len: number; underground: boolean }

export interface TransitLayer {
  group: THREE.Group;
  stationMesh: THREE.InstancedMesh;
  stationIds: string[];
  samplers: Record<string, PathSampler>;
  tracks: Record<string, TrackProfile>;
  setHidden(hidden: ReadonlySet<string>): void;
  setFocus(lineIds: ReadonlySet<string> | null): void;
  setJourney(j: Journey | null): XZ[] | null;
  setTrainsVisible(v: boolean): void;
  setBusesVisible(v: boolean): void;
  /** Ride mode: world-scale tracks, tunnels and full-size trains. */
  setWorldScale(on: boolean): void;
  /** Meshes to raycast for train picking, and instance → train lookup. */
  pickTrain(ray: THREE.Raycaster): PlacedTrain | null;
  placed: PlacedTrain[];
  /** Follow one train: its car poses are recorded each frame. */
  setFollow(id: string | null): void;
  followPoses: CarPose[];
  update(t: number, period: Period, ppu: number, res: THREE.Vector2, live?: LiveFrame | null, viewFocus?: THREE.Vector3, radius?: number): void;
}

function lineObject(pts: XZ[], y: number, color: THREE.ColorRepresentation): [Line2, LineMaterial] {
  const pos: number[] = [];
  for (const [x, z] of pts) pos.push(x, y, z);
  const geo = new LineGeometry();
  geo.setPositions(pos);
  const mat = new LineMaterial({ color, linewidth: 3, worldUnits: false, transparent: true });
  const obj = new Line2(geo, mat);
  obj.computeLineDistances();
  return [obj, mat];
}

/** PathSampler.at, but extrapolated along the end tangent beyond either end. */
function atExt(sp: PathSampler, d: number, out: number[]) {
  const L = sp.length;
  const c = Math.max(0, Math.min(L, d));
  sp.at(c, out);
  const extra = d - c;
  if (extra) { out[0] += Math.cos(out[2]) * extra; out[1] -= Math.sin(out[2]) * extra; }
}

export function buildTransit(net: Network): TransitLayer {
  const group = new THREE.Group();
  const vis: LineVis[] = [];
  const samplers: Record<string, PathSampler> = {};
  const tracks: Record<string, TrackProfile> = {};

  const busSegs: number[] = [];
  let railIndex = 0;
  const depthLevel = assignDepthLevels(net.lines.map((l) => ({ id: l.id, mode: l.mode, net: l.net })));
  net.lines.forEach((l) => {
    const raw = l.net.path.map(([x, z]) => [x * M, z * M] as XZ);
    // Rail runs on smooth curves (not OSM's straight segments); chainage is preserved.
    const pts = l.mode === 'bus' ? raw : smoothPath(raw, 3, !!l.loop);
    const sampler = new PathSampler(pts, l.mode === 'bus' ? undefined : l.net.length * M);
    samplers[l.id] = sampler;
    if (l.mode === 'bus') {
      // Buses: one merged thin layer instead of hundreds of line objects.
      const y = LINE_Y - 0.2;
      for (let k = 0; k < pts.length - 1; k++) busSegs.push(pts[k][0], y, pts[k][1], pts[k + 1][0], y, pts[k + 1][1]);
      const track = new TrackProfile(l, sampler, y);
      tracks[l.id] = track;
      vis.push({ line: l, sampler, track, y });
      return;
    }
    const y = LINE_Y + railIndex++ * 0.015;
    const track = new TrackProfile(l, sampler, y, depthLevel.get(l.id) ?? 0);
    tracks[l.id] = track;
    const [casing, casingMat] = lineObject(pts, y - 0.005, 0xffffff);
    const [obj, mat] = lineObject(pts, y, l.color);
    casing.renderOrder = 2;
    obj.renderOrder = 3;
    group.add(casing, obj);
    vis.push({ line: l, sampler, track, obj, mat, casing, casingMat, y });
  });
  const visById = new Map(vis.map((v) => [v.line.id, v]));
  solveCorridors(vis.filter((v) => v.line.mode !== 'bus').map((v) => v.track));
  let busMat: LineMaterial | null = null;
  let busLines: LineSegments2 | null = null;
  if (busSegs.length) {
    const g = new LineSegmentsGeometry();
    g.setPositions(busSegs);
    busMat = new LineMaterial({ color: 0x3ba55c, linewidth: 1.5, worldUnits: false, transparent: true, opacity: 0.55 });
    busLines = new LineSegments2(g, busMat);
    busLines.renderOrder = 1;
    group.add(busLines);
  }
  let busesOn = true;
  const isBusStop = net.stations.map((s) => s.lines.every((l) => net.line[l]?.mode === 'bus'));

  // Ride-mode track furniture (ballast, rails, tunnels, platforms) built lazily.
  const rideGroup = new THREE.Group();
  rideGroup.visible = false;
  group.add(rideGroup);
  let rideBuilt = false;

  // Stations: white discs with a dark rim, instanced.
  const stationIds = net.stations.map((s) => s.id);
  const discGeo = new THREE.CylinderGeometry(1, 1, 0.5, 20).translate(0, 0.25, 0);
  const stationMesh = new THREE.InstancedMesh(discGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), stationIds.length);
  const rimMesh = new THREE.InstancedMesh(discGeo, new THREE.MeshBasicMaterial({ color: 0x2b3338 }), stationIds.length);
  stationMesh.renderOrder = rimMesh.renderOrder = 4;
  group.add(rimMesh, stationMesh);
  const stationSize = net.stations.map((s, i) => (isBusStop[i] ? 0.4 : s.lines.length >= 4 ? 1.6 : s.lines.length >= 2 ? 1.25 : 1));

  // Vehicles: articulated cars (cab + middle) per model family.
  const maxCars = net.lines.reduce((a, l) => a + 2 * (Math.ceil(l.prof[0].trip / (Math.min(...Object.values(l.headway)) * 60)) + 2) * (l.cars ?? 8), 0);
  const vehicles = new THREE.Group();
  group.add(vehicles);
  const batches = {
    railCab: new VehicleBatch(railCar(true), maxCars, vehicles),
    railMid: new VehicleBatch(railCar(false), maxCars, vehicles),
    hsCab: new VehicleBatch(highSpeedCar(true), 600, vehicles),
    hsMid: new VehicleBatch(highSpeedCar(false), 4000, vehicles),
    bus: new VehicleBatch(bus(), 3000, vehicles),
    gangway: new VehicleBatch(gangway(), maxCars, vehicles),
  };
  const all = Object.values(batches);
  // instance → placed index, per batch
  const owners = new Map<VehicleBatch, number[]>(all.map((b) => [b, []]));

  // Journey overlay.
  const journeyGroup = new THREE.Group();
  group.add(journeyGroup);
  const journeyMats: LineMaterial[] = [];

  let hidden: ReadonlySet<string> = new Set();
  let focus: ReadonlySet<string> | null = null;
  let lastPpu = -1;
  let world = false;
  const placed: PlacedTrain[] = [];
  let followId: string | null = null;
  let lastCrowd = performance.now();
  let cullFocus: THREE.Vector3 | null = null, cullR2 = Infinity, lowDetail = false, frameCount = 0;
  const followPoses: CarPose[] = [];
  const trains: TrainState[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const a3 = [0, 0, 0], b3 = [0, 0, 0];
  const dimColor = new THREE.Color(0xdde3e0);
  const bodyC = new THREE.Color();

  function layoutStations(ppu: number) {
    const k = Math.max(0.9, 5 / ppu); // keep ~5 px minimum radius
    net.stations.forEach((st, i) => {
      const r = stationSize[i] * k;
      // Bus stops only when buses are shown and the map is zoomed in.
      const visible = isBusStop[i] ? busesOn && ppu > 1.6 : st.lines.some((l) => !hidden.has(l));
      const sc = visible ? 1 : 0;
      m4.compose(v.set(st.pos[0] * M, LINE_Y + 0.4, st.pos[1] * M), q.identity(), s.set(r * sc, sc, r * sc));
      stationMesh.setMatrixAt(i, m4);
      m4.compose(v.set(st.pos[0] * M, LINE_Y + 0.35, st.pos[1] * M), q.identity(), s.set((r + 0.35 * k) * sc, sc, (r + 0.35 * k) * sc));
      rimMesh.setMatrixAt(i, m4);
    });
    stationMesh.instanceMatrix.needsUpdate = rimMesh.instanceMatrix.needsUpdate = true;
    stationMesh.computeBoundingSphere();
  }

  function applyVisibility() {
    for (const lv of vis) {
      if (!lv.obj || !lv.casing || !lv.mat || !lv.casingMat) continue;
      const shown = !hidden.has(lv.line.id);
      lv.obj.visible = lv.casing.visible = shown && !world;
      const dim = focus && !focus.has(lv.line.id);
      lv.mat.opacity = dim ? 0.18 : 1;
      lv.casingMat.opacity = dim ? 0.1 : 0.9;
    }
    if (busLines && busMat) { busLines.visible = busesOn && !world; busMat.opacity = focus && ![...focus].some((id) => net.line[id]?.mode === 'bus') ? 0.15 : 0.55; }
    for (const lv of vis) lv.track.setVisible(!hidden.has(lv.line.id));
    lastPpu = -1;
  }

  /**
   * Places each car of a train at its own point on the track, angled between
   * its two bogies, so trains bend smoothly round curves.
   */
  function placeTrain(tr: TrainState, k: number) {
    const lv = visById.get(tr.line.id);
    if (!lv) return;
    const l = tr.line;
    const isBus = l.mode === 'bus';
    const hs = l.mode === 'highspeed';
    const cab = isBus ? batches.bus : hs ? batches.hsCab : batches.railCab;
    const mid = isBus ? batches.bus : hs ? batches.hsMid : batches.railMid;
    const carLen = cab.model.length;
    // Far away a train is one coloured block; up close every car is drawn.
    const nCars = isBus || lowDetail ? 1 : Math.min(l.cars ?? 8, 16);
    const blockScale = lowDetail && !isBus ? Math.min(l.cars ?? 8, 16) * 0.9 : 1;
    if (cullFocus && tr.id !== followId) {
      lv.sampler.at(Math.max(0, Math.min(lv.sampler.length, tr.d * M)), a3);
      const dx = a3[0] - cullFocus.x, dz = a3[1] - cullFocus.z;
      if (dx * dx + dz * dz > cullR2) return;
    }
    const L = lv.sampler.length;
    const sign = tr.dir === 0 ? 1 : -1; // travel direction along the chainage
    const side = (tr.dir ? -0.5 : 0.5) * Math.min(k, 2.5) * (isBus ? 0.6 : 1);
    const dim = !!focus && !focus.has(l.id);
    c.set(l.livery?.band ?? (isBus ? '#3BA55C' : l.color));
    bodyC.set(l.livery?.body ?? (isBus ? '#F1EDDF' : '#DCE1E4'));
    if (dim) { c.lerp(dimColor, 0.8); bodyC.lerp(dimColor, 0.6); }
    const headD = tr.d * M;
    let headInfo: PlacedTrain | null = null;
    for (let i = 0; i < nCars; i++) {
      const front = headD - sign * i * (carLen + CAR_GAP);
      const back = front - sign * carLen * blockScale;
      const wrap = (d: number) => (l.loop ? ((d % L) + L) % L : Math.max(0, Math.min(L, d)));
      // Past a terminus, extend straight along the end of the track (cars never stack up).
      atExt(lv.sampler, l.loop ? wrap(front) : front, a3);
      atExt(lv.sampler, l.loop ? wrap(back) : back, b3);
      // Heading points from the rear bogie to the front bogie.
      let dx = a3[0] - b3[0], dz = a3[1] - b3[1];
      if (Math.abs(dx) + Math.abs(dz) < 1e-6) { dx = Math.cos(a3[2]) * sign; dz = -Math.sin(a3[2]) * sign; }
      const ang = Math.atan2(-dz, dx);
      const cx = (a3[0] + b3[0]) / 2, cz = (a3[1] + b3[1]) / 2;
      const nx = Math.sin(a3[2]), nz = Math.cos(a3[2]); // perpendicular to the track tangent
      const dMid = wrap((front + back) / 2);
      const y = lv.track.yAt(dMid) + (world ? (l.mode === 'monorail' ? 0 : 0.035) : 0.1);
      const lat = side + lv.track.latAt(dMid);
      v.set(cx + nx * lat, y, cz + nz * lat);
      // Rear cab car faces backwards.
      const isHead = i === 0, isTail = i === nCars - 1 && nCars > 1;
      q.setFromAxisAngle(up, isTail ? ang + Math.PI : ang);
      const ks = world ? 1 : k;
      m4.compose(v, q, s.set((world ? 1 : Math.min(k, 1.15)) * blockScale, ks, ks));
      if (tr.id === followId) followPoses.push({ x: v.x, y, z: v.z, ang, len: carLen });
      // Gangway at the coupling behind this car, angled along the track there (bisects the two coaches).
      if (!lowDetail && !isBus && i < nCars - 1) {
        const dj = l.loop ? wrap(back - sign * CAR_GAP / 2) : back - sign * CAR_GAP / 2;
        atExt(lv.sampler, dj, b3);
        const jl = side + lv.track.latAt(wrap(dj));
        v.set(b3[0] + Math.sin(b3[2]) * jl, lv.track.yAt(wrap(dj)) + (world ? (l.mode === 'monorail' ? 0 : 0.035) : 0.1), b3[1] + Math.cos(b3[2]) * jl);
        q.setFromAxisAngle(up, b3[2]);
        m4.compose(v, q, s.set(1, ks, ks));
        batches.gangway.push(m4, c, bodyC);
      }
      const batch = isHead || isTail ? cab : mid;
      const idx = batch.push(m4, c, bodyC);
      if (idx >= 0) owners.get(batch)![idx] = placed.length;
      if (isHead) headInfo = { state: tr, x: v.x, y, z: v.z, ang, len: carLen, underground: lv.track.undergroundAt(wrap(headD)) };
    }
    if (headInfo) placed.push(headInfo);
  }

  return {
    group,
    stationMesh,
    stationIds,
    samplers,
    tracks,
    placed,
    followPoses,
    setFollow(id) { followId = id; },
    setHidden(h) { hidden = h; applyVisibility(); },
    setFocus(f) { focus = f; applyVisibility(); },
    setTrainsVisible(on) { vehicles.visible = on; },
    setBusesVisible(on) { busesOn = on; applyVisibility(); },
    setWorldScale(on) {
      if (on === world) return;
      world = on;
      if (on && !rideBuilt) {
        for (const lv of vis) {
          if (lv.line.mode === 'bus') continue;
          const rg = lv.track.buildRideMeshes(net);
          rg.userData.track = lv.track;
          rideGroup.add(rg);
        }
        rideBuilt = true;
      }
      rideGroup.visible = on;
      for (const lv of vis) lv.track.setWorld(on);
      stationMesh.visible = rimMesh.visible = !on;
      for (const m of journeyMats) { m.worldUnits = on; m.needsUpdate = true; }
      journeyGroup.visible = !on;
      applyVisibility();
    },
    pickTrain(ray) {
      if (!vehicles.visible) return null;
      for (const b of all) {
        for (const mesh of [b.body, b.livery, b.neutral]) {
          const hit = ray.intersectObject(mesh, false)[0];
          if (hit?.instanceId !== undefined) {
            const p = placed[owners.get(b)![hit.instanceId]];
            if (p) return p;
          }
        }
      }
      return null;
    },
    setJourney(j) {
      journeyGroup.clear();
      journeyMats.splice(0).forEach((m) => m.dispose());
      if (!j) return null;
      const allPts: XZ[] = [];
      for (const leg of j.legs) {
        const l = leg.line;
        const sampler = samplers[l.id];
        if (!sampler) continue;
        const stops = l.net.stops;
        const idxOf = (id: string) => stops.findIndex((x) => x.station === id);
        const pts: XZ[] = [];
        for (let i = 0; i < leg.stops.length - 1; i++) {
          const ia = idxOf(leg.stops[i]), ib = idxOf(leg.stops[i + 1]);
          if (ia < 0 || ib < 0) continue;
          const a = stops[ia].d * M, b = stops[ib].d * M;
          const L = sampler.length;
          let seg: XZ[];
          if (l.loop && Math.abs(b - a) > L / 2) {
            seg = a > b ? [...sampler.slice(a, L), ...sampler.slice(0, b)] : [...sampler.slice(a, 0), ...sampler.slice(L, b)];
          } else seg = sampler.slice(a, b);
          pts.push(...seg);
        }
        if (pts.length < 2) continue;
        allPts.push(...pts);
        const [cas, cmat] = lineObject(pts, LINE_Y + 0.9, 0xffffff);
        const [obj, mat] = lineObject(pts, LINE_Y + 1, l.mode === 'bus' ? '#3BA55C' : l.color);
        cas.renderOrder = 6; obj.renderOrder = 7;
        journeyGroup.add(cas, obj);
        journeyMats.push(cmat, mat);
        cmat.userData.casing = true;
      }
      lastPpu = -1;
      return allPts;
    },
    update(t, period, ppu, res, live, viewFocus, radius = Infinity) {
      cullFocus = viewFocus ?? null;
      // Ride mode: hide track/station geometry of lines that are nowhere near the camera.
      if (world && viewFocus && frameCount++ % 20 === 0) {
        for (const rg of rideGroup.children) {
          const tr = rg.userData.track as TrackProfile | undefined;
          if (!tr) continue;
          let near = false;
          for (let d = 0; d <= tr.sampler.length && !near; d += 8) {
            tr.sampler.at(d, a3);
            near = (a3[0] - viewFocus.x) ** 2 + (a3[1] - viewFocus.z) ** 2 < 250 * 250;
          }
          rg.visible = near && !hidden.has(tr.line.id);
        }
      }
      cullR2 = radius * radius;
      lowDetail = !world && ppu < 2.5;
      if (ppu !== lastPpu) {
        const base = Math.max(3.5, Math.min(10, 1.3 * ppu));
        for (const lv of vis) {
          if (!lv.mat || !lv.casingMat) continue;
          const w = MODE_W[lv.line.mode] / 1.4;
          lv.mat.linewidth = base * w * (focus?.has(lv.line.id) ? 1.7 : 1);
          lv.casingMat.linewidth = lv.mat.linewidth + 2;
          lv.mat.resolution.copy(res);
          lv.casingMat.resolution.copy(res);
        }
        if (busMat) { busMat.linewidth = Math.max(1.2, Math.min(4, 0.6 * ppu)); busMat.resolution.copy(res); }
        for (const m of journeyMats) {
          m.linewidth = m.userData.casing ? base * 2.2 + 4 : base * 2.2;
          m.resolution.copy(res);
        }
        layoutStations(ppu);
        lastPpu = ppu;
      }
      placed.length = 0;
      followPoses.length = 0;
      all.forEach((b) => b.begin());
      if (vehicles.visible) {
        trains.length = 0;
        const showBus = (l: Line) => l.mode !== 'bus' || (busesOn && ppu > 0.9);
        for (const lv of vis) if (!hidden.has(lv.line.id) && !live?.lines.has(lv.line.id) && showBus(lv.line)) trainsOn(lv.line, t, period, trains);
        if (live) for (const tr of live.trains) if (!hidden.has(tr.line.id) && showBus(tr.line)) trains.push(tr);
        dispatch(trains); // block separation: no train runs into the one ahead
        // Platform life in ride mode: which stations have a train standing in them.
        if (world && viewFocus) {
          const dwell = new Map<string, Set<number>>();
          for (const tr of trains) {
            const stops = tr.line.net.stops;
            for (let i = 0; i < stops.length; i++) if (Math.abs(stops[i].d - tr.d) < 15) { (dwell.get(tr.line.id) ?? dwell.set(tr.line.id, new Set()).get(tr.line.id)!).add(i); break; }
          }
          const dtc = Math.min(0.1, Math.max(0, (performance.now() - lastCrowd) / 1000));
          lastCrowd = performance.now();
          for (const rg of rideGroup.children) {
            const tp = rg.userData.track as TrackProfile | undefined;
            if (tp && rg.visible) tp.animateCrowds(dwell.get(tp.line.id) ?? EMPTY, dtc);
          }
        }
        const k = Math.max(1, 2.6 / (0.3 * ppu)); // keep trains a few pixels wide when zoomed out
        for (const tr of trains) placeTrain(tr, k);
      }
      all.forEach((b) => b.end());
    },
  };
}
