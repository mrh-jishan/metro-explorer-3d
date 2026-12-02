import type { LineMeta, Operator } from '../../core/types';

// Fares in US cents. Subway: flat fare with OMNY/MetroCard (approximate).
export const OPERATORS: Operator[] = [
  { id: 'mta-nyct', name: 'MTA New York City Transit', nameLocal: 'MTA', fares: [{ upToKm: 999, yen: 290 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });
const SS = '#C9CED2'; // stainless (R142, R160, R211…)
const L = (id: string, osm: number, name: string, color: string, hw = H(4, 6, 8, 20), cars = 10): LineMeta => ({
  id, osm, name, nameLocal: `${id} train`, badge: id === 'GS' || id === 'FS' || id === 'H' ? 'S' : id, operator: 'mta-nyct', color, mode: 'metro',
  headway: hw, speedKmh: 40, cars, livery: { body: SS, band: color },
});

// Line ids are MTA GTFS route_ids, so realtime feeds map directly.
export const LINES: LineMeta[] = [
  L('1', 364630, '1 Broadway–7th Avenue Local', '#EE352E'),
  L('2', 9655663, '2 7th Avenue Express', '#EE352E'),
  L('3', 366784, '3 7th Avenue Express', '#EE352E', H(5, 8, 10, 20)),
  L('4', 9677107, '4 Lexington Avenue Express', '#00933C'),
  L('5', 9682649, '5 Lexington Avenue Express', '#00933C', H(5, 8, 10, 20)),
  L('6', 9699136, '6 Lexington Avenue Local', '#00933C', H(3, 5, 8, 20)),
  L('7', 9699138, '7 Flushing Local', '#B933AD', H(3, 5, 7, 20), 11),
  L('A', 9709546, 'A 8th Avenue Express', '#0039A6', H(5, 8, 10, 20), 8),
  L('C', 9767765, 'C 8th Avenue Local', '#0039A6', H(7, 10, 12, 20), 8),
  L('E', 366776, 'E 8th Avenue Local', '#0039A6'),
  L('B', 9830090, 'B 6th Avenue Express', '#FF6319', H(8, 10, 12, 20), 8),
  L('D', 366771, 'D 6th Avenue Express', '#FF6319', H(5, 8, 10, 20), 8),
  L('F', 366772, 'F 6th Avenue Local', '#FF6319', H(5, 8, 10, 20), 8),
  L('M', 9712342, 'M 6th Avenue Local', '#FF6319', H(8, 10, 12, 20), 8),
  L('G', 9699111, 'G Brooklyn–Queens Crosstown', '#6CBE45', H(7, 8, 10, 20), 5),
  L('J', 9747969, 'J Nassau Street Local', '#996633', H(6, 8, 10, 20), 8),
  L('L', 9716996, 'L 14th Street–Canarsie Local', '#A7A9AC', H(3, 5, 7, 20), 8),
  L('N', 9712347, 'N Broadway Express', '#FCCC0A', H(7, 8, 10, 20)),
  L('Q', 9712346, 'Q Broadway Express', '#FCCC0A', H(6, 8, 10, 20)),
  L('R', 9712344, 'R Broadway Local', '#FCCC0A', H(6, 8, 10, 20)),
  L('W', 9712256, 'W Broadway Local', '#FCCC0A', H(8, 10, 12, 20)),
  L('GS', 9699094, '42nd Street Shuttle', '#808183', H(3, 4, 5, 20), 4),
  L('FS', 6342928, 'Franklin Avenue Shuttle', '#808183', H(8, 10, 12, 20), 2),
];

export const STATION_MERGES: [string, string][] = [
  // Station complexes connected inside fare control.
  ['Times Square–42nd Street', 'Times Square'],
  ['Times Square–42nd Street', '42nd Street–Port Authority Bus Terminal'],
];
export const STATION_NAME_FIXES: Record<string, string> = {};
export const THROUGH_SERVICES: { a: string; aStation: string; b: string; bStation: string; sec: number; note: string }[] = [];
