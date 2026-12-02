/**
 * Data model for the travel game. Locations, interactables and missions are
 * plain data, so another city is a new data file, not new engine code.
 * Units: metres. x east, y up, z south (forward on the map = -z).
 */

export type V2 = [number, number];
export type V3 = [number, number, number];

/** A solid or decorative box. Solid boxes get a physics collider. */
export interface BoxDef { at: V3; size: V3; color: number; solid?: boolean; rotY?: number; emissive?: number }

/** A flat sign with text drawn on a canvas texture. */
export interface SignDef { at: V3; size: [number, number]; rotY?: number; text: string; sub?: string; bg: string; fg: string; arrow?: '←' | '→' | '↑' | '↓' }

/** Painted floor marking (queue lines, platform edge, footprints). */
export interface DecalDef { at: V2; size: V2; color: number; rotY?: number }

export type InteractKind = 'atm' | 'ticket' | 'gate' | 'shelf' | 'counter' | 'npc' | 'door' | 'train' | 'info';

export interface InteractableDef {
  id: string;
  kind: InteractKind;
  at: V2;
  /** Distance at which the prompt appears. */
  radius?: number;
  /** Button text, e.g. "Use the ATM". */
  label: string;
  /** door: location to go to and where to spawn there. */
  to?: { location: string; spawn: string };
  /** gate: the solid box that blocks the gate until it opens (index into boxes). */
  blocks?: number;
  /** Only shown when this game flag is set (or not set, with a leading '!'). */
  requires?: string;
}

/** A rectangular trigger area. Entering it sets the flag `zone:<id>`. */
export interface ZoneDef { id: string; at: V2; size: V2; label?: string }

/** A walking passer-by: loops through the points. */
export interface WalkerDef { path: V2[]; speed?: number; shirt?: number }

export interface LocationDef {
  id: string;
  name: string;
  nameLocal?: string;
  /** Floor rectangle centred on the origin. */
  size: V2;
  floor: number;
  wall: number;
  ceiling?: number;
  outdoor?: boolean;
  spawns: Record<string, { at: V2; heading: number }>;
  boxes: BoxDef[];
  signs: SignDef[];
  decals?: DecalDef[];
  interactables: InteractableDef[];
  zones?: ZoneDef[];
  walkers?: WalkerDef[];
  /** Standing people (staff, queues): position and facing. */
  standing?: { at: V2; heading: number; shirt?: number; staff?: boolean }[];
}

export interface Objective {
  id: string;
  text: string;
  hint?: string;
  /** Location where this objective happens. */
  location: string;
  /** Interactable or zone id the marker points at. */
  target?: string;
  /** Completes when this flag is set. */
  flag: string;
}

/** A one-off etiquette question, asked when its trigger flag is first set. */
export interface EtiquetteCheck {
  id: string;
  when: string;
  q: string;
  options: { t: string; ok?: boolean; f: string }[];
}

export interface GameMission {
  id: string;
  city: string;
  title: string;
  intro: string;
  start: { location: string; spawn: string };
  objectives: Objective[];
  etiquette: EtiquetteCheck[];
  /** The ride segment: board at the train interactable, ride the real line, resume here. */
  ride?: { from: string; to: string; arrive: { location: string; spawn: string }; flag: string; /** Operator of the first leg (the platform you board from). */ operator?: string };
  xp: number;
}
