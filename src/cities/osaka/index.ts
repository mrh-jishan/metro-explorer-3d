import type { CityPack, TerrainData } from '../../core/types';
import { CITY_LIST } from '../index';
import { LINES, OPERATORS, THROUGH_SERVICES } from './lines';
import { DESTINATIONS, STATION_GUIDES } from './destinations';
import { COSTS } from './costs';
import { OSAKA_MISSIONS } from './missions';
import { MISSIONS as TOKYO_MISSIONS } from '../tokyo/missions';
import network from './network.json';
import airports from './airports.json';
import terrain from './terrain.json';
import plateau from './plateau.json';

// Lessons that apply anywhere in Japan (IC cards, restaurants, shrine etiquette, stations, luggage).
const MISSIONS = [...OSAKA_MISSIONS, ...TOKYO_MISSIONS.filter((m) => ['suica', 'restaurant', 'shrine', 'shinjuku-exit', 'luggage'].includes(m.id))];

const pack: CityPack = {
  meta: CITY_LIST.find((c) => c.id === 'osaka')!,
  operators: OPERATORS,
  lines: LINES,
  network: network as unknown as CityPack['network'],
  terrain: terrain as unknown as TerrainData,
  destinations: DESTINATIONS,
  stationGuides: STATION_GUIDES,
  missions: MISSIONS,
  costs: COSTS,
  throughServices: THROUGH_SERVICES,
  realBuildings: plateau.tilesets as unknown as CityPack['realBuildings'],
  airports: airports as unknown as CityPack['airports'],
  plan: {
    classics: [['shin-osaka', 'namba'], ['umeda', 'tennoji'], ['namba', 'osakako'], ['umeda', 'universal-city']],
    fareLabel: 'IC fare',
    fareNote: 'Fares are approximate distance-based IC fares. Changing between operators means paying each operator separately.',
  },
  home: { center: [34.6937, 135.5005], zoom: 1 },
};

export default pack;
