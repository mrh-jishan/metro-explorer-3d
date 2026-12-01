import * as THREE from 'three';

/**
 * Coarse max-height grid of buildings (world units, 1 cell = 20 m). Used for
 * camera occlusion checks: marching a ray through a grid is microseconds,
 * versus milliseconds for raycasting building triangles.
 */
export class HeightField {
  private readonly cell = 2;
  private readonly x0: number;
  private readonly z0: number;
  private readonly W: number;
  private readonly H: number;
  private readonly data: Float32Array;

  constructor(minX: number, minZ: number, maxX: number, maxZ: number) {
    this.x0 = minX; this.z0 = minZ;
    this.W = Math.ceil((maxX - minX) / this.cell) + 1;
    this.H = Math.ceil((maxZ - minZ) / this.cell) + 1;
    this.data = new Float32Array(this.W * this.H);
  }

  /** Raise every cell overlapping the rectangle to at least `h`. */
  raise(x0: number, z0: number, x1: number, z1: number, h: number) {
    const i0 = Math.max(0, Math.floor((x0 - this.x0) / this.cell)), i1 = Math.min(this.W - 1, Math.floor((x1 - this.x0) / this.cell));
    const j0 = Math.max(0, Math.floor((z0 - this.z0) / this.cell)), j1 = Math.min(this.H - 1, Math.floor((z1 - this.z0) / this.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.W + i; if (h > this.data[k]) this.data[k] = h; }
  }

  at(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? 0 : this.data[j * this.W + i];
  }

  /** Fraction (0..1) of the segment from→to that is clear before a building blocks it. */
  clearFraction(from: THREE.Vector3, to: THREE.Vector3): number {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / (this.cell * 0.5)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (this.at(from.x + dx * t, from.z + dz * t) > from.y + dy * t) return Math.max(0, t - 1 / steps);
    }
    return 1;
  }
}
