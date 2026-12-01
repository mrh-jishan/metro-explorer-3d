import * as THREE from 'three';
import type { Period, RoadClass, TerrainData } from '../../core/types';
import { M, PathSampler, mulberry32 } from '../util';
import { roadCar, VehicleBatch, type CarKind } from '../models';

/** Share of the car pool on the road in each period. */
const DENSITY: Record<Period, number> = { peak: 1, day: 0.65, evening: 0.75, night: 0.18 };
const SPEED: Record<RoadClass, number> = { motorway: 2.2, trunk: 1.4, primary: 1.1 }; // units/s (×10 m/s): ~80, 50, 40 km/h
/** Lane centre offsets from the road centre line (units). Japan drives on the left. */
export const LANES: Record<RoadClass, number[]> = { motorway: [0.38, 0.95], trunk: [0.3, 0.78], primary: [0.38] };
export const ROAD_Y: Record<RoadClass, number> = { motorway: 0.14, trunk: 0.13, primary: 0.12 };
const MAX_CARS = 6000;
const WHITE_PLATE = new THREE.Color(0xf4f4f0);

interface Car { road: number; s: number; dir: 1 | -1; lane: number; speed: number; kind: CarKind; color: THREE.Color }

export interface TrafficLayer {
  group: THREE.Group;
  /** `focus`/`radius`: only cars near the camera are positioned and drawn. */
  update(dt: number, period: Period, visible: boolean, focus?: THREE.Vector3, radius?: number): void;
}

const PAINT = [0xffffff, 0xf2f2f0, 0x1f2328, 0x9aa3a8, 0xc8ccd0, 0x23415f, 0x8c1d1d, 0x3d5a40];
const TAXI = [0x1b1b1d, 0xf2c231, 0x2f7a4a, 0xe07b2a, 0x1f3f78];

export function buildTraffic(t: TerrainData): TrafficLayer {
  const group = new THREE.Group();
  const roads = t.roads.map((r) => ({ c: r.c, sampler: new PathSampler(r.p.map(([x, z]) => [x * M, z * M])) })).filter((r) => r.sampler.length > 10);
  const weight = (c: RoadClass) => (c === 'motorway' ? 1.8 : c === 'trunk' ? 1.3 : 1);
  const total = roads.reduce((a, r) => a + r.sampler.length * weight(r.c), 0);
  const rand = mulberry32(7);
  const cars: Car[] = [];
  roads.forEach((r, i) => {
    const n = Math.round(((r.sampler.length * weight(r.c)) / total) * MAX_CARS);
    for (let k = 0; k < n; k++) {
      const roll = rand();
      const kind: CarKind = roll < 0.22 ? 'taxi' : roll < 0.38 ? 'van' : 'sedan';
      const pal = kind === 'taxi' ? TAXI : kind === 'van' ? [0xffffff, 0xe9ecee, 0xc5cbd0] : PAINT;
      const lanes = LANES[r.c];
      cars.push({
        road: i, s: rand() * r.sampler.length, dir: rand() < 0.5 ? 1 : -1, lane: lanes[Math.floor(rand() * lanes.length)],
        speed: SPEED[r.c] * (0.8 + rand() * 0.35) * (kind === 'van' ? 0.92 : 1), kind,
        color: new THREE.Color(pal[Math.floor(rand() * pal.length)]),
      });
    }
  });
  // Shuffle so lowering the visible count thins traffic evenly everywhere.
  for (let i = cars.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cars[i], cars[j]] = [cars[j], cars[i]]; }

  const batches: Record<CarKind, VehicleBatch> = {
    sedan: new VehicleBatch(roadCar('sedan'), MAX_CARS, group),
    taxi: new VehicleBatch(roadCar('taxi'), MAX_CARS, group),
    van: new VehicleBatch(roadCar('van'), MAX_CARS, group),
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const a3 = [0, 0, 0], b3 = [0, 0, 0];
  let shown = 0;
  return {
    group,
    update(dt, period, visible, focus, radius = Infinity) {
      const r2 = radius * radius;
      group.visible = visible;
      if (!visible) return;
      const target = Math.floor(cars.length * DENSITY[period]);
      shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), 60);
      const slow = period === 'peak' ? 0.6 : period === 'night' ? 1.25 : 1;
      for (const b of Object.values(batches)) b.begin();
      for (let i = 0; i < shown; i++) {
        const car = cars[i];
        const r = roads[car.road];
        const L = r.sampler.length;
        car.s += car.dir * car.speed * slow * Math.min(dt, 0.1);
        if (car.s > L || car.s < 0) { car.s = (car.s + L) % L; }
        if (focus && r2 < Infinity) {
          r.sampler.at(car.s, a3);
          const dx = a3[0] - focus.x, dz = a3[1] - focus.z;
          if (dx * dx + dz * dz > r2) continue;
        }
        // Heading from points just ahead/behind → smooth steering through corners.
        r.sampler.at(Math.min(L, car.s + 0.35 * car.dir), a3);
        r.sampler.at(Math.max(0, Math.min(L, car.s - 0.35 * car.dir)), b3);
        const dx = a3[0] - b3[0], dz = a3[1] - b3[1];
        const ang = Math.atan2(-dz, dx);
        const cx = (a3[0] + b3[0]) / 2, cz = (a3[1] + b3[1]) / 2;
        // Left-hand traffic: the travel-direction lane sits on the driver's left.
        const lx = -Math.sin(ang), lz = -Math.cos(ang);
        v.set(cx + lx * car.lane, ROAD_Y[r.c], cz + lz * car.lane);
        q.setFromAxisAngle(up, ang);
        m4.compose(v, q, one);
        batches[car.kind].push(m4, WHITE_PLATE, car.color);
      }
      for (const b of Object.values(batches)) b.end();
    },
  };
}
