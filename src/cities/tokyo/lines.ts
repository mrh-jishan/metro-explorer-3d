import type { LineMeta, Operator } from '../../core/types';

// Approximate IC-card fares. Real fares change; the UI always shows "≈".
export const OPERATORS: Operator[] = [
  { id: 'tokyo-metro', name: 'Tokyo Metro', nameLocal: '東京メトロ', fares: [{ upToKm: 6, yen: 180 }, { upToKm: 11, yen: 210 }, { upToKm: 19, yen: 260 }, { upToKm: 27, yen: 300 }, { upToKm: 99, yen: 330 }] },
  { id: 'toei', name: 'Toei Subway', nameLocal: '都営地下鉄', fares: [{ upToKm: 4, yen: 180 }, { upToKm: 10, yen: 220 }, { upToKm: 16, yen: 280 }, { upToKm: 22, yen: 330 }, { upToKm: 99, yen: 380 }] },
  { id: 'jr-east', name: 'JR East', nameLocal: 'JR東日本', fares: [{ upToKm: 3, yen: 150 }, { upToKm: 6, yen: 180 }, { upToKm: 10, yen: 210 }, { upToKm: 15, yen: 260 }, { upToKm: 20, yen: 330 }, { upToKm: 25, yen: 410 }, { upToKm: 99, yen: 500 }] },
  { id: 'jr-central', name: 'JR Central', nameLocal: 'JR東海', fares: [{ upToKm: 99, yen: 1000 }] },
  { id: 'tokyo-monorail', name: 'Tokyo Monorail', nameLocal: '東京モノレール', fares: [{ upToKm: 5, yen: 290 }, { upToKm: 10, yen: 420 }, { upToKm: 99, yen: 520 }] },
  { id: 'yurikamome', name: 'Yurikamome', nameLocal: 'ゆりかもめ', fares: [{ upToKm: 2, yen: 190 }, { upToKm: 4, yen: 260 }, { upToKm: 8, yen: 330 }, { upToKm: 99, yen: 390 }] },
  { id: 'twr', name: 'Rinkai Line (TWR)', nameLocal: '東京臨海高速鉄道', fares: [{ upToKm: 3, yen: 220 }, { upToKm: 7, yen: 280 }, { upToKm: 12, yen: 340 }, { upToKm: 99, yen: 400 }] },
  { id: 'mir', name: 'Tsukuba Express', nameLocal: '首都圏新都市鉄道', fares: [{ upToKm: 3, yen: 180 }, { upToKm: 6, yen: 230 }, { upToKm: 10, yen: 290 }, { upToKm: 99, yen: 500 }] },
  { id: 'keisei', name: 'Keisei', nameLocal: '京成電鉄', fares: [{ upToKm: 4, yen: 150 }, { upToKm: 10, yen: 250 }, { upToKm: 20, yen: 350 }, { upToKm: 99, yen: 600 }] },
  { id: 'keikyu', name: 'Keikyu', nameLocal: '京急電鉄', fares: [{ upToKm: 3, yen: 140 }, { upToKm: 10, yen: 200 }, { upToKm: 20, yen: 300 }, { upToKm: 99, yen: 450 }] },
];

const H = (peak: number, day: number, evening: number, night: number) => ({ peak, day, evening, night });

// Line colours: Toei values are taken from odpt:Railway (odpt:color). The ODPT
// developer guideline asks that official line colours are not modified; the
// realtime server reports official colours at runtime and the app applies them.

export const LINES: LineMeta[] = [
  // Tokyo Metro
  { id: 'G', osm: 443281, name: 'Ginza Line', nameLocal: '銀座線', operator: 'tokyo-metro', color: '#FF9500', mode: 'metro', headway: H(2, 3, 4, 6), speedKmh: 40, cars: 6, livery: { body: '#F3B700', band: '#F3B700' } },
  { id: 'M', osm: 8015932, name: 'Marunouchi Line', nameLocal: '丸ノ内線', operator: 'tokyo-metro', color: '#F62E36', mode: 'metro', headway: H(2, 4, 5, 7), speedKmh: 45, cars: 6, livery: { body: '#E5171F', band: '#FFFFFF' } },
  { id: 'Mb', osm: 8015930, name: 'Marunouchi Line (Hōnanchō branch)', nameLocal: '丸ノ内線 分岐線', operator: 'tokyo-metro', color: '#F62E36', mode: 'metro', headway: H(4, 7, 8, 12), speedKmh: 40, cars: 3, livery: { body: '#E5171F', band: '#FFFFFF' } },
  { id: 'H', osm: 443272, name: 'Hibiya Line', nameLocal: '日比谷線', operator: 'tokyo-metro', color: '#B5B5AC', mode: 'metro', headway: H(2, 4, 5, 7), speedKmh: 45, cars: 7, livery: { body: '#DCE1E4', band: '#8E979C' } },
  { id: 'T', osm: 5371620, name: 'Tōzai Line', nameLocal: '東西線', operator: 'tokyo-metro', color: '#009BBF', mode: 'metro', headway: H(2, 4, 5, 8), speedKmh: 50, cars: 10, livery: { body: '#DCE1E4', band: '#009BBF' } },
  { id: 'C', osm: 443284, name: 'Chiyoda Line', nameLocal: '千代田線', operator: 'tokyo-metro', color: '#00BB85', mode: 'metro', headway: H(2, 4, 5, 8), speedKmh: 45, cars: 10, livery: { body: '#F2F3F1', band: '#00BB85' } },
  { id: 'Y', osm: 443269, name: 'Yūrakuchō Line', nameLocal: '有楽町線', operator: 'tokyo-metro', color: '#C1A470', mode: 'metro', headway: H(3, 5, 6, 9), speedKmh: 45, cars: 10, livery: { body: '#DCE1E4', band: '#C1A470' } },
  { id: 'Z', osm: 443279, name: 'Hanzōmon Line', nameLocal: '半蔵門線', operator: 'tokyo-metro', color: '#8F76D6', mode: 'metro', headway: H(2, 5, 6, 8), speedKmh: 45, cars: 10, livery: { body: '#DCE1E4', band: '#8F76D6' } },
  { id: 'N', osm: 7730199, name: 'Namboku Line', nameLocal: '南北線', operator: 'tokyo-metro', color: '#00AC9B', mode: 'metro', headway: H(3, 6, 6, 9), speedKmh: 45, cars: 6, livery: { body: '#DCE1E4', band: '#00AC9B' } },
  { id: 'F', osm: 8026168, name: 'Fukutoshin Line', nameLocal: '副都心線', operator: 'tokyo-metro', color: '#9C5E31', mode: 'metro', headway: H(3, 5, 6, 9), speedKmh: 45, cars: 10, livery: { body: '#DCE1E4', band: '#9C5E31' } },
  // Toei
  { id: 'A', osm: 3302734, name: 'Asakusa Line', nameLocal: '浅草線', operator: 'toei', color: '#FF535F', mode: 'metro', headway: H(3, 5, 6, 9), speedKmh: 45, cars: 8, livery: { body: '#F4F4F2', band: '#FF535F' } },
  { id: 'I', osm: 443286, name: 'Mita Line', nameLocal: '三田線', operator: 'toei', color: '#0067B0', mode: 'metro', headway: H(3, 6, 6, 9), speedKmh: 45, cars: 8, livery: { body: '#F4F4F2', band: '#0067B0' } },
  { id: 'S', osm: 8019858, name: 'Shinjuku Line', nameLocal: '新宿線', operator: 'toei', color: '#9FB01C', mode: 'metro', headway: H(3, 6, 6, 9), speedKmh: 50, cars: 10, livery: { body: '#DCE1E4', band: '#9FB01C' } },
  { id: 'E', osm: 3355612, name: 'Ōedo Line', nameLocal: '大江戸線', operator: 'toei', color: '#CF3366', mode: 'metro', headway: H(3, 4, 5, 8), speedKmh: 40, cars: 8, livery: { body: '#DCE1E4', band: '#CF3366' } },
  // JR East
  { id: 'JY', osm: 1972920, name: 'Yamanote Line', nameLocal: '山手線', operator: 'jr-east', color: '#9ACD32', mode: 'rail', loop: true, headway: H(2, 4, 4, 7), speedKmh: 60, cars: 11, livery: { body: '#DCE1E4', band: '#80C241' } },
  { id: 'JC', osm: 10363876, name: 'Chūō Line (Rapid)', nameLocal: '中央線快速', operator: 'jr-east', color: '#F15620', mode: 'rail', headway: H(2, 5, 5, 8), speedKmh: 65, cars: 10, livery: { body: '#DCE1E4', band: '#F15620' } },
  { id: 'JB', osm: 10312043, name: 'Chūō-Sōbu Line', nameLocal: '中央・総武線各駅停車', operator: 'jr-east', color: '#FFD400', mode: 'rail', headway: H(3, 5, 6, 9), speedKmh: 50, cars: 10, livery: { body: '#DCE1E4', band: '#FFD400' } },
  { id: 'JK', osm: 5195691, name: 'Keihin-Tōhoku Line', nameLocal: '京浜東北線', operator: 'jr-east', color: '#00B2E5', mode: 'rail', headway: H(3, 5, 5, 8), speedKmh: 55, cars: 10, livery: { body: '#DCE1E4', band: '#00B2E5' } },
  { id: 'JE', osm: 5326726, name: 'Keiyō Line', nameLocal: '京葉線', operator: 'jr-east', color: '#C9252C', mode: 'rail', headway: H(5, 10, 10, 15), speedKmh: 70, cars: 10, livery: { body: '#DCE1E4', band: '#C9252C' } },
  { id: 'JA', osm: 21361897, name: 'Saikyō Line', nameLocal: '埼京線', operator: 'jr-east', color: '#00AC84', mode: 'rail', headway: H(4, 8, 8, 12), speedKmh: 70, cars: 10, livery: { body: '#DCE1E4', band: '#00AC84' } },
  { id: 'JO', osm: 9475339, name: 'Sōbu Line (Rapid)', nameLocal: '総武快速線', operator: 'jr-east', color: '#0067C0', mode: 'rail', headway: H(4, 8, 8, 12), speedKmh: 70, cars: 11, livery: { body: '#F2EEE3', band: '#0067C0' } },
  { id: 'JT', osm: 9802401, name: 'Tōkaidō Shinkansen', nameLocal: '東海道新幹線', operator: 'jr-central', color: '#1F4FA8', mode: 'highspeed', headway: H(4, 5, 6, 10), speedKmh: 110, cars: 16, dwellSec: 60, livery: { body: '#F7F7F5', band: '#1F4FA8' } },
  // Others
  { id: 'MO', osm: 3417174, name: 'Tokyo Monorail', nameLocal: '東京モノレール', operator: 'tokyo-monorail', color: '#00387F', mode: 'monorail', headway: H(4, 5, 6, 10), speedKmh: 70, cars: 6, livery: { body: '#F4F4F2', band: '#00387F' } },
  { id: 'U', osm: 3300716, name: 'Yurikamome', nameLocal: 'ゆりかもめ', operator: 'yurikamome', color: '#1662B8', mode: 'monorail', headway: H(4, 6, 6, 10), speedKmh: 40, cars: 6, livery: { body: '#F4F4F2', band: '#1662B8' } },
  { id: 'R', osm: 7963668, name: 'Rinkai Line', nameLocal: 'りんかい線', operator: 'twr', color: '#00418E', mode: 'rail', headway: H(4, 8, 8, 12), speedKmh: 60, cars: 10, livery: { body: '#DCE1E4', band: '#00418E' } },
  { id: 'TX', osm: 4589046, name: 'Tsukuba Express', nameLocal: 'つくばエクスプレス', operator: 'mir', color: '#2E3192', mode: 'rail', headway: H(4, 7, 8, 12), speedKmh: 80, cars: 6, livery: { body: '#DCE1E4', band: '#E53935' } },
  { id: 'KS', osm: 9479857, name: 'Keisei Main Line', nameLocal: '京成本線', operator: 'keisei', color: '#005AAA', mode: 'rail', headway: H(5, 10, 10, 15), speedKmh: 70, cars: 8, livery: { body: '#F2F3F1', band: '#005AAA' } },
  { id: 'KK', osm: 9498719, name: 'Keikyū Main Line', nameLocal: '京急本線', operator: 'keikyu', color: '#E8334A', mode: 'rail', headway: H(3, 5, 6, 10), speedKmh: 65, cars: 8, livery: { body: '#E8334A', band: '#FFFFFF' } },
  { id: 'KKa', osm: 3340251, name: 'Keikyū Airport Line', nameLocal: '京急空港線', operator: 'keikyu', color: '#E8334A', mode: 'rail', headway: H(4, 6, 7, 10), speedKmh: 65, cars: 8, livery: { body: '#E8334A', band: '#FFFFFF' } },
];

/** Stations with different names that are one interchange complex. */
export const STATION_MERGES: [string, string][] = [
  ['Hamamatsucho', 'Monorail Hamamatsucho'],
  ['新宿', '新線新宿'], // Toei Shinjuku Line / Keiō New Line platforms of Shinjuku
];

/** English names for stops that lack a usable name:en in OSM (keyed by local name). */
export const STATION_NAME_FIXES: Record<string, string> = {
  木場: 'Kiba',
  新高島平: 'Shin-takashimadaira',
  '羽田空港第1・第2ターミナル': 'Haneda Airport Terminal 1 & 2',
};

/**
 * Through services (直通運転): passengers stay on board while the train runs
 * from one line onto another. `sec` is the run time between the two points
 * (0 when it is the same station).
 */
export const THROUGH_SERVICES = [
  { a: 'KKa', aStation: 'keikyu-kamata', b: 'KK', bStation: 'keikyu-kamata', sec: 30, note: 'Keikyū Airport Line trains continue onto the Keikyū Main Line' },
  { a: 'KK', aStation: 'shinagawa', b: 'A', bStation: 'sengakuji', sec: 150, note: 'Keikyū trains continue onto the Toei Asakusa Line via Sengakuji' },
  { a: 'JB', aStation: 'nakano', b: 'T', bStation: 'nakano', sec: 30, note: 'Some Chūō-Sōbu local trains continue onto the Tōzai Line' },
];
