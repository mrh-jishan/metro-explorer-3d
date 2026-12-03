import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AirportPlan } from '../../core/types';
import type { XZ } from '../../core/projection';
import { M, flatPolygons } from '../util';

/**
 * Airports from real OpenStreetMap ground plans: concrete aprons, taxiways
 * with yellow centre lines, and runways with edge lines, dashed centre line,
 * threshold "piano keys" and the runway numbers at each end. Terminals are
 * extruded, and hidden when real 3D buildings take over (they include them).
 */
export interface AirportLayer {
  group: THREE.Group;
  setRealBuildings(on: boolean): void;
}

// Heights above the ground plane (roads sit at 0.1 to 0.112).
const Y = { apron: 0.094, taxi: 0.098, runway: 0.114, mark: 0.118, taxiLine: 0.116 };

/** A flat strip along a polyline (metres), at height y (world units). */
function strip(pts: XZ[], w: number, y: number, offset = 0): THREE.BufferGeometry | null {
  if (pts.length < 2) return null;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const nx = -dz / len, nz = dx / len;
    // Extend each segment by half the width so joints overlap without gaps.
    const ex = (dx / len) * (offset ? 0 : w / 2), ez = (dz / len) * (offset ? 0 : w / 2);
    const o = offset;
    const quad = [
      [ax - ex + nx * (o - w / 2), az - ez + nz * (o - w / 2)], [ax - ex + nx * (o + w / 2), az - ez + nz * (o + w / 2)],
      [bx + ex + nx * (o + w / 2), bz + ez + nz * (o + w / 2)], [bx + ex + nx * (o - w / 2), bz + ez + nz * (o - w / 2)],
    ];
    const base = pos.length / 3;
    for (const [x, z] of quad) pos.push(x * M, y, z * M);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Dashes along a straight-ish polyline: dash / gap lengths in metres. */
function dashes(pts: XZ[], dash: number, gap: number, skipEnds: number): XZ[][] {
  const out: XZ[][] = [];
  const total = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const at = (d: number): XZ => {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (acc + l >= d) { const k = (d - acc) / l; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
      acc += l;
    }
    return pts[pts.length - 1];
  };
  for (let d = skipEnds; d + dash < total - skipEnds; d += dash + gap) out.push([at(d), at(d + dash)]);
  return out;
}

/** Runway number texture (e.g. "34L"), white on transparent. */
const numCache = new Map<string, THREE.Texture>();
function numberTex(text: string) {
  let t = numCache.get(text);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const m = /^(\d{1,2})([LRC]?)$/.exec(text);
  if (m && m[2]) { x.font = '700 92px system-ui, sans-serif'; x.fillText(m[2], 128, 64); x.font = '700 120px system-ui, sans-serif'; x.fillText(m[1].padStart(2, '0'), 128, 180); }
  else { x.font = '700 120px system-ui, sans-serif'; x.fillText(text.padStart(2, '0'), 128, 128); }
  t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  numCache.set(text, t);
  return t;
}

export function buildAirports(plans: AirportPlan[]): AirportLayer {
  const group = new THREE.Group();
  group.name = 'airports';
  const terminals = new THREE.Group();
  // Depth priority above every terrain layer (they use offsets down to about -10).
  const off = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
  const mats = {
    apron: new THREE.MeshLambertMaterial({ color: 0xc4c8cc, ...off(14) }),
    taxi: new THREE.MeshLambertMaterial({ color: 0x8f969c, ...off(16) }),
    runway: new THREE.MeshLambertMaterial({ color: 0x3e4449, ...off(18) }),
    white: new THREE.MeshBasicMaterial({ color: 0xf8fafc, ...off(20) }),
    yellow: new THREE.MeshBasicMaterial({ color: 0xf2c230, ...off(19) }),
    terminal: new THREE.MeshLambertMaterial({ color: 0x9fb4c4 }),
    roof: new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  };
  const geos: Record<'apron' | 'taxi' | 'runway' | 'white' | 'yellow', THREE.BufferGeometry[]> = { apron: [], taxi: [], runway: [], white: [], yellow: [] };
  const push = (k: keyof typeof geos, g: THREE.BufferGeometry | null) => { if (g) geos[k].push(g); };

  for (const a of plans) {
    const ap = flatPolygons(a.aprons.map((r) => [r]));
    if (ap) { ap.translate(0, Y.apron, 0); geos.apron.push(ap); }
    for (const t of a.taxiways) { push('taxi', strip(t.pts, t.w, Y.taxi)); push('yellow', strip(t.pts, 0.9, Y.taxiLine)); }
    for (const r of a.runways) {
      push('runway', strip(r.pts, r.w, Y.runway));
      // Edge lines and the dashed centre line.
      push('white', strip(r.pts, 1.5, Y.mark, r.w / 2 - 1.5));
      push('white', strip(r.pts, 1.5, Y.mark, -(r.w / 2 - 1.5)));
      for (const d of dashes(r.pts, 30, 20, 160)) push('white', strip(d, 1.2, Y.mark));
      // Ends: piano keys and the runway number (read when approaching that end).
      const ends: [XZ, XZ][] = [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]];
      const refs = (r.ref ?? '').split('/').map((s) => s.trim()).filter(Boolean);
      for (const [p, q] of ends) {
        const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz) || 1;
        const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
        const keys = Math.max(4, Math.floor((r.w - 8) / 4));
        for (let i = 0; i < keys; i++) {
          const o = -r.w / 2 + 4 + (i + 0.5) * ((r.w - 8) / keys);
          if (Math.abs(o) < 2.5) continue; // gap on the centre line
          push('white', strip([[p[0] + ux * 6 + nx * o, p[1] + uz * 6 + nz * o], [p[0] + ux * 50 + nx * o, p[1] + uz * 6 * 0 + uz * 50 + nz * o]], 1.8, Y.mark));
        }
        // Bearing of travel from this end (0 = north, clockwise); north is -z.
        const bearing = (Math.atan2(ux, -uz) * 180 / Math.PI + 360) % 360;
        const want = Math.round(bearing / 10) || 36;
        const ref = refs.length ? refs.reduce((best, s) => { const n = parseInt(s, 10); const d = Math.min(Math.abs(n - want), 36 - Math.abs(n - want)); return d < best.d ? { s, d } : best; }, { s: refs[0], d: 99 }).s : String(want).padStart(2, '0');
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(r.w * 0.55 * M, r.w * 0.55 * M), new THREE.MeshBasicMaterial({ map: numberTex(ref), transparent: true, depthWrite: false, ...off(21) }));
        plane.rotation.x = -Math.PI / 2;
        plane.rotation.z = -Math.atan2(ux, -uz); // text "up" points along the runway, away from this end
        plane.rotation.order = 'XYZ';
        const cx = p[0] + ux * 90, cz = p[1] + uz * 90;
        plane.position.set(cx * M, Y.mark + 0.002, cz * M);
        group.add(plane);
      }
    }
    for (const t of a.terminals) {
      if (t.pts.length < 4) continue;
      const shape = new THREE.Shape(t.pts.map(([x, z]) => new THREE.Vector2(x * M, -z * M)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: t.h * M, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, [mats.roof, mats.terminal]);
      m.castShadow = true; m.receiveShadow = true;
      terminals.add(m);
    }
  }
  for (const k of Object.keys(geos) as (keyof typeof geos)[]) {
    if (!geos[k].length) continue;
    const merged = mergeGeometries(geos[k].map((g) => (g.index ? g : g)), false);
    geos[k].forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.receiveShadow = k !== 'white' && k !== 'yellow';
    mesh.renderOrder = k === 'white' || k === 'yellow' ? 2 : 1;
    group.add(mesh);
  }
  group.add(terminals);
  return { group, setRealBuildings(on) { terminals.visible = !on; } };
}
