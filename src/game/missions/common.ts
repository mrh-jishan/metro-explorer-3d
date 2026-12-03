import type { BoxDef, Script, SignDef } from '../types';

/**
 * Building blocks shared by missions: an ATM script, sign and layout helpers.
 * Money is in minor units of the mission's currency.
 */
export function atmScript(o: {
  title: string; sub: string; welcome: string; cards: string;
  amounts: number[]; fee: number; feeText: string; advice: string; languages: string[];
}): Script {
  return {
    id: 'atm', title: o.title, sub: o.sub, tone: 'kiosk', start: 'lang',
    screens: [
      { id: 'lang', title: o.welcome, text: 'Choose your language.', options: o.languages.map((t) => ({ t, next: 'card' })) },
      { id: 'card', title: 'Insert your card', text: o.cards, options: [], action: { kind: 'drag', prompt: 'Insert your card into the slot', item: '💳', itemLabel: 'Debit card', target: '▭', targetLabel: 'Card slot', effects: [{ sfx: 'card' }], next: 'pin' } },
      { id: 'pin', title: 'Enter your PIN', keypad: { digits: 4, next: 'menu', hint: 'Any four digits work here. Shield the keypad with your hand.' }, options: [] },
      { id: 'menu', title: 'Select a transaction', options: [{ t: 'Withdrawal', next: 'amount' }, { t: 'Balance inquiry', effects: [{ say: 'Available: {card}' }] }] },
      { id: 'amount', title: 'How much?', text: o.advice, options: o.amounts.map((a, i) => ({ t: `#${i}`, enable: `card>=${a + o.fee}`, next: `fee${i}` })) },
      ...o.amounts.map((_a, i) => ({
        id: `fee${i}`, title: 'Fee notice', text: o.feeText,
        options: [{ t: 'Accept and continue', next: `takecard${i}` }, { t: 'Cancel', next: null }],
      })),
      ...o.amounts.map((_a, i) => ({
        id: `takecard${i}`, title: 'Please take your card',
        options: [
          { t: 'Wait for the cash first', effects: [{ say: 'The card comes out first. Forgetting it in the ATM is the most common mistake: take it now.', tone: 'bad' as const, sfx: 'fail' as const }] },
        ],
        action: { kind: 'drag' as const, prompt: 'Your card is sticking out of the slot: take it', item: '💳', itemLabel: 'Your card', target: '👛', targetLabel: 'Wallet', effects: [{ sfx: 'card' as const }], next: `takecash${i}` },
      })),
      ...o.amounts.map((a, i) => ({
        id: `takecash${i}`, title: 'Please take your cash',
        options: [],
        action: { kind: 'drag' as const, prompt: 'Take your cash from the dispenser', item: '💴', itemLabel: 'Cash', target: '👛', targetLabel: 'Wallet', effects: [{ cash: a, card: -(a + o.fee), flag: 'cash', sfx: 'coin' as const, say: 'You now have {cash} in cash.', tone: 'good' as const }], next: null },
      })),
    ],
  };
}

/** Replace the "#i" amount placeholders an ATM script uses with formatted money. */
export function labelAmounts(s: Script, labels: string[]): Script {
  return { ...s, screens: s.screens.map((sc) => ({ ...sc, options: sc.options.map((o) => (o.t.startsWith('#') ? { ...o, t: labels[Number(o.t.slice(1))] } : o)) })) };
}

export const darkSign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [3.4, 0.7], text, sub, bg: '#1d2a2f', fg: '#ffffff', ...o });

/** A building-sized box for streets. */
export const facade = (x: number, z: number, w: number, d: number, h: number, color: number): BoxDef => ({ at: [x, h / 2, z], size: [w, h, d], color, solid: true });

/** Gate line across x = `x`: walls either side, cabinets, and flaps at the given z values (flaps are the first boxes returned). */
export function gateLine(x: number, lanes: number[], halfDepth: number, flap: number, cabinet = 0x4b5563, wall = 0xd1d5db): BoxDef[] {
  const flaps: BoxDef[] = lanes.map((z) => ({ at: [x, 0.45, z], size: [0.15, 0.9, 1.8], color: flap, solid: true }));
  // Cabinets fill every gap between flaps (and 0.35 m at each end), so the flaps are
  // the only way through. One cabinet per gap keeps box indices stable (flaps first).
  const lo = lanes[0] - 1.25, hi = lanes[lanes.length - 1] + 1.25;
  const edges = [lo, ...lanes.flatMap((z) => [z - 0.9, z + 0.9]), hi];
  const cab: BoxDef[] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], b = Math.max(edges[i + 1], a + 0.05);
    cab.push({ at: [x, 0.5, (a + b) / 2], size: [1.6, 1, b - a + 0.02], color: cabinet, solid: true });
  }
  const walls: BoxDef[] = [
    { at: [x, 1.5, (-halfDepth + lo) / 2], size: [0.4, 3, lo + halfDepth], color: wall, solid: true },
    { at: [x, 1.5, (hi + halfDepth) / 2], size: [0.4, 3, halfDepth - hi], color: wall, solid: true },
  ];
  return [...flaps, ...cab, ...walls];
}
