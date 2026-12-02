import type { LatLon } from '../../core/projection';

export const SOURCE = {
  center: [51.5074, -0.1278] as LatLon, // Charing Cross
  bbox: [51.40, -0.36, 51.62, 0.10] as [number, number, number, number],
  minParkAreaM2: 20_000,
  minWaterAreaM2: 5_000,
};
