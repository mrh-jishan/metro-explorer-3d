import { Logo } from './Logo';
import { Search } from './Search';
import { useSignal } from '@preact/signals';
import { availableCities, cityPack } from '../state/city';
import { GAME_CITIES } from '../game/cities';
import { level, progress, RANK_ICONS, RANKS, XP_PER_LEVEL } from '../state/progress';
import { GAME_INFO } from '../game/cities';
import { useEffect, useRef } from 'preact/hooks';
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
      <ProgressChip lv={lv} rank={rank} into={into} doneHere={doneHere} total={pack?.missions.length ?? 0} city={pack?.meta.id ?? 'tokyo'} />
    </header>
  );
}

/** Level ring + rank in the top bar; click for the rank ladder and progress per city. */
function ProgressChip({ lv, rank, into, doneHere, total, city }: { lv: number; rank: string; into: number; doneHere: number; total: number; city: string }) {
  const open = useSignal(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open.value) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) open.value = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') open.value = false; };
    document.addEventListener('pointerdown', away); window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [open.value]);
  const frac = into / XP_PER_LEVEL, R = 15, C = 2 * Math.PI * R;
  const rankIdx = Math.min(RANKS.length - 1, lv - 1);
  const next = RANKS[rankIdx + 1];
  const done = progress.value.done;
  const byCity = availableCities.filter((c) => c.available).map((c) => {
    const keys = Object.keys(done).filter((k) => k.startsWith(`${c.id}/`));
    const game = GAME_INFO[c.id]?.missions ?? [];
    const gameDone = game.filter(([id]) => done[`${c.id}/${id}`]).length;
    return { c, lessons: keys.length - gameDone, gameDone, gameTotal: game.length };
  });
  const info = GAME_INFO[city] ?? GAME_INFO.tokyo, gameCity = GAME_INFO[city] ? city : 'tokyo';
  const nextGame = info.missions.find(([id]) => !done[`${gameCity}/${id}`]);
  return (
    <div class="xp-wrap" ref={box}>
      <button class={`xp-chip${open.value ? ' open' : ''}`} aria-expanded={open.value} aria-haspopup="dialog" onClick={() => (open.value = !open.value)} title="Your progress">
        <span class="xp-ring" aria-hidden="true">
          <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r={R} class="bg" /><circle cx="18" cy="18" r={R} class="fg" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac) }} /></svg>
          <b>{lv}</b>
        </span>
        <span class="xp-meta"><b>{RANK_ICONS[rankIdx]} {rank}</b><small>{next ? `${XP_PER_LEVEL - into} XP to ${next}` : `${into} XP this level`}</small></span>
        {total > 0 && <span class="xp-count" title="Lessons done in this city">{doneHere}/{total}</span>}
      </button>
      {open.value && (
        <div class="xp-pop" role="dialog" aria-label="Your journey">
          <div class="xp-pop-head">
            <span class="xp-big">{RANK_ICONS[rankIdx]}</span>
            <div><small>Level {lv}</small><b>{rank}</b><span class="xp-bar"><i style={{ width: `${frac * 100}%` }} /></span><small>{progress.value.xp} XP total{next ? ` · ${XP_PER_LEVEL - into} to go` : ''}</small></div>
          </div>
          <ol class="xp-ladder">{RANKS.map((r, i) => <li key={r} class={i < rankIdx ? 'past' : i === rankIdx ? 'now' : ''}><span>{RANK_ICONS[i]}</span>{r}</li>)}</ol>
          <h4>By city</h4>
          <ul class="xp-cities">{byCity.map(({ c, lessons, gameDone, gameTotal }) => (
            <li key={c.id}><span class="em">{c.emoji}</span><b>{c.name}</b>
              <span class="xp-tags"><em>📘 {lessons} lesson{lessons === 1 ? '' : 's'}</em>{gameTotal ? <em>🎮 {gameDone}/{gameTotal}</em> : <em class="soon">🎮 soon</em>}</span></li>
          ))}</ul>
          {nextGame && <a class="xp-continue" href={`#/${gameCity}/play/${nextGame[0]}`} onClick={() => (open.value = false)}>▶ Continue: {nextGame[1]}</a>}
        </div>
      )}
    </div>
  );
}
