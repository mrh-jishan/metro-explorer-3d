import { computed, effect, signal } from '@preact/signals';

const KEY = 'jx-progress-v2';
export const RANKS = ['Fresh arrival', 'Curious traveller', 'Confident commuter', 'Station master', 'Local legend'];
export const RANK_ICONS = ['🧳', '🗺️', '🚇', '🎩', '🏆'];
export const XP_PER_LEVEL = 200;

export interface MissionResult { xp: number; stars: number }
/** Results keyed by "<city>/<missionId>" so progress is tracked per city. */
export interface Progress { xp: number; done: Record<string, MissionResult> }

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (p && typeof p.xp === 'number' && p.done) return p;
  } catch { /* unavailable */ }
  return { xp: 0, done: {} };
}

export const progress = signal<Progress>(load());
effect(() => {
  try { localStorage.setItem(KEY, JSON.stringify(progress.value)); } catch { /* private mode */ }
});

export const level = computed(() => {
  const xp = progress.value.xp;
  const lv = Math.floor(xp / XP_PER_LEVEL) + 1;
  return { lv, rank: RANKS[Math.min(RANKS.length - 1, lv - 1)], into: xp % XP_PER_LEVEL };
});

/** Records a run; only improvements over the best previous run add XP. */
export function completeMission(key: string, xp: number, stars: number): number {
  const prev = progress.value.done[key];
  const gain = Math.max(0, xp - (prev?.xp ?? 0));
  progress.value = {
    xp: progress.value.xp + gain,
    done: { ...progress.value.done, [key]: { xp: Math.max(xp, prev?.xp ?? 0), stars: Math.max(stars, prev?.stars ?? 0) } },
  };
  return gain;
}
