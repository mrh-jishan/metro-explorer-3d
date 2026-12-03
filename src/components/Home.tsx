import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { GAME_CITIES, GAME_INFO } from '../game/cities';
import { cityPack, network } from '../state/city';
import { href } from '../state/ui';
import { availableCities } from '../state/city';
import { MissionCard } from './common';

export function Home() {
  const pack = cityPack.value, net = network.value;
  if (!pack || !net) return null;
  const featured = pack.missions.slice(0, 4);
  const hasGame = GAME_CITIES.has(pack.meta.id);
  const km = Math.round(net.lines.reduce((a, l) => a + l.net.length, 0) / 1000);
  return (
    <section class="home-panel" aria-labelledby="home-title">
      <div class="home-inner">
        <div class="eyebrow"><span class="dot-red" />{pack.meta.name} · {pack.meta.nameLocal}</div>
        <h1 id="home-title">Your first adventure<br />in {pack.meta.name}</h1>
        <p class="lede">Explore the real {pack.meta.name} rail network in 3D, plan journeys with live data, {pack.missions.length ? <>and practise everyday situations <b>before</b> you arrive.</> : 'and ride any train through the city.'}</p>
        <div class="stats">
          <div><b>{net.lines.length}</b><span>lines</span></div>
          <div><b>{net.stations.length}</b><span>stations</span></div>
          <div><b>{km}</b><span>km of track</span></div>
          <div><b>{pack.destinations.length}</b><span>destinations</span></div>
        </div>
        <div class="cta-row">
          {hasGame && <a class="btn primary play-cta" href={href('play')}><span>▶ Play <span class="cta-long">the travel </span>game</span></a>}
          <a class={`btn ${hasGame ? 'ghost' : 'primary'}`} href={href('explore')}>Explore in 3D</a>
          <a class="btn ghost" href={href('plan')}>Plan a journey</a>
        </div>

        <h2 class="h-small">Choose your destination</h2>
        <div class="dest-row">
          {availableCities.slice(0, 6).map((c) => c.available
            ? <a key={c.id} class={`dest${c.id === pack.meta.id ? ' current' : ''}`} href={`#/${c.id}`}><span class="dest-art">{c.emoji}</span><b>{c.name}</b><span>{c.tagline}</span></a>
            : <div key={c.id} class="dest soon"><span class="dest-art">{c.emoji}</span><b>{c.name}</b><span>{c.tagline}</span><em>Soon</em></div>)}
        </div>

        <h2 class="h-small">Beginner missions <a href={href('missions')} class="see-all">All {pack.missions.length} →</a></h2>
        <div class="mlist">{featured.map((m) => <MissionCard key={m.id} mission={m} compact />)}</div>
        <p class="attrib">Rail and map data © OpenStreetMap contributors (ODbL), imported {pack.network.generated}.</p>
      </div>
      <GameIntro city={pack.meta.id} cityName={pack.meta.name} />
    </section>
  );
}

const INTRO_KEY = 'mx-game-intro-seen';

/**
 * First visit only: a small modal that tells people the travel game exists.
 * Dismissed (or played) once, it never shows again; the Play button and the
 * top bar tab stay as the everyday way in. Cities without missions offer Tokyo's.
 */
function GameIntro({ city, cityName }: { city: string; cityName: string }) {
  const [open, setOpen] = useState(false);
  const playRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(INTRO_KEY) === '1'; } catch { /* private mode: don't nag */ }
    if (seen) return;
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, []);
  const close = () => { setOpen(false); try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* ignore */ } };
  useEffect(() => {
    if (!open) return;
    playRef.current?.focus();
    const kd = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [open]);
  if (!open) return null;
  const here = GAME_INFO[city];
  const gameCity = here ? city : 'tokyo';
  const info = here ?? GAME_INFO.tokyo;
  const [id, title] = info.missions[0];
  // Rendered on <body>: the home panel's blur would otherwise trap a fixed overlay inside it.
  return createPortal(
    <div class="gi-backdrop" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div class="gi-modal" role="dialog" aria-modal="true" aria-labelledby="gi-title" style={{ '--gi-from': info.theme.from, '--gi-to': info.theme.to } as Record<string, string>}>
        <button class="gi-x" aria-label="Close" onClick={close}>✕</button>
        <div class="gi-art" aria-hidden="true">
          <span class="gi-plane">✈️</span>
          <span class="gi-scene">{info.theme.scene}</span>
          <div class="gi-steps">{['🛂', '🏧', '🎫', '🚆'].map((e) => <span key={e}>{e}</span>)}</div>
        </div>
        <div class="gi-body">
          <div class="gi-eyebrow">New · Travel game</div>
          <h2 id="gi-title">{here ? `Practise your first day in ${cityName}` : 'Practise arriving in Japan'}</h2>
          <p>{info.pitch}</p>
          <div class="gi-skills">{info.skills.slice(0, 5).map((s) => <span key={s}>{s}</span>)}</div>
          <a ref={playRef} class="gi-play" href={`#/${gameCity}/play/${id}`} onClick={close}>▶ Play: {title}</a>
          <button class="gi-later" onClick={close}>Maybe later</button>
          <small class="gi-hint">{here ? 'You can always start it from ▶ Play in the top bar.' : `${cityName} missions are coming soon. Start in Tokyo meanwhile.`}</small>
        </div>
      </div>
    </div>,
    document.body,
  );
}
