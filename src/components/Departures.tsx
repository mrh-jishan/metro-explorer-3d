import { useEffect, useState } from 'preact/hooks';
import { departures, formatClock } from '../sim/network';
import { cityId, network } from '../state/city';
import { alertsByLine, busFeedActive, fetchDepartures, freshBuses, liveMode, rtAvailable, timetableLines, type DeparturesPayload } from '../state/realtime';
import { period, simMinute } from '../state/sim';
import { LineBadge, mins } from './common';
import { startRide } from '../state/ride';

interface Row { lineId: string; dir: 0 | 1; head: string; inMin: number; time?: string; type?: string; last?: boolean; code?: string; source: 'timetable' | 'sim' | 'live'; trainId?: string }

const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');

/**
 * Departure board. Lines with an official timetable (ODPT) show scheduled
 * times; all other lines show simulated estimates, clearly labelled.
 */
export function Departures({ stationId }: { stationId: string }) {
  const net = network.value!;
  const s = net.station[stationId];
  const minute = simMinute.value;
  const live = liveMode.value && rtAvailable.value;
  const ttLines = timetableLines.value;
  const isBusStop0 = s.lines.every((l) => net.line[l]?.mode === 'bus');
  const wantsTimetable = live && (isBusStop0 || s.lines.some((l) => ttLines.has(l)));
  const [tt, setTt] = useState<DeparturesPayload | null>(null);

  useEffect(() => {
    setTt(null);
    if (!wantsTimetable || !cityId.value) return;
    let stop = false;
    const load = () => fetchDepartures(cityId.value!, stationId).then((d) => !stop && setTt(d)).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => { stop = true; clearInterval(t); };
  }, [stationId, wantsTimetable]);

  const rows: Row[] = [];
  const covered = new Set<string>();
  if (tt) {
    for (const g of tt.groups) {
      const l = net.line[g.line];
      if (!l) continue;
      covered.add(g.line);
      for (const r of g.next.slice(0, 3)) rows.push({ lineId: g.line, dir: g.dir, head: r.dest || l.heads[g.dir], inMin: r.inMin, time: r.time, type: r.type, last: r.last, code: s.codes[g.line], source: 'timetable' });
    }
  }
  // Bus stops in live mode: the real buses approaching this stop.
  const buses = freshBuses.value;
  const isBusStop = s.lines.every((l) => net.line[l]?.mode === 'bus');
  // Between live snapshots, don't invent buses: say the data is updating.
  const busGap = isBusStop && !buses && busFeedActive.value;
  if (busGap) for (const lid of s.lines) covered.add(lid);
  if (isBusStop && buses) {
    for (const lid of s.lines) covered.add(lid);
    for (const b of buses.trains) {
      const l = net.line[b.line];
      if (!l || !s.lines.includes(b.line)) continue;
      const stops = l.net.stops;
      const here = stops.findIndex((x) => x.station === stationId);
      const at = stops.findIndex((x) => x.station === b.from);
      if (here < 0 || at < 0 || at > here) continue;
      const metres = stops[here].d - stops[at].d;
      const etaMin = Math.round((metres / 4.2 + (here - at) * 20) / 60);
      if (etaMin > 45) continue;
      rows.push({ lineId: l.id, dir: 0, head: l.heads[0], inMin: etaMin, source: 'live', trainId: b.id, type: here === at ? 'At stop' : undefined });
    }
  }
  for (const d of departures(net, stationId, minute * 60, period.value, 2)) {
    if (covered.has(d.line.id)) continue;
    rows.push({ lineId: d.line.id, dir: d.dir, head: d.head, inMin: Math.round(d.inSec / 60), code: d.code, source: 'sim' });
  }
  rows.sort((a, b) => a.inMin - b.inMin);
  const anyTt = rows.some((r) => r.source === 'timetable');
  const anySim = rows.some((r) => r.source === 'sim');
  const troubled = s.lines.map((l) => alertsByLine.value.get(l)).filter((a) => a && a.state !== 'normal');

  return (
    <>
      {troubled.map((a) => (
        <div key={a!.line} class={`alert-banner s-${a!.state}`}>
          <LineBadge line={net.line[a!.line]} />
          <div><b>{a!.state === 'suspended' ? 'Service suspended' : a!.state === 'delay' ? 'Delays' : 'Service notice'}</b><span>{a!.textEn ?? a!.textJa}</span>{!a!.textEn && <small>Operator's original Japanese text</small>}<small>As of {a!.date.slice(11, 16)}</small></div>
        </div>
      ))}
      <h3>
        Next departures
        <span class="muted live">{live ? `${formatClock(minute * 60)} now` : `simulated ${formatClock(minute * 60)}`}</span>
      </h3>
      {rows.length ? (
        <div class="deps">
          {rows.slice(0, 12).map((r, i) => (
            <div key={i} class={`dep ${r.source}`}>
              <LineBadge line={net.line[r.lineId]} code={r.code} />
              <span class="dep-head">for <b>{r.head}</b>{r.type && r.type !== 'Local' && <em class="dep-type">{r.type}</em>}{r.last && <em class="dep-last">Last train</em>}</span>
              <button class="dep-ride" title="Ride this one" onClick={() => startRide({ line: r.lineId, dir: r.dir, boardAt: stationId, trainId: r.trainId })}>Ride ▸</button>
              <span class="dep-in">{r.time ? <><b>{r.time}</b><small>{r.inMin < 1 ? 'now' : `${r.inMin} min`}</small></> : <><b>{r.inMin < 1 ? 'now' : `~${mins(r.inMin * 60)}`}</b><small>{r.source === 'live' ? 'live bus' : 'est.'}</small></>}</span>
            </div>
          ))}
        </div>
      ) : <p class="muted">{busGap ? 'Updating live bus positions… (the feed refreshes about every 30 seconds)' : isBusStop && buses ? 'No live buses heading here right now.' : 'No trains right now. Service resumes around 5:00.'}</p>}
      <p class="dep-legend">
        {anyTt && <span><i class="k-tt" />Official timetable (ODPT, obtained {fmtDate(tt!.staticFetchedAt)})</span>}
        {rows.some((r) => r.source === 'live') && <span><i class="k-live" />Live bus position (arrival estimated)</span>}
        {anySim && <span><i class="k-sim" />Simulated estimate</span>}
      </p>
    </>
  );
}
