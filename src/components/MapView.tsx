import { useSignalEffect } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { createEngine, type Engine } from '../engine/engine';
import { M } from '../engine/util';
import { liveTrainStates } from '../sim/live';
import type { TrainState } from '../sim/network';
import { cityPack, network } from '../state/city';
import { busLineIds, freshBuses, freshTrains, liveLines, viewLines } from '../state/realtime';
import { advanceSim, period, simTime } from '../state/sim';
import { baseRoute, go, hiddenLines, hoveredLine, journey, layers, mapCommand, perfStats, selection } from '../state/ui';
import { rideInfo, rideRequest, rideView, startRide } from '../state/ride';
import { gameRiding, gameRideView } from '../game/state';

/**
 * Owns the Three.js engine and binds it to the signal stores. The engine
 * itself knows nothing about Preact or signals.
 */
export function MapView({ wide }: { wide: boolean }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);

  useEffect(() => {
    const e = createEngine(mapRef.current!, labelsRef.current!, {
      onPick: (p) => (p.kind === 'train' ? startRide({ trainId: p.id, line: p.line, dir: p.dir }) : p.kind === 'point' ? go('poi', p.id) : go(p.kind, p.id)),
      onRide: (info) => (rideInfo.value = info),
      onStats: (s) => (perfStats.value = s),
      onFrame: (dt) => {
        advanceSim(dt);
        const fresh = freshTrains.peek(), buses = freshBuses.peek(), net = network.peek();
        let live = null;
        if ((fresh || buses) && net) {
          const trains: TrainState[] = [];
          if (fresh) liveTrainStates(net, fresh, Date.now(), trains);
          if (buses) liveTrainStates(net, buses, Date.now(), trains);
          live = { lines: liveLines.peek(), trains };
        }
        return { time: simTime(), period: period.peek(), live };
      },
    });
    engine.current = e;
    // Every second: which lines have a stop on screen (the push stream sends only those).
    const viewTimer = window.setInterval(() => {
      const net = network.peek();
      if (!net || !engine.current) return;
      const a = engine.current.viewArea();
      const r2 = a.r * a.r;
      const on = new Set<string>();
      for (const l of net.lines) {
        for (const st of l.net.stops) {
          const s = net.station[st.station];
          if (s && (s.pos[0] * M - a.x) ** 2 + (s.pos[1] * M - a.z) ** 2 < r2) { on.add(l.id); break; }
        }
      }
      // Always include the line being ridden.
      const ride = rideRequest.peek();
      if (ride?.line) on.add(ride.line);
      const prev = viewLines.peek();
      if (!prev || prev.size !== on.size || [...on].some((x) => !prev.has(x))) viewLines.value = on;
    }, 1000);
    return () => { clearInterval(viewTimer); e.dispose(); engine.current = null; };
  }, []);

  const lastCity = useRef<string | null>(null);
  useSignalEffect(() => {
    const pack = cityPack.value, net = network.value;
    if (!pack || !net) return;
    busLineIds.value = net.lines.filter((l) => l.mode === 'bus').map((l) => l.id);
    // Same city re-rendered (e.g. official colours applied): keep the camera.
    engine.current?.setCity(pack, net, { keepCamera: lastCity.current === pack.meta.id });
    lastCity.current = pack.meta.id;
  });
  useSignalEffect(() => {
    network.value; // re-apply after a city switch
    engine.current?.focus(selection.value);
  });
  useSignalEffect(() => { network.value; engine.current?.setHiddenLines(hiddenLines.value); });
  useSignalEffect(() => { network.value; engine.current?.setLayers(layers.value); });
  useSignalEffect(() => {
    network.value;
    engine.current?.setJourney(journey.value);
  });
  useSignalEffect(() => {
    network.value;
    const j = journey.value, sel = selection.value, hov = hoveredLine.value;
    const ids = hov ? [hov] : j ? j.legs.map((l) => l.line.id) : sel?.kind === 'line' ? [sel.id] : null;
    engine.current?.setFocusLines(ids ? new Set(ids) : null);
  });
  useSignalEffect(() => {
    const c = mapCommand.value;
    if (!c || !engine.current) return;
    if (c.type === 'overview') engine.current.overview(false);
    else engine.current.zoomBy(c.type === 'zoomIn' ? 1.6 : 1 / 1.6);
  });
  useSignalEffect(() => { engine.current?.ride(rideRequest.value); });
  // Keyboard: + / − zoom, 0 overview (ignored while typing).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
      if (e.key === '+' || e.key === '=') engine.current?.zoomBy(1.6);
      else if (e.key === '-' || e.key === '_') engine.current?.zoomBy(1 / 1.6);
      else if (e.key === '0') engine.current?.overview(false);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  useSignalEffect(() => { engine.current?.setRideView(rideView.value); });
  // The travel game covers the map: pause it, except while the game rides a real train.
  useSignalEffect(() => {
    const play = baseRoute.value.view === 'play';
    engine.current?.setPaused(play && !gameRiding.value);
    engine.current?.setHeadless(play && gameRiding.value && gameRideView.value === 'inside');
  });
  useSignalEffect(() => {
    const v = baseRoute.value.view;
    const panel = ['station', 'place', 'line', 'plan', 'poi'].includes(v);
    const left = v === 'home' || v === 'plan';
    engine.current?.setViewOffset(!wide ? 0 : v === 'home' ? -230 : v === 'plan' ? -200 : panel && !left ? 210 : 0);
    if (v === 'home') engine.current?.overview(true);
  });

  return (
    <>
      <div id="map" ref={mapRef} aria-label="Interactive 3D map" />
      <div id="labels" ref={labelsRef} />
    </>
  );
}
