import { useSignalEffect } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GameEngine } from '../engine/GameEngine';
import { GameAudio } from '../engine/audio';
import type { GameMission, InteractableDef, LocationDef, ZoneDef } from '../types';
import { GAME_MISSIONS, findMission, missionsFor } from '../missions';
import { check, flags, fx, gameRiding, money, muted, newGame, panel, phoneOpen, prompt, quiz, resumeGame, run, save, savedRun, say, setFlag, toast, update } from '../state';
import { QuizPanel, ScriptPanel, ShelfPanel } from './Panels';
import { availableCities, network } from '../../state/city';
import { planOptions } from '../../sim/planner';
import { rideRequest, startJourney, stopRide } from '../../state/ride';
import { goSimulated, period, simSpeed } from '../../state/sim';
import { baseRoute, go } from '../../state/ui';
import { completeMission, progress } from '../../state/progress';

/** The travel game: mission menu, or the 3D mission with its HUD and screens. */
export function GameView() {
  const r = baseRoute.value;
  const mission = findMission(r.args[0]);
  if (!mission || mission.city !== r.city) return <MissionMenu city={r.city ?? 'tokyo'} />;
  return <Mission key={mission.id} mission={mission} />;
}

const stars = (manners: number) => (manners >= 8 ? 3 : manners >= 5 ? 2 : 1);

function Mission({ mission: M }: { mission: GameMission }) {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<GameEngine | null>(null);
  const audio = useRef<GameAudio | null>(null);
  const [started, setStarted] = useState(false);
  const [loc, setLoc] = useState<LocationDef | null>(null);
  const [done, setDone] = useState(false);
  const objective = M.objectives.find((o) => !flags.value.has(o.flag)) ?? null;
  // The engine is created once; its hooks call the latest handlers through this ref.
  const handlers = useRef({ use: (_: InteractableDef) => {}, zone: (_z: ZoneDef, _s: number) => {} });

  // ---------------------------------------------------------------- engine and sound
  useEffect(() => {
    const a = new GameAudio();
    audio.current = a;
    a.setMuted(muted.peek());
    const e = new GameEngine(host.current!, {
      onPrompt: (it) => (prompt.value = it ? { id: it.id, label: it.label } : null),
      onUse: (it) => handlers.current.use(it),
      onZone: (z, side) => handlers.current.zone(z, side),
      onLoaded: (l) => { setLoc(l); a.ambient(l.ambient); a.announce(l.announce); },
      isAvailable: (it) => !it.requires || !!it.blockedSay || check(it.requires),
      onStep: (outdoor) => a.step(outdoor),
    });
    eng.current = e;
    fx.emote = (x) => e.emote(x);
    fx.sfx = (x) => a.sfx(x);
    fx.speak = (t, l) => a.speak(t, l || M.lang);
    // ?debug in the URL exposes the engine for automated tests.
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __game: e, __mission: M, __save: () => save.value });
    return () => {
      e.dispose(); a.dispose(); eng.current = null; audio.current = null;
      fx.emote = () => {}; fx.sfx = () => {}; fx.speak = () => {};
      panel.value = null; quiz.value = null; prompt.value = null; phoneOpen.value = false;
    };
  }, []);
  useSignalEffect(() => { audio.current?.setMuted(muted.value); });

  const enter = (location: string, spawn: string) => {
    const def = M.locations[location];
    if (!def || !eng.current) return;
    update((s) => ({ ...s, location, spawn }));
    fx.sfx('door');
    void eng.current.load(def, spawn);
  };

  const start = (fresh: boolean) => {
    audio.current?.unlock();
    if (fresh) newGame(M); else resumeGame(M);
    const s = save.value!;
    setStarted(true);
    setDone(false);
    enter(s.location, s.spawn);
  };

  // Marker: the current objective's target, or the door that leads towards it.
  useSignalEffect(() => {
    flags.value;
    const e = eng.current;
    if (!e || !loc) return;
    const o = M.objectives.find((x) => !flags.value.has(x.flag));
    if (!o) { e.setMarker(null); return; }
    if (o.location === loc.id) e.setMarker(o.target ?? null);
    else {
      const door = loc.interactables.find((i) => i.kind === 'door' && i.to?.location === o.location) ?? loc.interactables.find((i) => i.kind === 'door');
      e.setMarker(door?.id ?? null);
    }
  });

  // Etiquette questions fire once, when their trigger flag is first set.
  useSignalEffect(() => {
    const f = flags.value;
    const open = quiz.value;
    if (open || !started) return;
    const q = M.etiquette.find((c) => f.has(c.when) && !f.has(`q:${c.id}`));
    if (q) quiz.value = q.id;
  });

  // Mission complete (read the signals first so the effect stays subscribed).
  useSignalEffect(() => {
    const all = M.objectives.every((o) => flags.value.has(o.flag));
    const asking = !!quiz.value;
    if (!started || !all || asking || done) return;
    setDone(true);
    completeMission(`${M.city}/${M.id}`, M.xp, stars(save.value!.manners));
    fx.sfx('chime');
  });

  // Pause the 3D world while riding; no walking while a screen is open.
  useSignalEffect(() => {
    eng.current?.setPaused(gameRiding.value);
    eng.current?.setInputEnabled(!panel.value && !quiz.value && !phoneOpen.value);
  });

  // The ride ends (arrived, or the player left it): continue at the destination.
  useSignalEffect(() => {
    if (gameRiding.value && !rideRequest.value && M.ride) {
      gameRiding.value = false;
      setFlag(M.ride.flag);
      say('You\'ve arrived. Follow the signs to the exit.', 'good');
      enter(M.ride.arrive.location, M.ride.arrive.spawn);
    }
  });

  // ---------------------------------------------------------------- interactions
  function use(it: InteractableDef) {
    if (!save.value) return;
    if (it.requires && it.blockedSay && !check(it.requires)) { say(it.blockedSay, 'info'); fx.sfx('fail'); return; }
    if (it.sets) setFlag(it.sets);
    if (it.emote) fx.emote(it.emote);
    switch (it.kind) {
      case 'door': if (it.to) enter(it.to.location, it.to.spawn); break;
      case 'gate': gate(it); break;
      case 'train': board(); break;
      case 'shelf': panel.value = { kind: 'shelf', id: it.shop ?? '' }; break;
      default: if (it.script && M.scripts[it.script]) panel.value = { kind: 'script', id: it.script };
    }
  }

  function gate(it: InteractableDef) {
    const g = it.gate;
    if (!g) return;
    const s = save.value!;
    const fail = (t: string) => { fx.sfx('fail'); say(`Beep! ${t}`, 'bad'); };
    let msg = '';
    if (g.pay === 'ticket') {
      if (!check(g.needs)) return fail(g.missing ?? 'You need a ticket for this gate.');
      msg = 'Ticket accepted. Take your tickets back from the top of the gate.';
    } else if (g.pay === 'ic') {
      if (!s.wallet.ic.owned) return fail('The gate stays shut: you need a ticket or a transit card.');
      const need = g.fare ?? g.min ?? 0;
      if (s.wallet.ic.balance < need) return fail(g.dir === 'out' ? `Not enough on your card (fare ${money(need)}, balance ${money(s.wallet.ic.balance)}). Charge it at the fare adjustment machine beside the gates.` : 'Your balance is too low. Charge your card at a machine.');
      if (g.fare) run([{ pay: { amount: g.fare, from: 'ic' } }]);
      msg = g.fare ? `Fare ${money(g.fare)} · balance ${money(save.value!.wallet.ic.balance)}` : `Balance ${money(s.wallet.ic.balance)}. The fare is taken when you tap out.`;
    } else {
      // Contactless bank card (or phone): pay as you go, with an optional daily cap.
      const fare = g.fare ?? 0;
      const capLeft = M.fareCap !== undefined ? Math.max(0, M.fareCap - s.wallet.capSpent) : fare;
      const charge = Math.min(fare, capLeft);
      if (s.wallet.card < charge) return fail('Card declined.');
      if (charge) run([{ pay: { amount: charge, from: 'card' } }]);
      update((x) => ({ ...x, wallet: { ...x.wallet, capSpent: x.wallet.capSpent + charge } }));
      msg = !fare ? 'Tapped in. Remember to tap out at the end of your journey.'
        : charge < fare ? `Charged ${money(charge)}: you've reached today's cap, so the rest of today's rides are free.`
        : `Charged ${money(charge)}${M.fareCap !== undefined ? ` · today so far ${money(save.value!.wallet.capSpent)} of the ${money(M.fareCap)} daily cap` : ''}`;
    }
    fx.sfx('ok');
    setFlag(g.flag);
    say(`${g.pay === 'contactless' ? 'Beep, GO.' : g.pay === 'ic' ? 'Piko!' : 'Whirr, click.'} ${msg}`, 'good');
    eng.current?.openGate(it);
  }

  function board() {
    const R = M.ride;
    if (!R) return;
    const net = network.peek();
    const opts = net ? planOptions(net, R.from, R.to, period.peek(), false) : [];
    setFlag('ride-start');
    if (!opts.length) {
      // No journey right now (e.g. at night): continue at the destination.
      setFlag(R.flag);
      enter(R.arrive.location, R.arrive.spawn);
      return;
    }
    goSimulated();
    gameRiding.value = true;
    const pick = opts.find((o) => (!R.operator || o.journey.legs[0]?.line.operator === R.operator) && (!R.line || o.journey.legs[0]?.line.id === R.line)) ?? opts[0];
    startJourney(pick.journey);
    simSpeed.value = 30; // time-lapse
  }

  function zone(z: ZoneDef, side: number) {
    setFlag(`zone:${z.id}`);
    const t = M.zones?.[z.id];
    if (!t || !check(t.when)) return;
    const once = `tip:${z.id}`;
    if (flags.peek().has(once)) return;
    setFlag(once);
    if (t.side) {
      if (side === t.side.want) { run([{ manners: 1 }]); say(t.side.good, 'good'); } else say(t.side.bad, 'info');
    }
    if (t.manners) run([{ manners: t.manners }]);
    if (t.say) say(t.say, t.tone ?? 'info');
    if (t.speak) fx.speak(t.speak.text, t.speak.lang);
  }

  handlers.current = { use, zone };
  const close = () => (panel.value = null);
  const s = save.value;
  const curQuiz = quiz.value ? M.etiquette.find((c) => c.id === quiz.value) : null;
  const riding = gameRiding.value;
  const script = panel.value?.kind === 'script' ? M.scripts[panel.value.id] : null;
  const shelf = panel.value?.kind === 'shelf' ? M.catalogs?.[panel.value.id] : null;

  return (
    <div class={`game${riding ? ' riding' : ''}`}>
      <div class="game-canvas" ref={host} />

      {!riding && started && s && (
        <>
          <div class="g-top">
            <button class="g-btn" onClick={() => { if (confirm('Leave the mission? Your progress is saved.')) go('play'); }}>✕ Quit</button>
            <div class="g-loc"><b>{loc?.name}</b>{loc?.nameLocal && <span class="jp">{loc.nameLocal}</span>}</div>
            <button class="g-btn" aria-label={muted.value ? 'Turn sound on' : 'Turn sound off'} onClick={() => { muted.value = !muted.value; audio.current?.unlock(); }}>{muted.value ? '🔇' : '🔊'}</button>
            <button class="g-btn" onClick={() => (phoneOpen.value = true)}>📱 Phone</button>
          </div>
          {objective && (
            <div class="g-objective">
              <small>Objective {M.objectives.indexOf(objective) + 1}/{M.objectives.length}</small>
              <b>{objective.text}</b>
              {objective.hint && <span>{objective.hint}</span>}
            </div>
          )}
          <div class="g-wallet">
            <span title="Cash">💵 {money(s.wallet.cash)}</span>
            {s.wallet.ic.owned && <span title={`${s.wallet.ic.name} balance`}>💳 {money(s.wallet.ic.balance)}</span>}
            <span title="Manners">🙇 {s.manners}</span>
          </div>
          <Minimap eng={eng} loc={loc} />
          <Joystick eng={eng} />
          <Controls eng={eng} />
          {prompt.value && !panel.value && <button class="g-use" onClick={() => eng.current?.input.pressUse()}><kbd>E</kbd> {prompt.value.label}</button>}
        </>
      )}

      {riding && M.ride && (
        <div class="g-ride-note">
          <b>{M.ride.label}</b>{M.ride.via && <span>{M.ride.via}</span>}
          <button class="g-btn" onClick={() => stopRide()}>Skip ahead</button>
        </div>
      )}

      {toast.value && <Toast key={toast.value.at} />}
      {script && <ScriptPanel key={script.id} script={script} lang={M.lang} onClose={close} />}
      {shelf && <ShelfPanel items={shelf} onClose={close} />}
      {curQuiz && <QuizPanel key={curQuiz.id} check={curQuiz} onDone={() => { setFlag(`q:${curQuiz.id}`); quiz.value = null; }} />}
      {phoneOpen.value && s && <Phone mission={M} onClose={() => (phoneOpen.value = false)} />}
      {!started && <Intro mission={M} onStart={start} />}
      {done && s && <Summary mission={M} onAgain={() => start(true)} />}
    </div>
  );
}

// ---------------------------------------------------------------- menus and pieces

function MissionMenu({ city }: { city: string }) {
  const here = missionsFor(city);
  const others = GAME_MISSIONS.filter((m) => m.city !== city);
  const cityName = (id: string) => availableCities.find((c) => c.id === id)?.name ?? id;
  const card = (m: GameMission) => {
    const res = progress.value.done[`${m.city}/${m.id}`];
    const resume = !res && (savedRun(m.id)?.flags.length ?? 0) > 0;
    return (
      <a key={m.id} class="g-mcard" href={`#/${m.city}/play/${m.id}`}>
        <span class="g-micon">{m.icon}</span>
        <span class="g-mtext"><b>{m.title}</b><small>{m.blurb}</small><em>{cityName(m.city)} · {m.minutes} min · {m.xp} XP{res ? ` · ${'★'.repeat(res.stars)}` : resume ? ' · in progress' : ''}</em></span>
      </a>
    );
  };
  return (
    <div class="game g-menu">
      <div class="g-menu-inner">
        <div class="g-menu-head">
          <div><div class="g-eyebrow">Travel game</div><h1>Missions</h1></div>
          <button class="btn ghost" onClick={() => go('explore')}>Back to the map</button>
        </div>
        <p class="muted">Real situations for first-time visitors: cash, tickets, gates, platforms, manners and a little of the local language.</p>
        {here.length > 0 && <><h2>In {cityName(city)}</h2><div class="g-mgrid">{here.map(card)}</div></>}
        {others.length > 0 && <><h2>Other cities</h2><div class="g-mgrid">{others.map(card)}</div></>}
      </div>
    </div>
  );
}

function Toast() {
  const t = toast.value!;
  useEffect(() => { const h = setTimeout(() => { if (toast.value?.at === t.at) toast.value = null; }, 5200); return () => clearTimeout(h); }, [t.at]);
  return <div class={`g-toast ${t.tone}`} role="status">{t.text}</div>;
}

function Intro({ mission: M, onStart }: { mission: GameMission; onStart: (fresh: boolean) => void }) {
  const resume = (savedRun(M.id)?.flags.length ?? 0) > 0;
  return (
    <div class="g-modal intro">
      <div class="g-card g-light">
        <div class="g-body">
          <div class="g-eyebrow">Travel game · {availableCities.find((c) => c.id === M.city)?.name}</div>
          <h1>{M.icon} {M.title}</h1>
          <p>{M.intro}</p>
          <ul class="g-controls">
            <li><kbd>W A S D</kbd> or the joystick to walk · <kbd>Shift</kbd> (hold) or <kbd>R</kbd> / 🏃 to run</li>
            <li>Camera: drag, or <kbd>← → ↑ ↓</kbd> · zoom with the wheel or a pinch · <kbd>V</kbd> / 🎥 for Normal, Far, Overhead, Close</li>
            <li><kbd>E</kbd> or the button to interact</li>
            <li>📱 Phone: wallet, phrasebook and objectives · 🔊 sound and announcements</li>
          </ul>
          <div class="g-row">
            {resume && <button class="btn primary" onClick={() => onStart(false)}>Continue</button>}
            <button class={`btn ${resume ? 'ghost' : 'primary'}`} onClick={() => onStart(true)}>{resume ? 'Start over' : 'Start'}</button>
            <button class="btn ghost" onClick={() => go('play')}>All missions</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Summary({ mission: M, onAgain }: { mission: GameMission; onAgain: () => void }) {
  const s = save.value!;
  const st = stars(s.manners);
  return (
    <div class="g-modal">
      <div class="g-card g-light">
        <div class="g-body">
          <div class="g-eyebrow">Mission complete</div>
          <h1>{'★'.repeat(st)}{'☆'.repeat(3 - st)} {M.title}</h1>
          <div class="g-stats">
            <div><b>{money(s.spent)}</b><small>spent</small></div>
            <div><b>{s.manners}</b><small>manners</small></div>
            <div><b>{s.phrases.length}</b><small>phrases learned</small></div>
            <div><b>+{M.xp}</b><small>XP</small></div>
          </div>
          <p>{M.summary}</p>
          <div class="g-row">
            <button class="btn primary" onClick={() => go('play')}>More missions</button>
            <button class="btn ghost" onClick={onAgain}>Play again</button>
            <button class="btn ghost" onClick={() => go('explore')}>Back to the map</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Phone({ mission: M, onClose }: { mission: GameMission; onClose: () => void }) {
  const s = save.value!;
  const [tab, setTab] = useState<'wallet' | 'phrases' | 'tasks'>('wallet');
  return (
    <div class="g-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="g-phone">
        <div class="g-phone-tabs">
          {(['wallet', 'phrases', 'tasks'] as const).map((t) => <button key={t} class={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'wallet' ? 'Wallet' : t === 'phrases' ? 'Phrasebook' : 'Mission'}</button>)}
          <button class="g-x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        {tab === 'wallet' && <div class="g-phone-body">
          <div class="g-money"><span>Cash</span><b>{money(s.wallet.cash)}</b></div>
          <div class="g-money"><span>{s.wallet.ic.owned ? s.wallet.ic.name : 'Transit card (none yet)'}</span><b>{money(s.wallet.ic.balance)}</b></div>
          <div class="g-money"><span>Bank card (available)</span><b>{money(s.wallet.card)}</b></div>
          {M.fareCap !== undefined && <div class="g-money"><span>Fares today (cap {money(M.fareCap)})</span><b>{money(s.wallet.capSpent)}</b></div>}
          <div class="g-money"><span>Spent today</span><b>{money(s.spent)}</b></div>
          {s.bag.length > 0 && <p class="muted">Basket: {s.bag.map((b) => b.name).join(', ')}</p>}
        </div>}
        {tab === 'phrases' && <div class="g-phone-body">
          {s.phrases.length === 0 && <p class="muted">Phrases you use appear here. Tap one to hear it.</p>}
          {s.phrases.map((k) => M.phrases[k] && <button key={k} class="g-phrase" onClick={() => fx.speak(M.phrases[k].local, M.lang)}><b>{M.phrases[k].ro}</b><span class="jp">{M.phrases[k].local}</span><small>{M.phrases[k].en}</small></button>)}
        </div>}
        {tab === 'tasks' && <div class="g-phone-body">
          {M.objectives.map((o) => <div key={o.id} class={`g-task${flags.value.has(o.flag) ? ' done' : ''}`}>{flags.value.has(o.flag) ? '✓' : '○'} {o.text}</div>)}
        </div>}
      </div>
    </div>
  );
}

/** Top-down sketch of the location with you and the objective marker. */
function Minimap({ eng, loc }: { eng: { current: GameEngine | null }; loc: LocationDef | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = ref.current, e = eng.current;
      if (!c || !e || !loc) return;
      const x = c.getContext('2d')!;
      const W = c.width, H = c.height;
      const k = Math.min(W / loc.size[0], H / loc.size[1]) * 0.92;
      const tx = (v: number) => W / 2 + v * k, tz = (v: number) => H / 2 + v * k;
      x.clearRect(0, 0, W, H);
      x.fillStyle = 'rgba(255,255,255,.9)';
      x.fillRect(tx(-loc.size[0] / 2), tz(-loc.size[1] / 2), loc.size[0] * k, loc.size[1] * k);
      x.fillStyle = '#c5ccd0';
      for (const b of loc.boxes) if (b.solid) x.fillRect(tx(b.at[0] - b.size[0] / 2), tz(b.at[2] - b.size[2] / 2), Math.max(1, b.size[0] * k), Math.max(1, b.size[2] * k));
      const m = e.markerPos();
      if (m) { x.fillStyle = '#f5a524'; x.beginPath(); x.arc(tx(m.x), tz(m.z), 5, 0, Math.PI * 2); x.fill(); }
      const p = e.playerPos();
      x.save(); x.translate(tx(p.x), tz(p.z)); x.rotate(-p.heading);
      x.fillStyle = '#e4572e'; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(-5, 5); x.closePath(); x.fill();
      x.restore();
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [loc]);
  return <canvas class="g-minimap" ref={ref} width={180} height={120} aria-hidden="true" />;
}

/** Run toggle and camera buttons (rotate, change view). */
function Controls({ eng }: { eng: { current: GameEngine | null } }) {
  const [run, setRun] = useState(false);
  const [view, setView] = useState('Normal');
  useEffect(() => {
    const inp = eng.current?.input;
    if (!inp) return;
    inp.onPreset = (p) => setView(p.name);
    // Keep the Run button in step with the R key.
    const h = setInterval(() => setRun(inp.runToggle), 250);
    return () => { clearInterval(h); inp.onPreset = undefined; };
  }, []);
  const inp = () => eng.current?.input;
  // Hold-to-rotate for the turn buttons.
  const hold = (a: number) => {
    let t = 0;
    return {
      onPointerDown: () => { const f = () => { inp()?.turn(a); t = requestAnimationFrame(f); }; f(); },
      onPointerUp: () => cancelAnimationFrame(t), onPointerLeave: () => cancelAnimationFrame(t), onPointerCancel: () => cancelAnimationFrame(t),
    };
  };
  return (
    <div class="g-ctrls">
      <button class={`g-btn g-run${run ? ' on' : ''}`} aria-pressed={run} onClick={() => { const i = inp(); if (i) { i.runToggle = !i.runToggle; setRun(i.runToggle); } }}>🏃 {run ? 'Running' : 'Run'}</button>
      <div class="g-cam">
        <button class="g-btn" aria-label="Turn camera left" {...hold(0.04)}>⟲</button>
        <button class="g-btn" onClick={() => inp()?.cyclePreset()}>🎥 {view}</button>
        <button class="g-btn" aria-label="Turn camera right" {...hold(-0.04)}>⟳</button>
      </div>
      <div class="g-cam">
        <button class="g-btn" aria-label="Zoom in" onClick={() => inp()?.zoom(0.8)}>＋</button>
        <button class="g-btn" aria-label="Zoom out" onClick={() => inp()?.zoom(1.25)}>－</button>
      </div>
    </div>
  );
}

/** On-screen joystick (touch and mouse). */
function Joystick({ eng }: { eng: { current: GameEngine | null } }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const base = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const set = (e: PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    setKnob({ x: dx, y: dy });
    if (eng.current) eng.current.input.stick = { x: dx, y: -dy };
  };
  const end = () => { id.current = null; setKnob({ x: 0, y: 0 }); if (eng.current) eng.current.input.stick = { x: 0, y: 0 }; };
  return (
    <div class="g-joy" ref={base}
      onPointerDown={(e) => { id.current = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); set(e as unknown as PointerEvent); }}
      onPointerMove={(e) => { if (id.current === e.pointerId) set(e as unknown as PointerEvent); }}
      onPointerUp={end} onPointerCancel={end}>
      <i style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  );
}
