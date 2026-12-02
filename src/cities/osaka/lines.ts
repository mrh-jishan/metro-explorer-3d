import type { LineMeta, Operator } from '../../core/types';

// Approximate IC fares (yen). The UI shows "≈".
export const OPERATORS: Operator[] = [
  { id: 'osaka-metro', name: 'Osaka Metro', nameLocal: '大阪メトロ', fares: [{ upToKm: 3, yen: 190 }, { upToKm: 7, yen: 240 }, { upToKm: 13, yen: 290 }, { upToKm: 19, yen: 340 }, { upToKm: 99, yen: 390 }] },
  { id: 'jr-west', name: 'JR West', nameLocal: 'JR西日本', fares: [{ upToKm: 3, yen: 150 }, { upToKm: 6, yen: 190 }, { upToKm: 10, yen: 220 }, { upToKm: 15, yen: 300 }, { upToKm: 99, yen: 410 }] },
  { id: 'jr-central', name: 'JR Central', nameLocal: 'JR東海', fares: [{ upToKm: 99, yen: 1000 }] },
  { id: 'hankyu', name: 'Hankyu', nameLocal: '阪急電鉄', fares: [{ upToKm: 4, yen: 170 }, { upToKm: 9, yen: 200 }, { upToKm: 14, yen: 240 }, { upToKm: 99, yen: 280 }] },
  { id: 'hanshin', name: 'Hanshin', nameLocal: '阪神電気鉄道', fares: [{ upToKm: 4, yen: 160 }, { upToKm: 9, yen: 200 }, { upToKm: 99, yen: 270 }] },
  { id: 'nankai', name: 'Nankai', nameLocal: '南海電気鉄道', fares: [{ upToKm: 3, yen: 170 }, { upToKm: 7, yen: 240 }, { upToKm: 13, yen: 300 }, { upToKm: 99, yen: 400 }] },
  { id: 'kintetsu', name: 'Kintetsu', nameLocal: '近畿日本鉄道', fares: [{ upToKm: 3, yen: 180 }, { upToKm: 7, yen: 250 }, { upToKm: 99, yen: 360 }] },
  { id: 'osaka-monorail', name: 'Osaka Monorail', nameLocal: '大阪モノレール', fares: [{ upToKm: 5, yen: 200 }, { upToKm: 10, yen: 300 }, { upToKm: 99, yen: 430 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });
const SS = '#DCE1E4'; // stainless

export const LINES: LineMeta[] = [
  { id: 'M', osm: 2411153, name: 'Midōsuji Line', nameLocal: '御堂筋線', operator: 'osaka-metro', color: '#E5171F', mode: 'metro', headway: H(2, 4, 5, 7), speedKmh: 45, cars: 10, livery: { body: SS, band: '#E5171F' } },
  { id: 'T', osm: 444907, name: 'Tanimachi Line', nameLocal: '谷町線', operator: 'osaka-metro', color: '#522886', mode: 'metro', headway: H(3, 5, 6, 8), speedKmh: 40, cars: 6, livery: { body: SS, band: '#522886' } },
  { id: 'Y', osm: 8028854, name: 'Yotsubashi Line', nameLocal: '四つ橋線', operator: 'osaka-metro', color: '#0078BE', mode: 'metro', headway: H(3, 5, 6, 8), speedKmh: 40, cars: 6, livery: { body: SS, band: '#0078BE' } },
  { id: 'C', osm: 444881, name: 'Chūō Line', nameLocal: '中央線', operator: 'osaka-metro', color: '#019A66', mode: 'metro', headway: H(3, 5, 6, 8), speedKmh: 45, cars: 6, livery: { body: SS, band: '#019A66' } },
  { id: 'S', osm: 444891, name: 'Sennichimae Line', nameLocal: '千日前線', operator: 'osaka-metro', color: '#E44D93', mode: 'metro', headway: H(4, 7, 8, 10), speedKmh: 40, cars: 4, livery: { body: SS, band: '#E44D93' } },
  { id: 'K', osm: 444905, name: 'Sakaisuji Line', nameLocal: '堺筋線', operator: 'osaka-metro', color: '#814721', mode: 'metro', headway: H(3, 5, 6, 8), speedKmh: 40, cars: 8, livery: { body: SS, band: '#814721' } },
  { id: 'N', osm: 444878, name: 'Nagahori Tsurumi-ryokuchi Line', nameLocal: '長堀鶴見緑地線', operator: 'osaka-metro', color: '#A9CC51', mode: 'metro', headway: H(4, 6, 7, 10), speedKmh: 40, cars: 4, livery: { body: SS, band: '#A9CC51' } },
  { id: 'I', osm: 8028827, name: 'Imazatosuji Line', nameLocal: '今里筋線', operator: 'osaka-metro', color: '#EE7B1A', mode: 'metro', headway: H(5, 8, 9, 12), speedKmh: 40, cars: 4, livery: { body: SS, band: '#EE7B1A' } },
  { id: 'P', osm: 444913, name: 'Nankō Port Town Line', nameLocal: '南港ポートタウン線', operator: 'osaka-metro', color: '#00A0DE', mode: 'monorail', headway: H(4, 6, 7, 10), speedKmh: 30, cars: 4, livery: { body: '#F4F4F2', band: '#00A0DE' } },
  { id: 'O', osm: 10073682, name: 'Osaka Loop Line', nameLocal: '大阪環状線', operator: 'jr-west', color: '#E80000', mode: 'rail', loop: true, headway: H(3, 5, 6, 10), speedKmh: 55, cars: 8, livery: { body: '#E80000', band: '#FFFFFF' } },
  { id: 'JRK', osm: 11808751, name: 'JR Kobe Line', nameLocal: 'JR神戸線', operator: 'jr-west', color: '#007AC2', mode: 'rail', headway: H(3, 5, 6, 10), speedKmh: 75, cars: 8, livery: { body: SS, band: '#007AC2' } },
  { id: 'JRP', osm: 6088924, name: 'JR Yumesaki Line', nameLocal: 'JRゆめ咲線', operator: 'jr-west', color: '#2B2E83', mode: 'rail', headway: H(5, 8, 8, 12), speedKmh: 50, cars: 8, livery: { body: '#2B2E83', band: '#F2C14E' } },
  { id: 'JS', osm: 18627478, name: 'Kansai Airport Rapid', nameLocal: '関空快速', operator: 'jr-west', color: '#007AC2', mode: 'rail', headway: H(15, 15, 20, 30), speedKmh: 80, cars: 8, livery: { body: SS, band: '#007AC2' } },
  { id: 'JT', osm: 9802401, name: 'Tōkaidō Shinkansen', nameLocal: '東海道新幹線', operator: 'jr-central', color: '#1F4FA8', mode: 'highspeed', headway: H(4, 5, 6, 10), speedKmh: 110, cars: 16, dwellSec: 60, livery: { body: '#F7F7F5', band: '#1F4FA8' } },
  { id: 'HK', osm: 10255877, name: 'Hankyu Kyoto Line', nameLocal: '阪急京都線', operator: 'hankyu', color: '#21AB36', mode: 'rail', headway: H(4, 7, 8, 12), speedKmh: 70, cars: 8, livery: { body: '#5C1A1D', band: '#5C1A1D' } },
  { id: 'HKB', osm: 1872146, name: 'Hankyu Kobe Line', nameLocal: '阪急神戸線', operator: 'hankyu', color: '#0D6FB8', mode: 'rail', headway: H(4, 7, 8, 12), speedKmh: 70, cars: 8, livery: { body: '#5C1A1D', band: '#5C1A1D' } },
  { id: 'HS', osm: 11658109, name: 'Hanshin Main Line', nameLocal: '阪神本線', operator: 'hanshin', color: '#F2651D', mode: 'rail', headway: H(4, 7, 8, 12), speedKmh: 60, cars: 6, livery: { body: '#F4F4F2', band: '#F2651D' } },
  { id: 'NK', osm: 11930463, name: 'Nankai Main Line', nameLocal: '南海本線', operator: 'nankai', color: '#0065AF', mode: 'rail', headway: H(4, 7, 8, 12), speedKmh: 65, cars: 8, livery: { body: SS, band: '#0065AF' } },
  { id: 'KN', osm: 11958105, name: 'Kintetsu Nara Line', nameLocal: '近鉄奈良線', operator: 'kintetsu', color: '#D21644', mode: 'rail', headway: H(5, 8, 9, 12), speedKmh: 60, cars: 8, livery: { body: '#F4F4F2', band: '#D21644' } },
  { id: 'OM', osm: 9090015, name: 'Osaka Monorail', nameLocal: '大阪モノレール', operator: 'osaka-monorail', color: '#2E4FB5', mode: 'monorail', headway: H(6, 10, 10, 15), speedKmh: 55, cars: 4, livery: { body: '#F4F4F2', band: '#2E4FB5' } },
];

export const STATION_MERGES: [string, string][] = [
  // The Umeda complex: JR Osaka, Hankyu/Hanshin Osaka-Umeda, Higashi-Umeda and Nishi-Umeda are linked underground.
  ['大阪', '大阪梅田'],
  ['大阪', '東梅田'],
  ['大阪', '西梅田'],
];
export const STATION_NAME_FIXES: Record<string, string> = {};
export const THROUGH_SERVICES: { a: string; aStation: string; b: string; bStation: string; sec: number; note: string }[] = [];
