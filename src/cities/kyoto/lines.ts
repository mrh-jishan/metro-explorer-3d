import type { LineMeta, Operator } from '../../core/types';

export const OPERATORS: Operator[] = [
  { id: 'kyoto-subway', name: 'Kyoto Municipal Subway', nameLocal: '京都市営地下鉄', fares: [{ upToKm: 3, yen: 220 }, { upToKm: 7, yen: 260 }, { upToKm: 11, yen: 290 }, { upToKm: 99, yen: 360 }] },
  { id: 'jr-west', name: 'JR West', nameLocal: 'JR西日本', fares: [{ upToKm: 3, yen: 150 }, { upToKm: 6, yen: 190 }, { upToKm: 10, yen: 200 }, { upToKm: 99, yen: 240 }] },
  { id: 'hankyu', name: 'Hankyu', nameLocal: '阪急電鉄', fares: [{ upToKm: 4, yen: 170 }, { upToKm: 99, yen: 200 }] },
  { id: 'keifuku', name: 'Randen (Keifuku)', nameLocal: '京福電気鉄道', fares: [{ upToKm: 99, yen: 250 }] },
  { id: 'eizan', name: 'Eizan Electric Railway', nameLocal: '叡山電鉄', fares: [{ upToKm: 3, yen: 220 }, { upToKm: 99, yen: 470 }] },
  { id: 'kintetsu', name: 'Kintetsu', nameLocal: '近畿日本鉄道', fares: [{ upToKm: 3, yen: 180 }, { upToKm: 99, yen: 250 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });
const SS = '#DCE1E4';

export const LINES: LineMeta[] = [
  { id: 'K', osm: 536800, name: 'Karasuma Line', nameLocal: '烏丸線', operator: 'kyoto-subway', color: '#3CB371', mode: 'metro', headway: H(4, 7, 8, 10), speedKmh: 40, cars: 6, livery: { body: SS, band: '#3CB371' } },
  { id: 'T', osm: 536803, name: 'Tōzai Line', nameLocal: '東西線', operator: 'kyoto-subway', color: '#E95420', mode: 'metro', headway: H(5, 7, 8, 10), speedKmh: 40, cars: 6, livery: { body: SS, band: '#E95420' } },
  { id: 'JA', osm: 11789435, name: 'JR Biwako Line', nameLocal: 'JR琵琶湖線', operator: 'jr-west', color: '#007AC2', mode: 'rail', headway: H(5, 8, 10, 15), speedKmh: 75, cars: 8, livery: { body: SS, band: '#007AC2' } },
  { id: 'JE', osm: 10154358, name: 'JR Sagano Line', nameLocal: 'JR嵯峨野線', operator: 'jr-west', color: '#7785C2', mode: 'rail', headway: H(8, 15, 15, 20), speedKmh: 55, cars: 6, livery: { body: SS, band: '#7785C2' } },
  { id: 'JD', osm: 11370090, name: 'JR Nara Line', nameLocal: 'JR奈良線', operator: 'jr-west', color: '#BA7C31', mode: 'rail', headway: H(8, 15, 15, 20), speedKmh: 60, cars: 4, livery: { body: SS, band: '#BA7C31' } },
  { id: 'HK', osm: 10255877, name: 'Hankyu Kyoto Line', nameLocal: '阪急京都線', operator: 'hankyu', color: '#21AB36', mode: 'rail', headway: H(5, 10, 10, 15), speedKmh: 60, cars: 8, livery: { body: '#5C1A1D', band: '#5C1A1D' } },
  { id: 'RA', osm: 17580263, name: 'Randen Arashiyama Line', nameLocal: '嵐電嵐山本線', operator: 'keifuku', color: '#B8193F', mode: 'tram', headway: H(10, 10, 12, 20), speedKmh: 25, cars: 1, livery: { body: '#6B1D2B', band: '#C9A85C' } },
  { id: 'EE', osm: 11961440, name: 'Eizan Main Line', nameLocal: '叡山本線', operator: 'eizan', color: '#2E8B57', mode: 'tram', headway: H(10, 15, 15, 20), speedKmh: 30, cars: 2, livery: { body: '#F4F4F2', band: '#2E8B57' } },
  { id: 'EK', osm: 11594590, name: 'Eizan Kurama Line', nameLocal: '叡山鞍馬線', operator: 'eizan', color: '#D91235', mode: 'tram', headway: H(15, 15, 20, 30), speedKmh: 30, cars: 2, livery: { body: '#F4F4F2', band: '#D91235' } },
  { id: 'KB', osm: 11958447, name: 'Kintetsu Kyoto Line', nameLocal: '近鉄京都線', operator: 'kintetsu', color: '#FAB202', mode: 'rail', headway: H(8, 10, 12, 20), speedKmh: 60, cars: 6, livery: { body: '#F4F4F2', band: '#D21644' } },
];

export const STATION_MERGES: [string, string][] = [['京都', '近鉄京都'], ['四条', '烏丸']];
export const STATION_NAME_FIXES: Record<string, string> = {};
export const THROUGH_SERVICES: { a: string; aStation: string; b: string; bStation: string; sec: number; note: string }[] = [];
