import type { LatLon } from '../../core/projection';

/** Import settings for scripts/import-osm.ts. */
export const SOURCE = {
  center: [35.6812, 139.7671] as LatLon, // Tokyo Station
  /** south, west, north, east */
  bbox: [35.53, 139.6, 35.79, 139.9] as [number, number, number, number],
  minParkAreaM2: 15_000,
  minWaterAreaM2: 3_000,
};
