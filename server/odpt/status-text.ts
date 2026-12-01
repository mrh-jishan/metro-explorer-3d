/**
 * Service-status texts from operators are usually Japanese only. We classify
 * them and provide our own (human-written, not machine) English for the
 * standard phrases; anything else is shown in the original Japanese.
 */
export type LineState = 'normal' | 'delay' | 'suspended' | 'info';

const KNOWN: [RegExp, string][] = [
  [/^現在、?１５分以上の遅延はありません。?$/, 'No delays of 15 minutes or more at present.'],
  [/^平常(どおり|通り)?運転(しています|中)?。?$/, 'Trains are running normally.'],
  [/^現在、?平常(どおり|通り)?運転(しています)?。?$/, 'Trains are running normally.'],
];

export function classify(textJa: string): { state: LineState; en?: string } {
  const t = textJa.trim();
  for (const [re, en] of KNOWN) if (re.test(t)) return { state: 'normal', en };
  if (/運転を?見合わせ/.test(t)) return { state: 'suspended' };
  if (/遅れ|遅延|ダイヤが乱れ/.test(t)) return { state: 'delay' };
  if (/遅延はありません|平常/.test(t)) return { state: 'normal' };
  return { state: 'info' };
}
