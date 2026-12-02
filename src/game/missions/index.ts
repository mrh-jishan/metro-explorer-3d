import type { GameMission } from '../types';
import { TOKYO_ARRIVAL } from './tokyoArrival';

/** Every playable mission, in the order shown in the mission menu. */
export const GAME_MISSIONS: GameMission[] = [TOKYO_ARRIVAL];

export const missionsFor = (city: string) => GAME_MISSIONS.filter((m) => m.city === city);
export const findMission = (id: string | undefined) => GAME_MISSIONS.find((m) => m.id === id);
