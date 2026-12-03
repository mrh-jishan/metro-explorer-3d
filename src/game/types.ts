/**
 * Data model for the travel game. Locations, machines, conversations and
 * missions are plain data: a new city or mission is a data file, not code.
 * Units: metres. x east, y up, z south. Money is in minor units
 * (yen, won, US cents, pence).
 */

import type { TrainStyle } from './locations/trains';
export type { TrainStyle };

export type V2 = [number, number];
export type V3 = [number, number, number];

/** A solid or decorative box. Solid boxes get a physics collider. */
export interface BoxDef { at: V3; size: V3; color: number; solid?: boolean; rotY?: number; emissive?: number }

/** A flat sign with text drawn on a canvas texture. */
export interface SignDef { at: V3; size: [number, number]; rotY?: number; text: string; sub?: string; bg: string; fg: string; arrow?: '←' | '→' | '↑' | '↓' }

/** Painted floor marking (queue lines, platform edge, crossings). */
export interface DecalDef { at: V2; size: V2; color: number; rotY?: number }

export type InteractKind = 'machine' | 'gate' | 'shelf' | 'counter' | 'npc' | 'door' | 'train' | 'info' | 'spot';

/** Gate behaviour: what you tap and what it costs. */
export interface GateDef {
  /** ic: tap a transit card · contactless: tap a bank card · ticket: insert a paper ticket (needs `needs`). */
  pay: 'ic' | 'contactless' | 'ticket';
  /** ticket gates: the flag that means you hold a valid ticket, and the message if not. */
  needs?: string;
  missing?: string;
  /** A second flag set on success (e.g. "through the gates", whichever line you chose). */
  also?: string;
  dir: 'in' | 'out';
  /** Fare charged here (out gates, or flat fares charged on entry). */
  fare?: number;
  /** Minimum balance needed to enter (IC cards). */
  min?: number;
  flag: string;
}

export interface InteractableDef {
  id: string;
  kind: InteractKind;
  at: V2;
  radius?: number;
  /** Button text, e.g. "Use the ATM". */
  label: string;
  /** door: location and spawn to go to. */
  to?: { location: string; spawn: string };
  /** Must have walked the queue first (zone id; its flag zone:<id>). */
  queue?: string;
  /** gate: index of the box that blocks the lane until it opens. */
  blocks?: number;
  gate?: GateDef;
  /** Opens this script (machine, counter, npc). */
  script?: string;
  /** shelf: catalogue id. */
  shop?: string;
  /** Only shown when this condition holds (see Cond). */
  requires?: Cond;
  /** Shown instead of opening when the condition fails. */
  blockedSay?: string;
  /** Flag set when used (e.g. entering a shop). */
  /** A message when used (e.g. a wrong platform, a photo spot). */
  say?: string;
  tone?: 'good' | 'bad' | 'info';
  sets?: string;
  /** train: which of the mission's rides this boards (default 'main'). */
  ride?: string;
  /** Played when used. */
  emote?: Emote;
}

/** A rectangular trigger area. Entering it sets the flag `zone:<id>`; with `to`, it also moves you there. */
export interface ZoneDef { id: string; at: V2; size: V2; label?: string; to?: { location: string; spawn: string } }

/**
 * Detailed props built by the engine (see engine/prefabs.ts). Front faces +z
 * before rotation. Escalators going down cut a hole in the floor; their
 * steps carry you, and the end of the run can move you to another location.
 */
export type PropKind = 'atm' | 'ticketMachine' | 'escalator' | 'booth' | 'egate' | 'kiosk' | 'carousel' | 'stanchions' | 'bench' | 'plant' | 'trolleys' | 'board' | 'trainWindow' | 'trainDisplay' | 'seats' | 'poles' | 'goods';
export interface PropDef {
  kind: PropKind;
  at: V2;
  rotY?: number;
  /** Brand / title text (ATM header, booth lamp, kiosk name, board title). */
  text?: string;
  sub?: string;
  color?: number;
  accent?: number;
  /** escalator: horizontal run (m), rise (m), direction; carousel/stanchions: length. */
  length?: number;
  rise?: number;
  dir?: 'up' | 'down';
  width?: number;
  count?: number;
  /** escalator: where the end of the run takes you. */
  to?: { location: string; spawn: string };
  /** Lines for boards (arrivals screens). */
  lines?: string[];
}

/** A walking passer-by: loops through the points. */
export interface WalkerDef { path: V2[]; speed?: number; shirt?: number }

export type Ambient = 'hall' | 'station' | 'platform' | 'street' | 'shop' | 'shrine' | 'restaurant' | 'subway';

export interface LocationDef {
  /** Interface colours here (overrides the mission's). */
  ui?: UiTheme;
  id: string;
  name: string;
  nameLocal?: string;
  size: V2;
  floor: number;
  wall: number;
  ceiling?: number;
  outdoor?: boolean;
  /** Sky / fog colour outdoors. */
  sky?: number;
  ambient?: Ambient;
  /** Spoken announcements, repeated while you're here. */
  announce?: { text: string; lang: string; every?: number }[];
  spawns: Record<string, { at: V2; heading: number }>;
  boxes: BoxDef[];
  signs: SignDef[];
  decals?: DecalDef[];
  interactables: InteractableDef[];
  zones?: ZoneDef[];
  walkers?: WalkerDef[];
  standing?: { at: V2; heading: number; shirt?: number; staff?: boolean; emote?: Emote }[];
  props?: PropDef[];
  /** Signage style: colours used by helpers and props. */
  theme?: { sign: string; signFg: string; accent: string };
}

// ---------------------------------------------------------------- scripts (machines, conversations)

/**
 * A condition: a flag ("ic"), a negated flag ("!ic"), or a comparison on the
 * wallet: "cash>=1000", "ic>=200", "card>=500", "bag" (basket not empty),
 * "heat" (basket has something to heat), "icOwned". Combine with "&" (all must hold).
 */
export type Cond = string;

export type Emote = 'bow' | 'wave' | 'clap' | 'pray' | 'nod';
export type Sfx = 'beep' | 'ok' | 'fail' | 'coin' | 'card' | 'chime' | 'door' | 'bell' | 'gong' | 'clap';

export interface Effect {
  flag?: string;
  manners?: number;
  phrase?: string;
  say?: string;
  tone?: 'good' | 'bad' | 'info';
  /** Wallet changes (minor units). cash/card: + adds, - removes. Not counted as spending. */
  cash?: number;
  card?: number;
  /** Issue an IC card (name, balance) or add to its balance. */
  ic?: { issue?: string; balance?: number; add?: number };
  /** Spending: amount (or the basket total plus vars.extra) taken from cash, IC or card. */
  pay?: { amount: number | 'basket'; from: 'cash' | 'ic' | 'card' };
  bag?: 'clear';
  /** A line in the conversation log. */
  log?: { who: 'staff' | 'you' | 'note'; text: string; local?: string };
  emote?: Emote;
  sfx?: Sfx;
  speak?: { text: string; lang: string };
  /** Move to another location (e.g. after a taxi ride). */
  goto?: { location: string; spawn: string };
  /** Open the e-gate nearest to you (glass slides back), then walk through. */
  opengate?: boolean;
  /** Script variables (e.g. bag fee), used by "basket" payments as extra. */
  extra?: number;
}

export interface ScriptOption {
  t: string;
  sub?: string;
  /** Hidden unless this holds. */
  show?: Cond;
  /** Disabled (greyed) unless this holds. */
  enable?: Cond;
  effects?: Effect[];
  /** Next screen id; null closes the script. Omitted: stay. */
  next?: string | null;
  /** Opens this form (mission.forms) instead; the script closes. */
  form?: string;
}

export interface ScriptScreen {
  id: string;
  /** Big heading on a machine screen. */
  title?: string;
  /** Body text. {cash} {ic} {card} {basket} {total} are filled in. */
  text?: string;
  /** Spoken by staff (shown as a chat bubble) when the screen opens. */
  staff?: { text: string; local?: string };
  /** A PIN pad: any digits, then go to `next`. */
  keypad?: { digits: number; next: string; hint?: string };
  /** A physical action instead of (or besides) choices: hand over, press, tap. */
  action?: ScreenAction;
  options: ScriptOption[];
}

/**
 * Something you do with your hands: drag an item onto a target (passport to
 * the officer, card into the slot, cash onto the tray), hold a pad (fingers on
 * the scanner), or tap a target (`count` times: bell, claps).
 */
export interface ScreenAction {
  kind: 'drag' | 'hold' | 'tap';
  prompt: string;
  item?: string;
  itemLabel?: string;
  target: string;
  targetLabel?: string;
  /** hold: seconds to hold. */
  seconds?: number;
  /** tap: how many taps. */
  count?: number;
  /** Shown in the conversation once done, e.g. "(You hand over your passport.)" */
  done?: string;
  effects?: Effect[];
  next?: string | null;
}

export interface Script {
  id: string;
  title: string;
  sub?: string;
  /** kiosk = machine screen, light = conversation. */
  tone: 'kiosk' | 'light';
  start: string;
  screens: ScriptScreen[];
}

export interface Item { id: string; name: string; local: string; price: number; heat?: boolean }

// ---------------------------------------------------------------- missions

/** One field of a paper (or online) form. Choices keep it quick on phones. */
export interface FormField {
  id: string;
  label: string;
  local?: string;
  options: string[];
  /** Accepted answer(s). */
  answer: string | string[];
  /** Shown when the answer is wrong. */
  why: string;
}

/** A form to fill in (disembarkation card, customs declaration, e-Arrival...). */
export interface FormDef {
  id: string;
  title: string;
  local?: string;
  intro: string;
  fields: FormField[];
  /** Applied when everything is filled in correctly. */
  done: Effect[];
}

/** The player's travel documents (shown next to forms). */
export interface Traveller {
  name: string; nationality: string; passport: string; born: string; sex: string;
  flight: string; from: string; stay: string; hotel: string; address: string; phone: string; purpose: string;
}

export interface Objective {
  id: string;
  /** Only part of the mission when this holds (e.g. the train path, not the bus). */
  when?: Cond;
  text: string;
  hint?: string;
  location: string;
  /** Interactable or zone id the marker points at. */
  target?: string;
  flag: string;
}

/** A one-off etiquette question, asked when its trigger flag is first set. */
export interface EtiquetteCheck {
  id: string;
  when: string;
  q: string;
  options: { t: string; ok?: boolean; f: string }[];
}

/** What happens when you walk into a zone. */
export interface ZoneTip {
  say?: string;
  tone?: 'good' | 'bad' | 'info';
  /** Only if this condition holds (e.g. "!zone:platform1"). */
  when?: Cond;
  manners?: number;
  /** Which side of the zone you should be on (-1 = left/north/west half, 1 = the other). */
  side?: { want: -1 | 1; good: string; bad: string };
  speak?: { text: string; lang: string };
}

export interface Ride {
  label: string; via?: string; car: TrainStyle; arrive: { location: string; spawn: string }; flag: string;
  from?: string; to?: string; operator?: string; line?: string;
  stops?: { name: string; local?: string; min: number; tunnel?: boolean }[];
  doors?: 'left' | 'right';
}

export interface Currency { symbol: string; minor: 0 | 2; code: string }

/** Interface colours for a mission or place (airport wayfinding palettes). */
export interface UiTheme {
  /** Highlights: objective bar, focus rings, Run toggle (e.g. Japan's yellow). */
  accent: string; accentFg: string;
  /** Sign-like surfaces: panel headers, toasts, the interact button. */
  dark: string; darkFg: string;
}

export interface GameMission {
  /** Interface colours (airport missions use the airport's sign palette). */
  ui?: UiTheme;
  id: string;
  city: string;
  title: string;
  /** One line for the mission list. */
  blurb: string;
  intro: string;
  /** Shown when complete. */
  summary: string;
  icon: string;
  minutes: number;
  currency: Currency;
  /** Starting money (minor units). */
  wallet: { cash: number; card: number; ic?: { name: string; balance: number } };
  /** Daily cap for contactless pay-as-you-go (London). */
  fareCap?: number;
  start: { location: string; spawn: string };
  locations: Record<string, LocationDef>;
  objectives: Objective[];
  etiquette: EtiquetteCheck[];
  scripts: Record<string, Script>;
  forms?: Record<string, FormDef>;
  traveller?: Traveller;
  catalogs?: Record<string, Item[]>;
  zones?: Record<string, ZoneTip>;
  phrases: Record<string, { local: string; ro: string; en: string }>;
  /**
   * Rides, by id: board at a 'train' interactable (its `ride`, default 'main'),
   * ride inside the car (and, for lines on the map, the real train in the 3D
   * city), then continue at `arrive`. Map rides give from/to (and operator or
   * line); rides outside the map give `stops`.
   */
  rides?: Record<string, Ride>;
  /** Language for announcements and the player's speech (BCP 47). */
  lang: string;
  xp: number;
}
