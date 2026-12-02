import type { LatLon } from '../../core/projection';

export const SOURCE = {
  center: [37.5547, 126.9707] as LatLon, // Seoul Station
  bbox: [37.45, 126.80, 37.69, 127.17] as [number, number, number, number],
  minParkAreaM2: 20_000,
  minWaterAreaM2: 5_000,
};
