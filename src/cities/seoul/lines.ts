import type { LineMeta, Operator } from '../../core/types';

// Fares in won (T-money, approximate: base fare plus distance surcharges).
export const OPERATORS: Operator[] = [
  { id: 'seoul-metro', name: 'Seoul Metropolitan Subway', nameLocal: '수도권 전철', fares: [{ upToKm: 10, yen: 1400 }, { upToKm: 15, yen: 1500 }, { upToKm: 20, yen: 1600 }, { upToKm: 30, yen: 1800 }, { upToKm: 999, yen: 2000 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });
const S = (id: string, osm: number, name: string, local: string, color: string, hw = H(3, 5, 6, 10), cars = 8, loop = false): LineMeta => ({
  id, osm, name, nameLocal: local, badge: id, operator: 'seoul-metro', color, mode: 'metro', loop, headway: hw, speedKmh: 35, cars,
  livery: { body: '#D9DEE1', band: color },
});

export const LINES: LineMeta[] = [
  S('1', 10776761, 'Line 1', '1호선', '#0052A4', H(3, 5, 7, 12), 10),
  S('2', 2404374, 'Line 2', '2호선', '#00A84D', H(2, 4, 5, 8), 10, true),
  S('3', 443803, 'Line 3', '3호선', '#EF7C1C', H(3, 5, 6, 10), 10),
  S('4', 2718884, 'Line 4', '4호선', '#00A5DE', H(3, 5, 6, 10), 10),
  S('5', 12497486, 'Line 5', '5호선', '#996CAC'),
  S('6', 4727111, 'Line 6', '6호선', '#CD7C2F', H(4, 7, 8, 12)),
  S('7', 12746494, 'Line 7', '7호선', '#747F00'),
  S('8', 2718901, 'Line 8', '8호선', '#E6186C', H(4, 6, 8, 12), 6),
  S('9', 2718888, 'Line 9', '9호선', '#BDB092', H(4, 6, 8, 12), 6),
];

export const STATION_MERGES: [string, string][] = [];
export const STATION_NAME_FIXES: Record<string, string> = {};
export const THROUGH_SERVICES: { a: string; aStation: string; b: string; bStation: string; sec: number; note: string }[] = [];
