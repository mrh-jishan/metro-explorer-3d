import type { LatLon } from '../../core/projection';

export const SOURCE = {
  center: [34.6937, 135.5005] as LatLon, // between Umeda and Namba
  /** south, west, north, east */
  bbox: [34.58, 135.38, 34.78, 135.6] as [number, number, number, number],
  minParkAreaM2: 15_000,
  minWaterAreaM2: 3_000,
};
