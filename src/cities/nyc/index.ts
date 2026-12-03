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
  meta: CITY_LIST.find((c) => c.id === 'nyc')!,
  operators: OPERATORS,
  lines: LINES,
  network: network as unknown as CityPack['network'],
  terrain: terrain as unknown as TerrainData,
  destinations: DESTINATIONS,
  stationGuides: STATION_GUIDES,
  missions: MISSIONS,
  costs: COSTS,
  throughServices: THROUGH_SERVICES,
  footprints: { source: 'nyc', estimateHeightM: 12 },
  airports: airports as unknown as CityPack['airports'],
  plan: {
    classics: [['howard-beach-jfk-airport', 'times-square-42nd-street'], ['grand-central-42nd-street', 'wall-street'], ['times-square-42nd-street', 'coney-island-stillwell-avenue'], ['59th-street-columbus-circle', 'brooklyn-bridge-city-hall']],
    fareLabel: 'OMNY fare',
    fareNote: 'One flat fare per ride with OMNY, including free subway and bus transfers within 2 hours; rides are free for the rest of the week after 12 paid rides. The AirTrain JFK is charged separately.',
  },
  home: { center: [40.7549, -73.984], zoom: 1 },
};

export default pack;
