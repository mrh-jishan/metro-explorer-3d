import { formatClock, inService, PERIOD_LABEL } from '../sim/network';
import { freshTrains, liveMode, noLiveFeed, rtAvailable, rtStatus } from '../state/realtime';
import { goLive, goSimulated, period, setSimTime, simMinute, simPaused, simSpeed, SPEEDS } from '../state/sim';
import { href, layers, type Layers } from '../state/ui';

const LAYER_LABEL: Record<keyof Layers, string> = { trains: 'Trains', buses: 'Buses', traffic: 'Traffic', buildings: 'Buildings', labels: 'Labels' };
import { cityPack } from '../state/city';
/** Data timestamp in the city's own time zone (feeds use different offsets, e.g. UTC for MTA). */
const hhmm = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleTimeString('en-GB', { timeZone: cityPack.value?.meta.timezone ?? 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hour12: false }); };

export function TimeBar() {
  const m = simMinute.value;
  const p = period.value;
  const running = inService(m * 60);
  const live = liveMode.value;
  const fresh = freshTrains.value;
  return (
    <div class="timebar">
      <button class={`live-btn${live ? ' on' : ''}`} aria-pressed={live} onClick={() => (live ? goSimulated() : goLive())} title={live ? 'Following real time. Click to simulate any time of day.' : 'Return to real time'}>
        <i />{live ? 'Live' : 'Go live'}
      </button>
      {!live && <button class="icon-btn tb-play" aria-label={simPaused.value ? 'Play' : 'Pause'} onClick={() => (simPaused.value = !simPaused.value)}>{simPaused.value ? '▶' : '❚❚'}</button>}
      <div class="tb-clock">
        <b>{formatClock(m * 60)}</b>
        <span class={`period p-${p}`}>{running ? PERIOD_LABEL[p] : 'No trains (night)'}</span>
      </div>
      {live ? (
        <div class="tb-live">
          {fresh
            ? <><b>Real trains</b> on {fresh.liveLines.length} lines<small>Data as of {hhmm(fresh.date)} · others simulated</small></>
            : rtAvailable.value ? <><b>Waiting for live data</b><small>Trains simulated meanwhile</small></> : <><b>Simulated trains</b><small>{noLiveFeed.value ? 'No live feed for this city' : 'Realtime server offline'}</small></>}
        </div>
      ) : (
        <>
          <input class="tb-slider" type="range" min={0} max={1439} value={m} aria-label="Time of day" onInput={(e) => setSimTime(+e.currentTarget.value * 60)} />
          <div class="tb-speeds" role="group" aria-label="Simulation speed">
            {SPEEDS.map((s) => (
              <button key={s} class={simSpeed.value === s ? 'on' : ''} onClick={() => { goSimulated(); simSpeed.value = s; }}>{s === 1 ? '1×' : `${s}×`}</button>
            ))}
          </div>
        </>
      )}
      <div class="tb-layers" role="group" aria-label="Map layers">
        {(Object.keys(LAYER_LABEL) as (keyof Layers)[]).map((k) => (
          <button key={k} class={layers.value[k] ? 'on' : ''} aria-pressed={layers.value[k]} onClick={() => (layers.value = { ...layers.value, [k]: !layers.value[k] })}>{LAYER_LABEL[k]}</button>
        ))}
      </div>
      <a class="tb-data" href={href('about')}>Data: {rtStatus.value?.source === 'mta' ? 'MTA' : rtStatus.value?.source === 'tfl' ? 'TfL' : 'ODPT'} · OSM</a>
    </div>
  );
}
