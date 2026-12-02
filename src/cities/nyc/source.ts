import type { LatLon } from '../../core/projection';

export const SOURCE = {
  center: [40.7549, -73.984] as LatLon, // Midtown Manhattan
  /** south, west, north, east */
  bbox: [40.57, -74.05, 40.9, -73.75] as [number, number, number, number],
  minParkAreaM2: 20_000,
  minWaterAreaM2: 5_000,
};
