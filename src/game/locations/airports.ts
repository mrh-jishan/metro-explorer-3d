import type { BoxDef, InteractableDef, LocationDef, PropDef, SignDef, WalkerDef, ZoneDef, UiTheme } from '../types';

/**
 * Airport arrivals, in the order you meet them: immigration, baggage claim
 * and customs, the arrivals hall (ATMs, exchange, SIM, information) and the
 * way down (or up) to the trains. Each airport passes its own signage
 * theme, wording, brands and layout choices; the builders handle geometry.
 */
export interface AirportTheme {
  /** Directional signs: background and text (Heathrow: black on yellow; Japan and Korea: white/yellow on dark). */
  sign: string; signFg: string;
  /** Secondary signs (services). */
  sign2: string; sign2Fg: string;
  floor: number; wall: number;
}

const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
/** The game interface in an airport's colours: its dark sign colour and its bright one. */
export function uiFrom(t: AirportTheme): UiTheme {
  const [dark, bright] = lum(t.sign) < lum(t.sign2) ? [[t.sign, t.signFg], [t.sign2, t.sign2Fg]] : [[t.sign2, t.sign2Fg], [t.sign, t.signFg]];
  return { dark: dark[0], darkFg: dark[1], accent: bright[0], accentFg: bright[1] };
}

const sign = (t: AirportTheme, at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: t.sign, fg: t.signFg, ...o });
const crowd = (n: number, a: [number, number], b: [number, number], speed = 1.2): WalkerDef[] =>
  Array.from({ length: n }, (_, k) => ({ path: [[a[0] + (k % 5) * 1.6, a[1] + (k % 3)], [b[0] + (k % 4) * 1.7, b[1] - (k % 3)]], speed: speed + (k % 3) * 0.12 }));

// ---------------------------------------------------------------- immigration

/** Glass partitions between e-gates at `xs` on the line z, from x `from` to `to`: the lanes are the only way through. */
function glassWalls(xs: number[], z: number, from: number, to: number): BoxDef[] {
  const edges = [from, ...xs.flatMap((x) => [x - 0.73, x + 0.73]), to];
  const out: BoxDef[] = [];
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 0.02) out.push({ at: [(edges[i] + edges[i + 1]) / 2, 0.8, z], size: [edges[i + 1] - edges[i], 1.6, 0.12], color: 0xb8d4e3, solid: true });
  return out;
}

export function immigrationHall(o: {
  id: string; name: string; local?: string; t: AirportTheme;
  visitors: { text: string; sub?: string }; residents: { text: string; sub?: string };
  /** Visitors use booths, e-gates (UK) or kiosks + booths (US). */
  egates?: { text: string; sub?: string };
  kiosks?: { text: string; sub?: string };
  script: string; next: { location: string; spawn: string }; nextLabel: string; nextSign: { text: string; sub?: string };
  announce?: LocationDef['announce'];
  /** Writing desks with forms before the queue (script id). Officers then need your documents (flag "docs"). */
  formDesk?: { text: string; sub?: string; script: string };
}): LocationDef {
  const t = o.t;
  const props: PropDef[] = [
    { kind: 'stanchions', at: [-8, 3], length: 8, count: 5, color: 0x1e3a8a },
    { kind: 'stanchions', at: [9, 3], length: 8, count: 3, color: 0x1e3a8a },
    ...[-14, -10.8, -7.6, -4.4].map((x, i): PropDef => ({ kind: 'booth', at: [x, -4], text: String(i + 1) })),
    ...[6, 9.2, 12.4].map((x, i): PropDef => ({ kind: 'booth', at: [x, -4], text: String(i + 5) })),
    { kind: 'plant', at: [-18, 12] }, { kind: 'plant', at: [18, 12] },
  ];
  if (o.egates) props.push(...[-1.6, 0.4, 2.4].map((x): PropDef => ({ kind: 'egate', at: [x, -4] })));

  if (o.kiosks) props.push(...[-15, -12, -9].map((x): PropDef => ({ kind: 'ticketMachine', at: [x, 9], rotY: Math.PI, text: 'Kiosk', sub: 'Passport', accent: 0x1d4ed8, color: 0xe5e7eb })));
  const boxes: BoxDef[] = [
    // Wall separating the queue hall from the area beyond the booths (gaps at the booths).
    { at: [-17.8, 1.5, -4], size: [4.4, 3, 0.3], color: t.wall, solid: true },
    { at: [16.8, 1.5, -4], size: [6.4, 3, 0.3], color: t.wall, solid: true },
    ...(o.egates ? glassWalls([-1.6, 0.4, 2.4], -4, -3.4, 4.6) : []),
    ...(o.egates ? [] : [{ at: [0.6, 1.5, -4] as [number, number, number], size: [8, 3, 0.3] as [number, number, number], color: t.wall, solid: true }]),
  ];
  const signs: SignDef[] = [
    sign(t, [-8, 4.6, 7.6], o.visitors.text, o.visitors.sub, { rotY: Math.PI, size: [5.6, 0.9] }),
    sign(t, [9, 4.6, 7.6], o.residents.text, o.residents.sub, { rotY: Math.PI, size: [5.6, 0.9] }),
    sign(t, [0, 4.6, -13.6], o.nextSign.text, o.nextSign.sub, { size: [5.2, 0.9], arrow: '↑' }),
  ];
  if (o.egates) signs.push(sign(t, [0.4, 4.6, 7.6], o.egates.text, o.egates.sub, { rotY: Math.PI, size: [4.6, 0.9] }));
  if (o.kiosks) signs.push(sign(t, [-12, 3.6, 10.4], o.kiosks.text, o.kiosks.sub, { rotY: Math.PI, size: [5, 0.8], bg: t.sign2, fg: t.sign2Fg }));
  const interactables: InteractableDef[] = [
    { id: 'officer', kind: 'npc', script: o.script, at: [-8, -2.4], label: 'Go to the officer', radius: 1.8, queue: 'queue', ...(o.formDesk ? { requires: 'docs', blockedSay: 'Get your entry documents ready first: Visit Japan Web QR, or the paper forms at the desk on the left.' } : {}) },
    { id: 'next', kind: 'door', at: [0, -13.6], label: o.nextLabel, to: o.next, radius: 2.4, requires: 'immigration', blockedSay: 'Clear immigration first.' },
  ];
  if (o.egates) interactables.push({ id: 'egates', kind: 'npc', script: `${o.script}-egate`, at: [0.4, -2.4], label: 'Use an ePassport gate', radius: 1.6 });
  if (o.kiosks) interactables.push({ id: 'kiosk', kind: 'machine', script: `${o.script}-kiosk`, at: [-12, 7.8], label: 'Use a passport kiosk', radius: 2.2 });
  if (o.formDesk) {
    props.push({ kind: 'kiosk', at: [-15, 9], rotY: Math.PI, text: o.formDesk.text, sub: o.formDesk.sub, accent: 0x334155, width: 3.4 });
    interactables.push({ id: 'forms', kind: 'npc', script: o.formDesk.script, at: [-15, 7.6], label: 'Entry documents (form desk)', radius: 2 });
  }
  // 'queue': the middle lane of the visitors' line, reachable only by walking the line.
  const zones: ZoneDef[] = [{ id: 'residents', at: [9, 4], size: [5, 6] }, { id: 'visitors', at: [-8, 4], size: [6, 6] }, { id: 'queue', at: [-8, 3], size: [0.8, 5] }];
  return {
    id: o.id, name: o.name, nameLocal: o.local, size: [40, 30], floor: t.floor, wall: t.wall, ceiling: 7, ambient: 'hall', announce: o.announce,
    spawns: { gate: { at: [0, 9.5], heading: 0 } },
    boxes, signs, props, interactables, zones,
    standing: [
      ...[-14, -10.8, -7.6, -4.4, 6, 9.2, 12.4].map((x) => ({ at: [x, -4.6] as [number, number], heading: Math.PI, staff: true })),
      ...[-6.8, -5.6, -8, 9, 10.2].map((x, i) => ({ at: [x, [2.2, -0.2, 5.4, 1.2, 0][i]] as [number, number], heading: [Math.PI, 0, Math.PI, Math.PI, 0][i], shirt: [0x334155, 0x9f1239, 0x0e7490, 0xe2e8f0, 0x1f2937][i] })),
    ],
    walkers: crowd(5, [-12, 12], [6, -12], 1.0),
  };
}

// ---------------------------------------------------------------- baggage claim + customs

export function baggageHall(o: {
  id: string; name: string; local?: string; t: AirportTheme;
  carousels: { n: string; flight: string }[]; yours: string;
  board: { title: string; lines: string[] };
  customs: { kind: 'egates'; text: string; sub?: string; script: string; desk?: { script: string; requires?: string; blockedSay?: string }; requires?: string; blockedSay?: string } | { kind: 'channels'; green: string; red: string; greenSub?: string; redSub?: string; script: string };
  next: { location: string; spawn: string }; nextLabel: string;
}): LocationDef {
  const t = o.t;
  const props: PropDef[] = [
    ...o.carousels.map((c, i): PropDef => ({ kind: 'carousel', at: [i === 0 ? -9 : 9, 3], rotY: Math.PI / 2, length: 10, text: c.n, sub: c.flight, count: 12 })),
    { kind: 'board', at: [13, 11], text: o.board.title, lines: o.board.lines },
    { kind: 'trolleys', at: [-18, 12], count: 6 }, { kind: 'trolleys', at: [18, 12], count: 6 },
  ];
  const signs: SignDef[] = [];
  const interactables: InteractableDef[] = o.carousels.map((c, i) => ({ id: `carousel-${c.n}`, kind: 'npc' as const, script: c.n === o.yours ? 'bag' : 'wrongbag', at: [i === 0 ? -6.4 : 6.4, 3] as [number, number], label: `Look for your bag at carousel ${c.n}`, radius: 2.2 }));
  const boxes: BoxDef[] = [];
  const zones: ZoneDef[] = [];
  if (o.customs.kind === 'egates') {
    // Five e-gates, plus a staffed gate beside the inspection counter (opened by the officer).
    props.push(...[-7, -4, -2, 0, 2, 4].map((x): PropDef => ({ kind: 'egate', at: [x, -11], color: x === -7 ? 0xfca5a5 : undefined })));
    boxes.push(...glassWalls([-7, -4, -2, 0, 2, 4], -11, -8.5, 8));
    props.push({ kind: 'kiosk', at: [-10, -11], text: 'Declare', sub: 'Red counter · 課税', accent: 0xb91c1c, width: 3 });
    signs.push(sign(t, [0, 4.6, -10.6], o.customs.text, o.customs.sub, { rotY: Math.PI, size: [6.4, 0.9] }));
    boxes.push({ at: [-15.5, 1.5, -11], size: [9, 3, 0.3], color: t.wall, solid: true }, { at: [14, 1.5, -11], size: [12, 3, 0.3], color: t.wall, solid: true });
    interactables.push({ id: 'customs', kind: 'npc', script: o.customs.script, at: [0, -9.4], label: 'Use a customs e-gate', radius: 2.2, requires: o.customs.requires, blockedSay: o.customs.blockedSay });
    if (o.customs.desk) interactables.push({ id: 'customs-desk', kind: 'npc', script: o.customs.desk.script, at: [-10, -9.6], label: 'Customs inspection counter', radius: 2, requires: o.customs.desk.requires, blockedSay: o.customs.desk.blockedSay });
  } else {
    // Green channel (left) and red channel (right), with an officer at each.
    boxes.push({ at: [0, 1.5, -11], size: [0.3, 3, 6], color: t.wall, solid: true }, { at: [-14, 1.5, -11], size: [12, 3, 0.3], color: t.wall, solid: true }, { at: [14, 1.5, -11], size: [12, 3, 0.3], color: t.wall, solid: true });
    signs.push(
      { at: [-4, 4, -8.4], size: [5, 0.9], rotY: Math.PI, text: o.customs.green, sub: o.customs.greenSub, bg: '#15803d', fg: '#ffffff' },
      { at: [4, 4, -8.4], size: [5, 0.9], rotY: Math.PI, text: o.customs.red, sub: o.customs.redSub, bg: '#b91c1c', fg: '#ffffff' },
    );
    zones.push({ id: 'green', at: [-4, -11], size: [7, 3] }, { id: 'red', at: [4, -11], size: [7, 3] });
    interactables.push({ id: 'customs', kind: 'npc', script: o.customs.script, at: [-4, -9.4], label: 'Walk through the green channel', radius: 2.2 });
  }
  interactables.push({ id: 'next', kind: 'door', at: [0, -15], label: o.nextLabel, to: o.next, radius: 2.6, requires: 'customs', blockedSay: 'Collect your bag and clear customs first.' });
  return {
    id: o.id, name: o.name, nameLocal: o.local, size: [46, 34], floor: t.floor, wall: t.wall, ceiling: 7, ambient: 'hall',
    spawns: { imm: { at: [-3, 11], heading: 0 } },
    boxes, signs, props, interactables, zones,
    standing: [
      ...[-6.6, -6.4, -11.6, 6.6, 11.6, 6.4].map((x, i) => ({ at: [x, -2 + i * 1.4] as [number, number], heading: x < 0 ? -Math.PI / 2 : Math.PI / 2, shirt: [0x334155, 0x9f1239, 0xe2e8f0, 0x0e7490, 0x1f2937, 0xf59e0b][i] })),
      { at: [o.customs.kind === 'egates' ? -10 : 4, -12.2], heading: 0, staff: true },
    ],
    walkers: crowd(4, [-14, 14], [-3, -9], 1.0),
  };
}

// ---------------------------------------------------------------- arrivals hall

export function arrivalsHall(o: {
  id: string; name: string; local?: string; t: AirportTheme;
  atm: { text: string; sub?: string; color: number; accent: number; script: string };
  kiosks: { text: string; sub?: string; accent: number; script?: string; label?: string }[];
  board: { title: string; lines: string[] };
  /** Down to the trains (escalator into the floor) or up (escalator to a mezzanine/AirTrain). */
  trains: { text: string; sub?: string; dir: 'down' | 'up'; to: { location: string; spawn: string } };
  greeting?: string;
  announce?: LocationDef['announce'];
  /** Extra doors, signs and props (e.g. exits to buses and taxis). */
  extra?: { interactables?: InteractableDef[]; signs?: SignDef[]; props?: PropDef[]; boxes?: BoxDef[] };
}): LocationDef {
  const t = o.t;
  const kioskX = [-8, 0, 8, 16];
  const props: PropDef[] = [
    { kind: 'atm', at: [-22, -15], text: o.atm.text, sub: o.atm.sub, color: o.atm.color, accent: o.atm.accent },
    { kind: 'atm', at: [-20.8, -15], text: o.atm.text, sub: o.atm.sub, color: o.atm.color, accent: o.atm.accent },
    ...o.kiosks.map((k, i): PropDef => ({ kind: 'kiosk', at: [kioskX[i], -15], text: k.text, sub: k.sub, accent: k.accent, width: 3.2 })),
    { kind: 'board', at: [-16, 9], text: o.board.title, lines: o.board.lines },
    { kind: 'bench', at: [12, 6], length: 4 }, { kind: 'bench', at: [12, 9], length: 4 },
    { kind: 'plant', at: [-27, 14] }, { kind: 'plant', at: [6, -14] },
    { kind: 'escalator', at: [24, 2], rotY: Math.PI / 2, length: 9, rise: 5, dir: o.trains.dir, to: o.trains.to },
  ];
  const interactables: InteractableDef[] = [
    { id: 'atm', kind: 'machine', script: o.atm.script, at: [-21.4, -13.7], label: `Use the ${o.atm.text} ATM`, radius: 1.8 },
    ...o.kiosks.map((k, i): InteractableDef => ({ id: `kiosk${i}`, kind: 'npc', script: k.script ?? 'kioskinfo', at: [kioskX[i], -13.6], label: k.label ?? k.text, radius: 1.8 })),
  ];
  return {
    id: o.id, name: o.name, nameLocal: o.local, size: [60, 34], floor: t.floor, wall: t.wall, ceiling: 8, ambient: 'hall', announce: o.announce,
    spawns: { customs: { at: [4, 12], heading: 0.4 }, back: { at: [16, 2], heading: Math.PI / 2 } },
    boxes: [
      // Meeting barrier with greeters, sliding doors you came through.
      { at: [-6, 0.5, 10.5], size: [14, 1, 0.12], color: 0x9ca3af, solid: true },
      { at: [-6, 1.5, 16.85], size: [6, 3, 0.2], color: 0x9fd3e6 },
      ...(o.extra?.boxes ?? []),
    ],
    signs: [
      sign(t, [-6, 4.4, 16.6], 'Arrivals', o.greeting, { rotY: Math.PI, size: [5, 0.9] }),
      sign(t, [20, 4.6, 2], o.trains.text, o.trains.sub, { rotY: -Math.PI / 2, size: [5, 0.9], arrow: o.trains.dir === 'down' ? '↓' : '↑' }),
      sign(t, [2, 4.6, 0], o.trains.text, o.trains.sub, { rotY: -Math.PI / 2, size: [5, 0.9], arrow: '→' }),
      ...(o.extra?.signs ?? []),
    ],
    props: [...props, ...(o.extra?.props ?? [])], interactables: [...interactables, ...(o.extra?.interactables ?? [])],
    zones: [{ id: 'escalator', at: [24, 2], size: [9, 1.4] }],
    standing: [
      ...[-12, -10, -7, -4, -1, 1].map((x, i) => ({ at: [x, 9.6] as [number, number], heading: Math.PI, shirt: [0x334155, 0x9f1239, 0xe2e8f0, 0x0e7490, 0x1f2937, 0xf59e0b][i], emote: (i % 3 === 0 ? 'wave' : undefined) as 'wave' | undefined })),
      ...kioskX.slice(0, o.kiosks.length).map((x) => ({ at: [x, -15.8] as [number, number], heading: Math.PI, shirt: 0x1f3b63 })),
    ],
    walkers: crowd(10, [-26, 12], [18, -8], 1.2),
  };
}
