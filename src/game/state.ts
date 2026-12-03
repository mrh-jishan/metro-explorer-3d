import { computed, effect, signal } from '@preact/signals';
import type { Cond, Currency, Effect, Emote, GameMission, Item, Sfx } from './types';

/**
 * Game state: wallet, IC card, basket, flags, phrases and score, saved per
 * mission so each run survives a reload. Conditions and effects used by the
 * mission data are evaluated here.
 */
export interface Wallet { cash: number; card: number; ic: { owned: boolean; balance: number; name: string }; capSpent: number }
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
export type { Item };

const key = (mission: string) => `mx-game-v2:${mission}`;
const fresh = (m: GameMission): GameSave => ({
  mission: m.id, location: m.start.location, spawn: m.start.spawn, flags: [],
  wallet: { cash: m.wallet.cash, card: m.wallet.card, ic: m.wallet.ic ? { owned: true, ...m.wallet.ic } : { owned: false, balance: 0, name: '' }, capSpent: 0 },
  bag: [], phrases: [], manners: 0, spent: 0,
});

export const save = signal<GameSave | null>(null);
export const currency = signal<Currency>({ symbol: '¥', minor: 0, code: 'JPY' });
effect(() => { const s = save.value; if (s) try { localStorage.setItem(key(s.mission), JSON.stringify(s)); } catch { /* private mode */ } });

export function savedRun(mission: string): GameSave | null {
  try { const s = JSON.parse(localStorage.getItem(key(mission)) ?? 'null'); return s && s.wallet && 'capSpent' in s.wallet ? s : null; } catch { return null; }
}
export function newGame(m: GameMission) { currency.value = m.currency; save.value = fresh(m); }
export function resumeGame(m: GameMission) { currency.value = m.currency; save.value = savedRun(m.id) ?? fresh(m); }
export function update(fn: (s: GameSave) => GameSave) { if (save.value) save.value = fn(save.value); }

/** Money in the mission's currency: ¥1,200 · $2.90 · £3.85 · ₩1,500. */
export function money(n: number, c = currency.value): string {
  const a = Math.abs(n);
  const v = c.minor ? (a / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(a).toLocaleString('en-US');
  return `${n < 0 ? '-' : ''}${c.symbol}${v}`;
}

export const flags = computed(() => new Set(save.value?.flags ?? []));
export function setFlag(f: string) {
  if (!save.value || flags.value.has(f)) return;
  update((s) => ({ ...s, flags: [...s.flags, f] }));
}

export const basketTotal = () => (save.value?.bag ?? []).reduce((a, b) => a + b.price, 0);

/** Evaluate a condition (see Cond in types.ts). */
export function check(c: Cond | undefined, extra = 0): boolean {
  if (!c) return true;
  if (c.includes('&')) return c.split('&').every((x) => check(x.trim(), extra));
  const s = save.value;
  if (!s) return false;
  if (c.startsWith('!')) return !check(c.slice(1), extra);
  const m = c.match(/^(cash|ic|card)>=(basket|\d+)$/);
  if (m) {
    const need = m[2] === 'basket' ? basketTotal() + extra : Number(m[2]);
    const have = m[1] === 'cash' ? s.wallet.cash : m[1] === 'ic' ? s.wallet.ic.balance : s.wallet.card;
    return have >= need;
  }
  if (c === 'bag') return s.bag.length > 0;
  if (c === 'heat') return s.bag.some((b) => b.heat);
  if (c === 'icOwned') return s.wallet.ic.owned;
  return flags.value.has(c);
}

/** Text with {cash} {ic} {card} {basket} {total} filled in. */
export function fill(t: string, extra = 0): string {
  const s = save.value;
  if (!s) return t;
  return t
    .replace(/\{cash\}/g, money(s.wallet.cash))
    .replace(/\{ic\}/g, money(s.wallet.ic.balance))
    .replace(/\{card\}/g, money(s.wallet.card))
    .replace(/\{basket\}/g, s.bag.length ? s.bag.map((b) => b.name).join(', ') : 'nothing yet')
    .replace(/\{total\}/g, money(basketTotal() + extra));
}

/** Presentation hooks the game view registers (animation, sound, speech). */
export const fx: { emote: (e: Emote) => void; sfx: (s: Sfx) => void; speak: (text: string, lang: string) => void; goto: (location: string, spawn: string) => void; opengate: () => void } = {
  opengate: () => {},
  emote: () => {}, sfx: () => {}, speak: () => {}, goto: () => {},
};

export interface LogLine { who: 'staff' | 'you' | 'note'; text: string; local?: string }

/** Apply effects; returns log lines for a conversation. `extra` is added to basket payments. */
export function run(effects: Effect[] | undefined, extra = 0): LogLine[] {
  const out: LogLine[] = [];
  for (const e of effects ?? []) {
    if (e.cash || e.card) update((s) => ({ ...s, wallet: { ...s.wallet, cash: s.wallet.cash + (e.cash ?? 0), card: s.wallet.card + (e.card ?? 0) } }));
    if (e.ic) update((s) => ({ ...s, wallet: { ...s.wallet, ic: e.ic!.issue ? { owned: true, name: e.ic!.issue, balance: e.ic!.balance ?? 0 } : { ...s.wallet.ic, balance: s.wallet.ic.balance + (e.ic!.add ?? 0) } } }));
    if (e.pay) {
      const amt = e.pay.amount === 'basket' ? basketTotal() + extra : e.pay.amount;
      const from = e.pay.from;
      update((s) => {
        const w = { ...s.wallet, ic: { ...s.wallet.ic } };
        if (from === 'cash') w.cash -= amt; else if (from === 'ic') w.ic.balance -= amt; else w.card -= amt;
        return { ...s, wallet: w, spent: s.spent + amt };
      });
    }
    if (e.bag === 'clear') update((s) => ({ ...s, bag: [] }));
    if (e.phrase) update((s) => (s.phrases.includes(e.phrase!) ? s : { ...s, phrases: [...s.phrases, e.phrase!] }));
    if (e.manners) update((s) => ({ ...s, manners: s.manners + e.manners! }));
    if (e.flag) setFlag(e.flag);
    if (e.log) out.push(e.log);
    if (e.say) say(fill(e.say, extra), e.tone ?? 'info');
    if (e.emote) fx.emote(e.emote);
    if (e.opengate) setTimeout(() => fx.opengate(), 350);
    if (e.sfx) fx.sfx(e.sfx);
    if (e.speak) fx.speak(e.speak.text, e.speak.lang);
    if (e.goto) { const g = e.goto; setTimeout(() => fx.goto(g.location, g.spawn), 50); }
  }
  return out;
}

// ---------------------------------------------------------------- transient UI state (not saved)

export const prompt = signal<{ id: string; label: string } | null>(null);
/** Open screen: a script, a shelf, or null. */
export const panel = signal<{ kind: 'script' | 'shelf' | 'form'; id: string } | null>(null);
export const toast = signal<{ text: string; tone: 'good' | 'bad' | 'info'; at: number } | null>(null);
export function say(text: string, tone: 'good' | 'bad' | 'info' = 'info') { toast.value = { text, tone, at: Date.now() }; }
export const quiz = signal<string | null>(null);
export const phoneOpen = signal(false);
export const gameRiding = signal(false);
/** While riding: inside the train (the game) or outside (the 3D map ride). */
export const gameRideView = signal<'inside' | 'outside'>('inside');
export const muted = signal((() => { try { return localStorage.getItem('mx-mute') === '1'; } catch { return false; } })());
effect(() => { try { localStorage.setItem('mx-mute', muted.value ? '1' : '0'); } catch { /* private mode */ } });
