import type { CityPack } from '../../core/types';
import type { TerrainData } from '../../core/types';
import { CITY_LIST } from '../index';
import { LINES, OPERATORS, THROUGH_SERVICES } from './lines';
import { DESTINATIONS, STATION_GUIDES } from './destinations';
import { MISSIONS } from './missions';
import { COSTS } from './costs';
import network from './network.json';
import airports from './airports.json';
import terrain from './terrain.json';
import plateau from './plateau.json';

const pack: CityPack = {
  meta: CITY_LIST.find((c) => c.id === 'tokyo')!,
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
    classics: [['haneda-airport-terminal-1-2', 'shinjuku'], ['shibuya', 'asakusa'], ['ueno', 'roppongi'], ['tokyo', 'akihabara']],
    fareLabel: 'IC fare',
    fareNote: 'Fares are approximate distance-based IC fares. Changing between operators means paying each operator separately.',
  },
  home: { center: [35.6812, 139.7400], zoom: 1 },
};

export default pack;
