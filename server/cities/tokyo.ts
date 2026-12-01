import type { Source } from '../odpt/client.ts';

export interface OperatorFeed {
  /** ODPT operator id */
  operator: string;
  name: string;
  source: Source;
  /** ODPT railway id → app line id */
  railways: Record<string, string>;
}

export interface CityRealtimeConfig {
  city: string;
  timezone: string;
  feeds: OperatorFeed[];
  buses?: import('../odpt/bus.ts').BusFeedConfig[];
}

// Only datasets published under the Public Transportation Open Data Basic License.
// (JR East and Keikyū train locations are Challenge-licence only, so they are not used.)
export const TOKYO_REALTIME: CityRealtimeConfig = {
  city: 'tokyo',
  timezone: 'Asia/Tokyo',
  feeds: [
    {
      operator: 'odpt.Operator:Toei',
      name: 'Toei Subway',
      source: 'public', // published without a key on api-public.odpt.org
      railways: {
        'odpt.Railway:Toei.Asakusa': 'A',
        'odpt.Railway:Toei.Mita': 'I',
        'odpt.Railway:Toei.Shinjuku': 'S',
        'odpt.Railway:Toei.Oedo': 'E',
      },
    },
    {
      operator: 'odpt.Operator:TokyoMetro',
      name: 'Tokyo Metro',
      source: 'key',
      // Railway ids are checked against odpt:Railway at start-up; unknown ids are logged.
      railways: {
        'odpt.Railway:TokyoMetro.Ginza': 'G',
        'odpt.Railway:TokyoMetro.Marunouchi': 'M',
        'odpt.Railway:TokyoMetro.MarunouchiBranch': 'Mb',
        'odpt.Railway:TokyoMetro.Hibiya': 'H',
        'odpt.Railway:TokyoMetro.Tozai': 'T',
        'odpt.Railway:TokyoMetro.Chiyoda': 'C',
        'odpt.Railway:TokyoMetro.Yurakucho': 'Y',
        'odpt.Railway:TokyoMetro.Hanzomon': 'Z',
        'odpt.Railway:TokyoMetro.Namboku': 'N',
        'odpt.Railway:TokyoMetro.Fukutoshin': 'F',
      },
    },
  ],
  buses: [
    // Toei Bus: routes, stops and live positions are public (no key needed).
    { operator: 'odpt.Operator:Toei', name: 'Toei Bus', nameLocal: '都営バス', source: 'public', fareYen: 210, color: '#3BA55C' },
  ],
};

export const REALTIME_CONFIGS: Record<string, CityRealtimeConfig> = { tokyo: TOKYO_REALTIME };
