import { useSignalEffect } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { availableCities, cityError, cityLoading, cityPack, selectCity } from './state/city';
import { baseRoute, go, route, sendMap } from './state/ui';
import { MapView } from './components/MapView';
import { TopBar } from './components/TopBar';
import { Home } from './components/Home';
import { TimeBar } from './components/TimeBar';
import { LinesLegend } from './components/LinesLegend';
import { LinePanel, PlacePanel, StationPanel } from './components/Panels';
import { PlanPanel } from './components/PlanPanel';
import { PoiPanel } from './components/PoiPanel';
import { Costs } from './components/Costs';
import { About } from './components/About';
import { MissionCard } from './components/common';
import { MissionOverlay } from './missions/MissionOverlay';
import { RideHud } from './components/RideHud';
import { FpsMeter } from './components/FpsMeter';
import { riding } from './state/ride';
import { lazy, Suspense } from 'preact/compat';
import { gameRiding, gameRideView } from './game/state';

// The game (and its physics engine) loads only when you open it.
const GameView = lazy(() => import('./game/ui/GameView').then((m) => ({ default: m.GameView })));

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 901px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 901px)');
    const f = () => setWide(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return wide;
}

export function App() {
  const wide = useWide();
  const [run, setRun] = useState(0);

  // URL → city. "#/" goes to the default city.
  useSignalEffect(() => {
    const c = route.value.city;
    if (!c) { location.replace('#/tokyo'); return; }
    if (availableCities.some((x) => x.id === c && x.available)) selectCity(c);
    else location.replace('#/tokyo');
  });
  useSignalEffect(() => { document.body.dataset.view = baseRoute.value.view; });
  useSignalEffect(() => { document.body.dataset.riding = riding.value ? '1' : ''; });

  const pack = cityPack.value;
  const base = baseRoute.value;
  const r = route.value;
  const mission = r.view === 'mission' && pack ? pack.missions.find((m) => m.id === r.args[0]) : undefined;
  const closeMission = () => go(base.view === 'home' ? '' : base.view, ...base.args);

  return (
    <>
      <MapView wide={wide} />
      {base.view === 'play' && pack && <Suspense fallback={<div class="loading"><span class="spinner" />Loading the game…</div>}><GameView /></Suspense>}
      {base.view !== 'play' && <TopBar />}
      <FpsMeter />
      {cityLoading.value && <div class="loading"><span class="spinner" />Loading {availableCities.find((c) => c.id === r.city)?.name ?? 'city'}…</div>}
      {cityError.value && <div class="loading error">{cityError.value}</div>}

      {pack && base.view === 'play' && gameRiding.value && gameRideView.value === 'outside' && <RideHud />}
      {pack && base.view !== 'play' && (
        <>
          {base.view === 'home' && <Home />}
          {!['home', 'missions', 'costs', 'about'].includes(base.view) && <LinesLegend />}
          {base.view === 'station' && <StationPanel id={base.args[0]} />}
          {base.view === 'place' && <PlacePanel id={base.args[0]} />}
          {base.view === 'line' && <LinePanel id={base.args[0]} />}
          {base.view === 'plan' && <PlanPanel />}
          {base.view === 'poi' && <PoiPanel />}
          {base.view === 'missions' && (
            <section class="sheet"><div class="sheet-inner">
              <button class="icon-btn sheet-close" aria-label="Close" onClick={() => go('explore')}>✕</button>
              <div class="sheet-eyebrow">Interactive course · ≈ {pack.missions.reduce((a, m) => a + m.minutes, 0)} min</div>
              <h1>Beginner missions in {pack.meta.name}</h1>
              <p class="lede">Short, hands-on lessons that simulate real situations for first-time visitors. Earn stars and XP, and replay any time.</p>
              <div class="mgrid">{pack.missions.map((m) => <MissionCard key={m.id} mission={m} />)}</div>
            </div></section>
          )}
          {base.view === 'costs' && (
            <section class="sheet"><div class="sheet-inner">
              <button class="icon-btn sheet-close" aria-label="Close" onClick={() => go('explore')}>✕</button>
              <Costs guide={pack.costs} />
            </div></section>
          )}
          {base.view === 'about' && (
            <section class="sheet"><div class="sheet-inner">
              <button class="icon-btn sheet-close" aria-label="Close" onClick={() => go('explore')}>✕</button>
              <About />
            </div></section>
          )}
          {!['missions', 'costs', 'about'].includes(base.view) && <TimeBar />}
          <div class="zoom-ctrl">
            <button aria-label="Zoom in" title="Zoom in (or pinch / scroll)" onClick={() => sendMap('zoomIn')}>+</button>
            <button aria-label="Zoom out" title="Zoom out" onClick={() => sendMap('zoomOut')}>−</button>
            <button aria-label="Overview" title="Show all of the city" onClick={() => { if (base.view !== 'explore' && base.view !== 'home') go('explore'); sendMap('overview'); }}>⌂</button>
          </div>
          <RideHud />
          {mission && (
            <MissionOverlay
              key={`${mission.id}-${run}`}
              mission={mission}
              all={pack.missions}
              cityId={pack.meta.id}
              onClose={closeMission}
              onNext={(id) => { setRun((x) => x + 1); go('mission', id); }}
            />
          )}
        </>
      )}
    </>
  );
}
