import { useSignal } from '@preact/signals';
import type { CostGuide } from '../core/costs';

type Style = 'budget' | 'mid' | 'premium';
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`);

export function Costs({ guide }: { guide: CostGuide }) {
  const money = (n: number) => `${guide.symbol}${Math.round(n).toLocaleString('en-US')}`;
  return (
    <>
      <div class="sheet-eyebrow">Plan your budget</div>
      <h1>Travel cost comparison</h1>
      <p class="lede">Compare the most common first-trip routes, then estimate your daily budget. Prices are approximate and change, so always check before you travel.</p>
      <div class="routes">
        {guide.routes.map((r) => {
          const max = Math.max(...r.options.map((o) => o.price));
          return (
            <section key={r.title} class="route">
              <h2>{r.title}</h2>
              <div class="route-rows">
                {r.options.map((o) => (
                  <div key={o.name} class="rrow">
                    <div class="rname"><b>{o.name}</b><span>to {o.to}{o.tag && <> · <em>{o.tag}</em></>}</span></div>
                    <div class="rbar"><span style={{ width: `${Math.max(4, (o.price / max) * 100)}%` }} /></div>
                    <div class="rnum"><b>≈ {money(o.price)}</b><span>{dur(o.mins)}</span></div>
                    <div class="rnote">{o.note}</div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <BudgetCalculator guide={guide} money={money} />
    </>
  );
}

function BudgetCalculator({ guide, money }: { guide: CostGuide; money: (n: number) => string }) {
  const nights = useSignal(7), people = useSignal(2), airport = useSignal(guide.airports[0]?.id ?? ''), style = useSignal<Style>('mid');
  const extras = useSignal<Record<string, boolean>>(Object.fromEntries(guide.extras.map((e) => [e.id, e.defaultOn])));
  const fx = useSignal(guide.perUsd);
  const st = guide.styles[style.value];
  const days = nights.value + 1, n = people.value;
  const ap = guide.airports.find((a) => a.id === airport.value);
  const rows: [string, number][] = [
    ['🏨 Accommodation', st.hotel * nights.value * Math.ceil(n / 2)],
    ['🍜 Food & drinks', st.food * days * n],
    ['🚃 Local transport', st.transit * days * n],
    ['🎟️ Sights & activities', st.sights * days * n],
  ];
  if (ap) rows.push(['✈️ Airport transfers', ap.oneWay[style.value] * 2 * n]);
  for (const e of guide.extras) if (extras.value[e.id]) rows.push([`🚄 ${e.label}`, e.price * n]);
  const total = rows.reduce((a, [, v]) => a + v, 0);
  const max = Math.max(...rows.map(([, v]) => v));
  const rate = fx.value > 0 ? fx.value : guide.perUsd;
  const usd = (v: number) => `≈ US$${Math.round(v / rate).toLocaleString('en-US')}`;
  return (
    <section class="calc">
      <h2>Trip budget estimator</h2>
      <div class="calc-grid">
        <label>Nights<input type="range" min={2} max={21} value={nights.value} onInput={(e) => (nights.value = +e.currentTarget.value)} /><output>{nights.value}</output></label>
        <label>Travellers<input type="range" min={1} max={6} value={n} onInput={(e) => (people.value = +e.currentTarget.value)} /><output>{n}</output></label>
        <label>Arrival airport<select value={airport.value} onChange={(e) => (airport.value = e.currentTarget.value)}>{guide.airports.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Travel style<select value={style.value} onChange={(e) => (style.value = e.currentTarget.value as Style)}>{(Object.keys(guide.styles) as Style[]).map((k) => <option key={k} value={k}>{guide.styles[k].label}</option>)}</select></label>
        {guide.extras.map((e) => (
          <label key={e.id} class="check"><input type="checkbox" checked={extras.value[e.id]} onChange={(ev) => (extras.value = { ...extras.value, [e.id]: ev.currentTarget.checked })} /> {e.label}</label>
        ))}
        <label>{guide.symbol} per US$<input type="number" min={1} step={1} value={fx.value} onInput={(e) => (fx.value = +e.currentTarget.value)} /></label>
      </div>
      <p class="style-desc muted">{st.desc}</p>
      <div class="calc-rows">{rows.map(([k, v]) => <div key={k} class="crow"><span>{k}</span><div class="cbar"><i style={{ width: `${(v / max) * 100}%` }} /></div><b>{money(v)}</b></div>)}</div>
      <div class="calc-total">
        <div><small>Estimated total</small><b>{money(total)}</b><span>{usd(total)}</span></div>
        <div><small>Per person per day</small><b>{money(total / n / days)}</b><span>{usd(total / n / days)}</span></div>
      </div>
      <p class="muted small">Hotel cost assumes one room per two travellers. Excludes international flights and shopping.</p>
    </section>
  );
}
