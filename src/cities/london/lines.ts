import type { LineMeta, Operator } from '../../core/types';

// Fares in pence (pay-as-you-go, off-peak, approximate). The UI formats GBP.
export const OPERATORS: Operator[] = [
  { id: 'tfl', name: 'Transport for London', nameLocal: 'TfL', fares: [{ upToKm: 6, yen: 280 }, { upToKm: 12, yen: 290 }, { upToKm: 20, yen: 330 }, { upToKm: 999, yen: 380 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });
const T = (id: string, osm: number, name: string, color: string, hw = H(3, 4, 6, 15), cars = 8, mode: 'metro' | 'rail' = 'metro', badge?: string): LineMeta => ({
  id, osm, name, nameLocal: name, badge, osmTunnels: true, operator: 'tfl', color, mode, headway: hw, speedKmh: mode === 'rail' ? 60 : 38, cars,
  livery: { body: '#E8E8E6', band: color },
});

// Line ids are TfL line ids (Unified API), so realtime arrivals map directly.
export const LINES: LineMeta[] = [
  T('bakerloo', 102771, 'Bakerloo line', '#B36305', H(3, 4, 6, 15), 7, 'metro', 'Bak'),
  T('central', 102768, 'Central line', '#E32017', H(2, 3, 5, 10), 8, 'metro', 'Cen'),
  T('circle', 102769, 'Circle line', '#FFD300', H(5, 8, 10, 15), 7, 'metro', 'Cir'),
  T('district', 102770, 'District line', '#00782A', H(3, 4, 6, 15), 7, 'metro', 'Dis'),
  T('hammersmith-city', 102787, 'Hammersmith & City line', '#F3A9BB', H(5, 8, 10, 15), 7, 'metro', 'H&C'),
  T('jubilee', 102773, 'Jubilee line', '#A0A5A9', H(2, 3, 5, 10), 7, 'metro', 'Jub'),
  T('metropolitan', 102783, 'Metropolitan line', '#9B0056', H(4, 6, 8, 15), 8, 'metro', 'Met'),
  T('northern', 15345228, 'Northern line (Charing Cross)', '#000000', H(2, 4, 5, 10), 6, 'metro', 'Nor'),
  T('northern-bank', 7702971, 'Northern line (Bank)', '#000000', H(3, 4, 6, 10), 6, 'metro', 'Nor'),
  T('piccadilly', 102788, 'Piccadilly line', '#003688', H(2, 4, 5, 10), 6, 'metro', 'Pic'),
  T('victoria', 6354921, 'Victoria line', '#0098D4', H(2, 2, 4, 10), 8, 'metro', 'Vic'),
  T('waterloo-city', 102762, 'Waterloo & City line', '#95CDBA', H(3, 5, 8, 30), 4, 'metro', 'W&C'),
  T('elizabeth', 14773912, 'Elizabeth line', '#6950A1', H(3, 5, 8, 15), 9, 'rail', 'Eli'),
];

export const STATION_MERGES: [string, string][] = [];
export const STATION_NAME_FIXES: Record<string, string> = {};
export const THROUGH_SERVICES: { a: string; aStation: string; b: string; bStation: string; sec: number; note: string }[] = [];
