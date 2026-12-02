import type { GameMission } from '../types';
import { TOKYO_ARRIVAL } from './tokyoArrival';
import { TOKYO_SHRINE } from './tokyoShrine';
import { TOKYO_SHINKANSEN } from './tokyoShinkansen';
import { NYC_SUBWAY } from './nycSubway';
import { LONDON_TUBE } from './londonTube';
import { SEOUL_TMONEY } from './seoulTmoney';

/** Every playable mission, in the order shown in the mission menu. */
export const GAME_MISSIONS: GameMission[] = [TOKYO_ARRIVAL, TOKYO_SHRINE, TOKYO_SHINKANSEN, NYC_SUBWAY, LONDON_TUBE, SEOUL_TMONEY];

export const missionsFor = (city: string) => GAME_MISSIONS.filter((m) => m.city === city);
export const findMission = (id: string | undefined) => GAME_MISSIONS.find((m) => m.id === id);
