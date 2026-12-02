import { GAME_CITIES } from '../game/cities';
import { cityPack, network } from '../state/city';
import { href } from '../state/ui';
import { availableCities } from '../state/city';
import { MissionCard } from './common';

export function Home() {
  const pack = cityPack.value, net = network.value;
  const hasMissions = !!pack && GAME_CITIES.has(pack.meta.id);
  if (!pack || !net) return null;
  const featured = pack.missions.slice(0, 4);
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
          {hasMissions && <a class="btn primary play-cta" href={href('play')}>▶ Play the travel game</a>}
          <a class={`btn ${hasMissions ? 'ghost' : 'primary'}`} href={href('explore')}>Explore in 3D</a>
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
    </section>
  );
}
