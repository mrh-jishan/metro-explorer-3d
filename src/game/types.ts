/**
 * Data model for the travel game. Locations, machines, conversations and
 * missions are plain data: a new city or mission is a data file, not code.
 * Units: metres. x east, y up, z south. Money is in minor units
 * (yen, won, US cents, pence).
 */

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
  sets?: string;
  /** Played when used. */
  emote?: Emote;
}

/** A rectangular trigger area. Entering it sets the flag `zone:<id>`. */
export interface ZoneDef { id: string; at: V2; size: V2; label?: string }

/** A walking passer-by: loops through the points. */
export interface WalkerDef { path: V2[]; speed?: number; shirt?: number }

export type Ambient = 'hall' | 'station' | 'platform' | 'street' | 'shop' | 'shrine' | 'restaurant' | 'subway';

export interface LocationDef {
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
}

// ---------------------------------------------------------------- scripts (machines, conversations)

/**
 * A condition: a flag ("ic"), a negated flag ("!ic"), or a comparison on the
 * wallet: "cash>=1000", "ic>=200", "card>=500", "bag" (basket not empty),
 * "heat" (basket has something to heat), "icOwned".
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
  options: ScriptOption[];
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

export interface Objective {
  id: string;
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

export interface Currency { symbol: string; minor: 0 | 2; code: string }

export interface GameMission {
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
  catalogs?: Record<string, Item[]>;
  zones?: Record<string, ZoneTip>;
  phrases: Record<string, { local: string; ro: string; en: string }>;
  /** Board at a 'train' interactable: ride the real line in ride mode, then continue here. */
  ride?: { from: string; to: string; label: string; via?: string; arrive: { location: string; spawn: string }; flag: string; operator?: string; line?: string };
  /** Language for announcements and the player's speech (BCP 47). */
  lang: string;
  xp: number;
}
