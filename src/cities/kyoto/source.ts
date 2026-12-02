import type { LatLon } from '../../core/projection';

export const SOURCE = {
  center: [35.0018, 135.7600] as LatLon, // Shijō-Karasuma
  bbox: [34.92, 135.65, 35.08, 135.83] as [number, number, number, number],
  minParkAreaM2: 15_000,
  minWaterAreaM2: 3_000,
};
