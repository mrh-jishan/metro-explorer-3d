import { Logo } from './Logo';
import { Search } from './Search';
import { useSignal } from '@preact/signals';
import { availableCities, cityPack } from '../state/city';
import { GAME_CITIES } from '../game/cities';
import { level, progress, XP_PER_LEVEL } from '../state/progress';
import { baseRoute, href } from '../state/ui';

export function TopBar() {
  const open = useSignal(false);
  const view = baseRoute.value.view;
  const pack = cityPack.value;
  const city = availableCities.find((c) => c.id === (baseRoute.value.city ?? 'tokyo'));
  const nav = view === 'station' || view === 'place' ? 'explore' : view;
  const { lv, rank, into } = level.value;
  const doneHere = pack ? pack.missions.filter((m) => progress.value.done[`${pack.meta.id}/${m.id}`]).length : 0;

  return (
    <header class="topbar">
      <a class="brand" href={href('')} aria-label="Metro Explorer 3D home">
        <Logo />
      </a>
      <div class="city-picker">
        <button class="city-btn" aria-haspopup="listbox" aria-expanded={open.value} onClick={() => (open.value = !open.value)}>
          <span>{city?.emoji}</span><b>{city?.name}</b><span class="muted">{city?.country}</span><span class="caret">▾</span>
        </button>
        {open.value && (
          <div class="city-menu" role="listbox" onClick={() => (open.value = false)}>
            {availableCities.map((c) => (
              c.available
                ? <a key={c.id} role="option" class="city-opt" href={`#/${c.id}`}><span>{c.emoji}</span><b>{c.name}</b><span class="muted">{c.country}</span></a>
                : <div key={c.id} class="city-opt soon"><span>{c.emoji}</span><b>{c.name}</b><span class="muted">{c.country}</span><em>Soon</em></div>
            ))}
          </div>
        )}
      </div>
      <nav class="nav">
        <a class="nav-play" href={`#/${GAME_CITIES.has(baseRoute.value.city ?? 'tokyo') ? baseRoute.value.city ?? 'tokyo' : 'tokyo'}/play`} title="Play the travel game">▶ Play</a>
        {([['explore', 'Explore'], ['line', 'Lines'], ['plan', 'Plan'], ['missions', 'Missions'], ['costs', 'Costs']] as const).map(([v, label]) => (
          <a key={v} href={href(v)} class={nav === v ? 'active' : ''}>{label}</a>
        ))}
      </nav>
      <Search />
      <div class="xp-chip" title="Your progress">
        <span class="lv">Lv {lv}</span>
        <span class="xp-meta"><b>{rank}</b><span class="xp-bar"><i style={{ width: `${(into / XP_PER_LEVEL) * 100}%` }} /></span></span>
        {pack && <span class="xp-count">{doneHere}/{pack.missions.length}</span>}
      </div>
    </header>
  );
}
