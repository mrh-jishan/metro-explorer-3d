import type { CityPack, TerrainData } from '../../core/types';
import { CITY_LIST } from '../index';
import { LINES, OPERATORS, THROUGH_SERVICES } from './lines';
import { DESTINATIONS, STATION_GUIDES } from './destinations';
import { COSTS } from './costs';
import { MISSIONS } from './missions';
import network from './network.json';
import airports from './airports.json';
import terrain from './terrain.json';

const pack: CityPack = {
  meta: CITY_LIST.find((c) => c.id === 'london')!,
  operators: OPERATORS,
  lines: LINES,
  network: network as unknown as CityPack['network'],
  terrain: terrain as unknown as TerrainData,
  destinations: DESTINATIONS,
  stationGuides: STATION_GUIDES,
  missions: MISSIONS,
  costs: COSTS,
  throughServices: THROUGH_SERVICES,
  footprints: { source: 'osm', estimateHeightM: 11 },
  airports: airports as unknown as CityPack['airports'],
  plan: {
    classics: [['paddington', 'westminster'], ['king-s-cross-st-pancras', 'camden-town'], ['oxford-circus', 'canary-wharf'], ['waterloo', 'tower-hill']],
    fareLabel: 'Contactless',
    fareNote: 'Pay as you go with a contactless card or phone: fares depend on zones and peak times, with daily and weekly caps. Touch in and out with the same card.',
  },
  home: { center: [51.5074, -0.1278], zoom: 1 },
};

export default pack;
