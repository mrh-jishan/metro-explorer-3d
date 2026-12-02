/// <reference lib="webworker" />
/**
 * Off-main-thread tile processing: drops every building (by batch id) onto
 * street level, assigns a facade tint, and reports footprints for the
 * occlusion height grid. Positions are in the mesh's local space; `e` is its
 * world matrix (column-major).
 */
const PALETTE = [[0.957, 0.957, 0.945], [0.925, 0.933, 0.914], [0.902, 0.914, 0.902], [0.945, 0.929, 0.902]];

interface Job { id: number; pos: Float32Array; batch: Float32Array | null; e: number[]; inv3: number[] }

self.onmessage = (ev: MessageEvent<Job>) => {
  const { id, pos, batch, e, inv3 } = ev.data;
  const n = pos.length / 3;
  const minY = new Map<number, number>();
  const ext = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const b = batch ? batch[i] : 0;
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
    const x = e[0] * px + e[4] * py + e[8] * pz + e[12], z = e[2] * px + e[6] * py + e[10] * pz + e[14];
    const m = minY.get(b);
    if (m === undefined || y < m) minY.set(b, y);
    const r = ext.get(b);
    if (!r) ext.set(b, [x, z, x, z, y]);
    else { if (x < r[0]) r[0] = x; if (z < r[1]) r[1] = z; if (x > r[2]) r[2] = x; if (z > r[3]) r[3] = z; if (y > r[4]) r[4] = y; }
  }
  // World-space shift (0, -minY, 0) expressed in local space via the inverse 3x3 (column-major).
  const shift = new Map<number, [number, number, number]>();
  for (const [b, y] of minY) shift.set(b, [inv3[3] * -y, inv3[4] * -y, inv3[5] * -y]);
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const b = batch ? batch[i] : 0;
    const s = shift.get(b)!;
    pos[i * 3] += s[0]; pos[i * 3 + 1] += s[1]; pos[i * 3 + 2] += s[2];
    const c = PALETTE[b % PALETTE.length];
    colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
  }
  const footprints: number[] = [];
  for (const [b, r] of ext) footprints.push(r[0], r[1], r[2], r[3], r[4] - (minY.get(b) ?? 0));
  (self as unknown as Worker).postMessage({ id, pos, colors, footprints }, [pos.buffer, colors.buffer]);
};
