import { useSignal } from '@preact/signals';
import { formatClock } from '../sim/network';
import { network } from '../state/city';
import { period, simMinute } from '../state/sim';
import { go, journey, journeyOptions, planChoice, planFrom, planIncludeBuses, planTo } from '../state/ui';
import type { OptionTag } from '../sim/planner';
import { LineBadge, Panel, mins, yen } from './common';
import { startJourney } from '../state/ride';

const TAG_LABEL: Record<OptionTag, string> = { fastest: 'Fastest', cheapest: 'Cheapest', fewestTransfers: 'Fewest transfers' };

function StationPicker({ label, value, onPick, autoFocus }: { label: string; value: string | null; onPick: (id: string) => void; autoFocus?: boolean }) {
  const net = network.value!;
  const q = useSignal('');
  const focused = useSignal(false);
  const sel = value && value !== '-' ? net.station[value] : null;
  const query = q.value.trim().toLowerCase();
  const results = query
    ? net.stations.filter((s) => s.name.toLowerCase().includes(query) || s.nameLocal.includes(q.value.trim())).sort((a, b) => b.lines.length - a.lines.length).slice(0, 8)
    : [];
  return (
    <div class="picker">
      <label>{label}</label>
      <input
        type="search"
        placeholder="Search stations, e.g. Shibuya or 渋谷"
        value={focused.value ? q.value : sel ? `${sel.name}  ${sel.nameLocal}` : ''}
        autoFocus={autoFocus}
        onFocus={() => { focused.value = true; q.value = ''; }}
        onBlur={() => setTimeout(() => (focused.value = false), 150)}
        onInput={(e) => (q.value = e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { onPick(results[0].id); (e.currentTarget as HTMLInputElement).blur(); } }}
      />
      {focused.value && results.length > 0 && (
        <div class="picker-list">
          {results.map((s) => (
            <button key={s.id} onMouseDown={() => onPick(s.id)}>
              <b>{s.name}</b><span class="muted">{s.nameLocal}</span>
              <span class="mini-badges">{s.lines.slice(0, 6).map((l) => <i key={l} style={{ background: net.line[l]?.color }} />)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PlanPanel() {
  const net = network.value;
  if (!net) return null;
  const from = planFrom.value, to = planTo.value;
  const j = journey.value;
  const set = (f: string | null, t: string | null) => go('plan', f ?? '-', t ?? '-');
  const depart = simMinute.value * 60;
  let clock = depart;
  return (
    <Panel side="left" class="plan" onClose={() => go('explore')}>
      <div class="info-type t-station">Journey planner</div>
      <h2>Plan a journey</h2>
      <div class="pickers">
        <StationPicker label="From" value={from} onPick={(id) => set(id, to)} autoFocus={!from || from === '-'} />
        <button class="icon-btn swap" aria-label="Swap" onClick={() => set(to, from)}>⇅</button>
        <StationPicker label="To" value={to} onPick={(id) => set(from, id)} />
      </div>
      <label class="check plan-bus"><input type="checkbox" checked={planIncludeBuses.value} onChange={(e) => (planIncludeBuses.value = e.currentTarget.checked)} /> Include buses</label>
      {from && to && from !== '-' && to !== '-' && !j && <p class="muted">No route found between these stations.</p>}
      {journeyOptions.value.length > 1 && (
        <div class="options-list" role="radiogroup" aria-label="Route options">
          {journeyOptions.value.map((o, i) => (
            <button key={o.key} role="radio" aria-checked={planChoice.value === i} class={`opt-card${planChoice.value === i ? ' on' : ''}`} onClick={() => (planChoice.value = i)}>
              <div class="opt-tags">{o.tags.map((t) => <span key={t} class={`opt-tag t-${t}`}>{TAG_LABEL[t]}</span>)}</div>
              <div class="opt-main"><b>{mins(o.journey.totalSec)}</b><span>≈ {yen(o.journey.fare)}</span><span>{o.journey.transfers} transfer{o.journey.transfers === 1 ? '' : 's'}</span></div>
              <div class="opt-lines">{o.journey.legs.map((l, k) => <span key={k} class="opt-line">{k > 0 && <i>›</i>}<LineBadge line={l.line} /></span>)}</div>
            </button>
          ))}
        </div>
      )}
      {j && (
        <>
          <div class="j-summary">
            <div><b>{mins(j.totalSec)}</b><span>total</span></div>
            <div><b>≈ {yen(j.fare)}</b><span>{network.value?.lines[0]?.op.id.startsWith('mta') ? 'Fare' : 'IC fare'}</span></div>
            <div><b>{j.transfers}</b><span>transfer{j.transfers === 1 ? '' : 's'}</span></div>
            <div><b>{formatClock(depart + j.totalSec)}</b><span>arrive</span></div>
          </div>
          <button class="btn primary ride-journey" onClick={() => startJourney(j)}>🚆 Ride this journey in 3D</button>
          <p class="muted small">Leaving now ({formatClock(depart)}, {period.value === 'peak' ? 'rush hour, trains are crowded' : 'normal service'}). Times include walking and the average wait.</p>
          <ol class="legs">
            {j.legs.map((leg, i) => {
              const start = clock + (leg.through ? 0 : i === 0 ? 120 : 180) + leg.waitSec;
              clock = start + leg.rideSec;
              return (
                <li key={i} style={{ '--c': leg.line.color }}>
                  {i > 0 && (leg.through
                    ? <div class="leg-transfer through">🚆 Stay on board at <b>{net.station[leg.from].name}</b>: {leg.through}</div>
                    : <div class="leg-transfer">🚶 Change at <b>{net.station[leg.from].name}</b>, about 3 min walk</div>)}
                  <div class="leg-head">
                    <LineBadge line={leg.line} />
                    <div><b>{leg.line.name}</b><small>towards {leg.line.heads[leg.dir]}</small></div>
                  </div>
                  <div class="leg-stop"><span>{formatClock(start)}</span><b>{net.station[leg.from].name}</b></div>
                  <details class="leg-mid">
                    <summary>{leg.stops.length - 1} stop{leg.stops.length > 2 ? 's' : ''} · {mins(leg.rideSec)}</summary>
                    <ul>{leg.stops.slice(1, -1).map((s) => <li key={s}>{net.station[s].name}</li>)}</ul>
                  </details>
                  <div class="leg-stop"><span>{formatClock(clock)}</span><b>{net.station[leg.to].name}</b></div>
                </li>
              );
            })}
          </ol>
          <p class="muted small">Fares are approximate distance-based IC fares. Changing between operators means paying each operator separately.</p>
        </>
      )}
      {(!from || from === '-' || !to || to === '-') && (
        <div class="plan-examples">
          <h3>Try a classic</h3>
          {[['haneda-airport-terminal-1-2', 'shinjuku'], ['shibuya', 'asakusa'], ['ueno', 'roppongi'], ['tokyo', 'akihabara']].filter(([a, b]) => net.station[a] && net.station[b]).map(([a, b]) => (
            <button key={a + b} class="example" onClick={() => set(a, b)}>{net.station[a].name} → {net.station[b].name}</button>
          ))}
        </div>
      )}
    </Panel>
  );
}
