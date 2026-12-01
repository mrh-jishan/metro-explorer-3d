import { perfExpanded, perfStats } from '../state/ui';

/** Small FPS readout; click for frame time, draw calls and resolution. */
export function FpsMeter() {
  const s = perfStats.value;
  if (!s) return null;
  const fps = Math.round(s.fps);
  const tone = fps >= 50 ? 'good' : fps >= 30 ? 'ok' : 'bad';
  return (
    <button class={`fps fps-${tone}`} onClick={() => (perfExpanded.value = !perfExpanded.value)} title="Rendering performance (click for details)">
      <b>{fps}</b> fps
      {perfExpanded.value && (
        <span class="fps-more">
          {s.frameMs.toFixed(1)} ms CPU · {s.calls} draws · {(s.triangles / 1e6).toFixed(2)}M tris · {s.pixelRatio.toFixed(2)}× res
        </span>
      )}
    </button>
  );
}
