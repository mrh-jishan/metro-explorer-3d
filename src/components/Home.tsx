import { GAME_INFO } from '../game/cities';
import { progress } from '../state/progress';
import { cityPack, network } from '../state/city';
import { href } from '../state/ui';
import { availableCities } from '../state/city';
import { MissionCard } from './common';

export function Home() {
  const pack = cityPack.value, net = network.value;
  if (!pack || !net) return null;
  const featured = pack.missions.slice(0, 4);
  const km = Math.round(net.lines.reduce((a, l) => a + l.net.length, 0) / 1000);
  return (
    <section class="home-panel" aria-labelledby="home-title">
      <div class="home-inner">
        <GameHero city={pack.meta.id} cityName={pack.meta.name} />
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
          <a class="btn primary" href={href('explore')}>Explore in 3D</a>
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

/**
 * The travel game, front and centre: what you practise, your progress and one
 * button straight into the next unfinished mission. Cities without missions
 * point to Tokyo's.
 */
function GameHero({ city, cityName }: { city: string; cityName: string }) {
  const here = GAME_INFO[city];
  const gameCity = here ? city : 'tokyo';
  const info = here ?? GAME_INFO.tokyo;
  const done = progress.value.done;
  const finished = info.missions.filter(([id]) => done[`${gameCity}/${id}`]).length;
  const next = info.missions.find(([id]) => !done[`${gameCity}/${id}`]) ?? info.missions[0];
  const total = Object.values(GAME_INFO).reduce((a, c) => a + c.missions.length, 0);
  return (
    <section class="game-hero" aria-label="Travel game">
      <div class="gh-art" aria-hidden="true">
        <span class="gh-scene">{next[2]}</span>
        <span class="gh-float a">🛂</span><span class="gh-float b">🏧</span><span class="gh-float c">🎫</span><span class="gh-float d">🚆</span>
      </div>
      <div class="gh-body">
        <div class="gh-eyebrow"><span class="gh-new">New</span> Travel game · 3D · {total} missions</div>
        <h2>{here ? <>Practise your first day in {cityName}</> : <>Practise arriving in Japan</>}</h2>
        <p>{info.pitch}</p>
        <div class="gh-skills">{info.skills.map((s) => <span key={s}>{s}</span>)}</div>
        <div class="gh-cta">
          <a class="gh-play" href={`#/${gameCity}/play/${next[0]}`}>
            <span class="gh-tri">▶</span>
            <span><b>{finished ? 'Continue' : 'Play'}: {next[1]}</b><small>{here ? `${finished}/${info.missions.length} missions done · about 15 min` : `Tokyo · ${cityName} missions coming soon`}</small></span>
          </a>
          <a class="gh-all" href={`#/${gameCity}/play`}>All missions →</a>
        </div>
      </div>
    </section>
  );
}
