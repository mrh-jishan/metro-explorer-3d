import { computed, effect, signal } from '@preact/signals';
import type { GameMission } from './types';

/**
 * Game state: wallet, IC card, basket, flags and progress. Saved locally so a
 * run survives a reload. Everything the UI shows reads these signals.
 */
export interface Item { id: string; name: string; nameLocal: string; price: number; heat?: boolean }
export interface Wallet { cash: number; card: number; ic: { owned: boolean; balance: number; name: string } }

export interface GameSave {
  mission: string;
  location: string;
  spawn: string;
  flags: string[];
  wallet: Wallet;
  bag: Item[];
  phrases: string[];
  manners: number;
  spent: number;
}

const KEY = 'mx-game-v1';
const fresh = (m: GameMission): GameSave => ({
  mission: m.id, location: m.start.location, spawn: m.start.spawn, flags: [],
  wallet: { cash: 0, card: 120_000, ic: { owned: false, balance: 0, name: '' } },
  bag: [], phrases: [], manners: 0, spent: 0,
});

function load(): GameSave | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && s.wallet ? s : null; } catch { return null; }
}

export const save = signal<GameSave | null>(load());
effect(() => { try { if (save.value) localStorage.setItem(KEY, JSON.stringify(save.value)); } catch { /* private mode */ } });

export function newGame(m: GameMission) { save.value = fresh(m); }
export function update(fn: (s: GameSave) => GameSave) { if (save.value) save.value = fn(save.value); }

export const flags = computed(() => new Set(save.value?.flags ?? []));
export function setFlag(f: string) {
  if (!save.value || flags.value.has(f)) return;
  update((s) => ({ ...s, flags: [...s.flags, f] }));
}
export const has = (f: string) => (f.startsWith('!') ? !flags.value.has(f.slice(1)) : flags.value.has(f));

export function learnPhrase(p: string) { update((s) => (s.phrases.includes(p) ? s : { ...s, phrases: [...s.phrases, p] })); }
export function manners(delta: number) { update((s) => ({ ...s, manners: s.manners + delta })); }
export function pay(amount: number, how: 'cash' | 'ic' | 'card') {
  update((s) => {
    const w = { ...s.wallet, ic: { ...s.wallet.ic } };
    if (how === 'cash') w.cash -= amount; else if (how === 'ic') w.ic.balance -= amount; else w.card -= amount;
    return { ...s, wallet: w, spent: s.spent + amount };
  });
}

// ---------------------------------------------------------------- transient UI state (not saved)

/** The interaction prompt near the player. */
export const prompt = signal<{ id: string; label: string } | null>(null);
/** Which full-screen interaction is open (ATM, ticket machine, shop…). */
export const panel = signal<{ kind: string; id: string } | null>(null);
/** A short message at the top of the screen. */
export const toast = signal<{ text: string; tone: 'good' | 'bad' | 'info'; at: number } | null>(null);
export function say(text: string, tone: 'good' | 'bad' | 'info' = 'info') { toast.value = { text, tone, at: Date.now() }; }
/** Etiquette question on screen. */
export const quiz = signal<string | null>(null);
/** The phone (wallet, phrasebook, objectives). */
export const phoneOpen = signal(false);
/** Riding the real train between locations. */
export const gameRiding = signal(false);
