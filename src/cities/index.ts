import type { CityMeta, CityPack } from '../core/types';

/**
 * City registry. Each available city is a lazily-loaded pack, so adding a
 * city means adding a folder under src/cities/<id>/ and one entry here.
 */
export const CITY_LIST: CityMeta[] = [
  { id: 'tokyo', name: 'Tokyo', nameLocal: '東京', country: 'Japan', countryCode: 'JP', tagline: 'City exploration', timezone: 'Asia/Tokyo', currency: 'JPY', emoji: '🗼', available: true },
  { id: 'osaka', name: 'Osaka', nameLocal: '大阪', country: 'Japan', countryCode: 'JP', tagline: 'Food & culture', timezone: 'Asia/Tokyo', currency: 'JPY', emoji: '🏯', available: true },
  { id: 'kyoto', name: 'Kyoto', nameLocal: '京都', country: 'Japan', countryCode: 'JP', tagline: 'History & tradition', timezone: 'Asia/Tokyo', currency: 'JPY', emoji: '⛩️', available: true },
  { id: 'seoul', name: 'Seoul', nameLocal: '서울', country: 'South Korea', countryCode: 'KR', tagline: 'Neon & palaces', timezone: 'Asia/Seoul', currency: 'KRW', emoji: '🏙️', available: true },
  { id: 'nyc', name: 'New York', nameLocal: 'New York', country: 'United States', countryCode: 'US', tagline: 'The Subway, 24/7', timezone: 'America/New_York', currency: 'USD', emoji: '🗽', available: true, allNight: true },
  { id: 'london', name: 'London', nameLocal: 'London', country: 'United Kingdom', countryCode: 'GB', tagline: 'The Tube', timezone: 'Europe/London', currency: 'GBP', emoji: '🎡', available: true },
];

const LOADERS: Record<string, () => Promise<CityPack>> = {
  tokyo: () => import('./tokyo').then((m) => m.default),
  osaka: () => import('./osaka').then((m) => m.default),
  kyoto: () => import('./kyoto').then((m) => m.default),
  nyc: () => import('./nyc').then((m) => m.default),
  london: () => import('./london').then((m) => m.default),
  seoul: () => import('./seoul').then((m) => m.default),
};

export async function loadCityPack(id: string): Promise<CityPack> {
  const load = LOADERS[id];
  if (!load) throw new Error(`City "${id}" is not available yet.`);
  return load();
}
