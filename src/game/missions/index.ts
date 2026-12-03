import { GAME_INFO } from '../cities';
import type { GameMission } from '../types';
import { TOKYO_ARRIVAL } from './tokyoArrival';
import { TOKYO_NARITA } from './tokyoNarita';
import { OSAKA_KANSAI } from './osakaKansai';
import { OSAKA_NAMBA } from './osakaNamba';
import { KYOTO_TEMPLES } from './kyotoTemples';
import { TOKYO_SHRINE } from './tokyoShrine';
import { TOKYO_SHINKANSEN } from './tokyoShinkansen';
import { NYC_SUBWAY } from './nycSubway';
import { LONDON_TUBE } from './londonTube';
import { SEOUL_TMONEY } from './seoulTmoney';
import { NYC_JFK } from './nycJfk';
import { LONDON_HEATHROW } from './londonHeathrow';
import { SEOUL_INCHEON } from './seoulIncheon';

/** Every playable mission, in the order shown in the mission menu. */
export const GAME_MISSIONS: GameMission[] = [TOKYO_ARRIVAL, TOKYO_NARITA, TOKYO_SHRINE, TOKYO_SHINKANSEN, OSAKA_KANSAI, OSAKA_NAMBA, KYOTO_TEMPLES, NYC_JFK, NYC_SUBWAY, LONDON_HEATHROW, LONDON_TUBE, SEOUL_INCHEON, SEOUL_TMONEY];

export const missionsFor = (city: string) => GAME_MISSIONS.filter((m) => m.city === city);
export const findMission = (id: string | undefined) => GAME_MISSIONS.find((m) => m.id === id);

// The home screen's teaser list must match the real missions.
if (import.meta.env.DEV) {
  for (const [city, info] of Object.entries(GAME_INFO)) {
    const ids = missionsFor(city).map((m) => m.id).join(',');
    if (ids !== info.missions.map((m) => m[0]).join(',')) console.warn(`GAME_INFO.${city} is out of sync with GAME_MISSIONS: ${ids}`);
  }
}
