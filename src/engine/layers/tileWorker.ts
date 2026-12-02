/// <reference lib="webworker" />
import { extrudeOne, newExtruded } from './extrude';

/**
 * Fetches one building tile from our server (/api/buildings, see server/buildings.ts),
 * projects it into the city's local frame and extrudes it, off the main thread.
 */
interface Job { id: number; url: string; x: number; y: number; z: number; center: [number, number]; est: number }
const M = 0.1;

self.onmessage = async (ev: MessageEvent<Job>) => {
  const { id, url, x, y, z, center, est } = ev.data;
  const out = newExtruded();
  let ok = false;
  try {
    const res = await fetch(url);
    if (res.ok) {
      const v = new DataView(await res.arrayBuffer());
      const n2 = 2 ** z, kx = 111_320 * Math.cos((center[0] * Math.PI) / 180);
      let o = 0, k = 0;
      while (o + 6 <= v.byteLength) {
        const n = v.getUint16(o, true), hdm = v.getUint16(o + 2, true), bdm = v.getUint16(o + 4, true);
        o += 6;
        const ring: [number, number][] = [];
        for (let i = 0; i < n; i++) {
          const lon = ((x + v.getUint16(o, true) / 65535) / n2) * 360 - 180;
          const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + v.getUint16(o + 2, true) / 65535)) / n2))) * 180) / Math.PI;
          ring.push([(lon - center[1]) * kx * M, -(lat - center[0]) * 110_574 * M]);
          o += 4;
        }
        k++;
        // Unknown height (untagged OSM building): a plausible estimate, varied per building.
        const h = hdm > 0 ? hdm / 10 : est * (0.7 + ((k * 2654435761) % 1000) / 1600);
        extrudeOne(out, ring, h * M, (bdm / 10) * M, k);
      }
      ok = true;
    }
  } catch { /* server offline: the generated city stays */ }
  const P = new Float32Array(out.pos), N = new Float32Array(out.nor), C = new Float32Array(out.col);
  (self as unknown as Worker).postMessage({ id, ok, pos: P, nor: N, col: C, foot: out.foot }, [P.buffer, N.buffer, C.buffer]);
};
