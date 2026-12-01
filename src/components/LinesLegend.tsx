import { useSignal } from '@preact/signals';
import { network } from '../state/city';
import { period } from '../state/sim';
import { alertsByLine, liveLines } from '../state/realtime';
import { hiddenLines, hoveredLine, href, layers, toggleLine } from '../state/ui';

export function LinesLegend() {
  const net = network.value;
  const open = useSignal(true);
  if (!net) return null;
  const byOp = new Map<string, typeof net.lines>();
  const busLines = net.lines.filter((l) => l.mode === 'bus');
  for (const l of net.lines) if (l.mode !== 'bus') (byOp.get(l.op.name) ?? byOp.set(l.op.name, []).get(l.op.name)!).push(l);
  const allOn = hiddenLines.value.size === 0;
  const railCount = net.lines.length - busLines.length;
  return (
    <div class={`legend${open.value ? '' : ' closed'}`}>
      <button class="legend-head" onClick={() => (open.value = !open.value)} aria-expanded={open.value}>
        <b>Lines</b><span class="muted">{railCount - hiddenLines.value.size}/{railCount}</span><span class="caret">{open.value ? '▾' : '▸'}</span>
      </button>
      {open.value && (
        <div class="legend-body">
          <button class="legend-all" onClick={() => (hiddenLines.value = allOn ? new Set(net.lines.filter((l) => l.mode !== 'bus').map((l) => l.id)) : new Set())}>{allOn ? 'Hide all' : 'Show all'}</button>
          {busLines.length > 0 && (
            <div class="legend-group">
              <div class="legend-op">Buses</div>
              <div class={`legend-row${layers.value.buses ? '' : ' off'}`}>
                <button class="legend-toggle" aria-pressed={layers.value.buses} aria-label="Toggle buses" onClick={() => (layers.value = { ...layers.value, buses: !layers.value.buses })} style={{ '--c': '#3BA55C' }} />
                <span>{busLines[0].op.name} · {busLines.length} routes</span>
                {liveLines.value.has(busLines[0].id) ? <span class="live-tag">LIVE</span> : <span class="legend-hw">est.</span>}
              </div>
            </div>
          )}
          {[...byOp].map(([op, lines]) => (
            <div key={op} class="legend-group">
              <div class="legend-op">{op}</div>
              {lines.map((l) => {
                const off = hiddenLines.value.has(l.id);
                return (
                  <div key={l.id} class={`legend-row${off ? ' off' : ''}`} onMouseEnter={() => (hoveredLine.value = l.id)} onMouseLeave={() => (hoveredLine.value = null)}>
                    <button class="legend-toggle" aria-pressed={!off} aria-label={`${off ? 'Show' : 'Hide'} ${l.name}`} onClick={() => toggleLine(l.id)} style={{ '--c': l.color }} />
                    <a href={href('line', l.id)}>{l.name}</a>
                    {(() => { const a = alertsByLine.value.get(l.id); return a && a.state !== 'normal' ? <span class={`alert-dot s-${a.state}`} title={a.textEn ?? a.textJa}>!</span> : null; })()}
                    {liveLines.value.has(l.id) ? <span class="live-tag" title="Real train positions">LIVE</span> : <span class="legend-hw" title="Simulated: minutes between trains now">{l.headway[period.value]}′</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
