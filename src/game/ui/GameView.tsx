import { useSignalEffect } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GameEngine } from '../engine/GameEngine';
import type { InteractableDef, LocationDef, ZoneDef } from '../types';
import { TOKYO_LOCATIONS } from '../locations/tokyo';
import { FARE_HANEDA_SHINJUKU, PHRASES, TOKYO_ARRIVAL } from '../missions/tokyoArrival';
import { flags, gameRiding, has, manners, newGame, panel, pay, phoneOpen, prompt, quiz, save, say, setFlag, toast, update } from '../state';
import { AtmPanel, CounterPanel, InfoPanel, QuizPanel, ShelfPanel, TicketPanel } from './Panels';
import { network } from '../../state/city';
import { planOptions } from '../../sim/planner';
import { rideRequest, startJourney, stopRide } from '../../state/ride';
import { goSimulated, simSpeed } from '../../state/sim';
import { period } from '../../state/sim';
import { go } from '../../state/ui';
import { completeMission } from '../../state/progress';

const MISSION = TOKYO_ARRIVAL;
const LOCATIONS: Record<string, LocationDef> = TOKYO_LOCATIONS;
const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;

/** The travel game: 3D location, HUD, joystick, phone and interaction screens. */
export function GameView() {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<GameEngine | null>(null);
  const [started, setStarted] = useState(false);
  const [loc, setLoc] = useState<LocationDef | null>(null);
  const [done, setDone] = useState(false);

  const objective = MISSION.objectives.find((o) => !flags.value.has(o.flag)) ?? null;
  // The engine is created once; its hooks call the latest handlers through this ref.
  const handlers = useRef({ use: (_: InteractableDef) => {}, zone: (_z: ZoneDef, _s: number) => {} });

  // ---------------------------------------------------------------- engine
  useEffect(() => {
    const e = new GameEngine(host.current!, {
      onPrompt: (it) => (prompt.value = it ? { id: it.id, label: it.label } : null),
      onUse: (it) => handlers.current.use(it),
      onZone: (z, side) => handlers.current.zone(z, side),
      onLoaded: (l) => setLoc(l),
      isAvailable: (it) => !it.requires || has(it.requires),
    });
    eng.current = e;
    // ?debug in the URL exposes the engine for automated tests.
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __game: GameEngine }).__game = e;
    return () => { e.dispose(); eng.current = null; };
  }, []);

  const enter = (location: string, spawn: string) => {
    const def = LOCATIONS[location];
    if (!def || !eng.current) return;
    update((s) => ({ ...s, location, spawn }));
    void eng.current.load(def, spawn);
  };

  const start = (fresh: boolean) => {
    if (fresh || !save.value || save.value.mission !== MISSION.id) newGame(MISSION);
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
    const o = MISSION.objectives.find((x) => !flags.value.has(x.flag));
    if (!o) { e.setMarker(null); return; }
    if (o.location === loc.id) e.setMarker(o.target ?? null);
    else {
      const door = loc.interactables.find((i) => i.kind === 'door' && i.to?.location === o.location)
        ?? loc.interactables.find((i) => i.kind === 'door');
      e.setMarker(door?.id ?? null);
    }
  });

  // Etiquette questions fire once, when their trigger flag is first set.
  useSignalEffect(() => {
    const f = flags.value;
    if (quiz.value) return;
    const q = MISSION.etiquette.find((c) => f.has(c.when) && !f.has(`q:${c.id}`));
    if (q) quiz.value = q.id;
  });

  // Mission complete
  useSignalEffect(() => {
    // Read the signals first so the effect stays subscribed even before the game starts.
    const all = MISSION.objectives.every((o) => flags.value.has(o.flag));
    const asking = !!quiz.value;
    if (!started) return;
    if (all && !asking && !done) {
      setDone(true);
      const s = save.value!;
      const stars = s.manners >= 8 ? 3 : s.manners >= 5 ? 2 : 1;
      completeMission(`${MISSION.city}/${MISSION.id}`, MISSION.xp, stars);
    }
  });

  // Pause the 3D world while a screen is open or while riding.
  useSignalEffect(() => {
    eng.current?.setPaused(gameRiding.value);
    eng.current?.setInputEnabled(!panel.value && !quiz.value && !phoneOpen.value);
  });

  // The ride ends (arrived, or the player left it): continue at the destination.
  useSignalEffect(() => {
    if (gameRiding.value && !rideRequest.value) {
      gameRiding.value = false;
      setFlag(MISSION.ride!.flag);
      say('Arrived at Shinjuku. Follow the signs to the exit gates.', 'good');
      enter(MISSION.ride!.arrive.location, MISSION.ride!.arrive.spawn);
    }
  });

  // ---------------------------------------------------------------- interactions
  function use(it: InteractableDef) {
    const s = save.value;
    if (!s) return;
    switch (it.kind) {
      case 'atm': panel.value = { kind: 'atm', id: it.id }; break;
      case 'ticket': panel.value = { kind: 'ticket', id: it.id }; break;
      case 'shelf': panel.value = { kind: 'shelf', id: it.id }; break;
      case 'npc': panel.value = { kind: 'info', id: it.id }; break;
      case 'info': say('Exchange counters work, but ATMs usually give a better rate.', 'info'); break;
      case 'counter':
        if (!s.bag.length) say('Pick something from the shelves first.', 'info');
        else panel.value = { kind: 'counter', id: it.id };
        break;
      case 'door':
        if (it.to) {
          if (it.to.location === 'konbini') setFlag('in-konbini');
          enter(it.to.location, it.to.spawn);
        }
        break;
      case 'gate': gate(it); break;
      case 'train': board(); break;
    }
  }

  function gate(it: InteractableDef) {
    const s = save.value!;
    const atShinjuku = eng.current?.location()?.id === 'shinjuku';
    if (!s.wallet.ic.owned) { say('Beep! The gate stays shut: you need a ticket or an IC card. Ticket machines are by the wall.', 'bad'); return; }
    if (atShinjuku) {
      if (s.wallet.ic.balance < FARE_HANEDA_SHINJUKU) { say('Beep! Not enough on your card. Use the fare adjustment machine (精算機) and charge it.', 'bad'); return; }
      pay(FARE_HANEDA_SHINJUKU, 'ic');
      setFlag('gate-out');
      say(`Piko! Fare ${yen(FARE_HANEDA_SHINJUKU)} · balance ${yen(save.value!.wallet.ic.balance)}`, 'good');
    } else {
      if (s.wallet.ic.balance < 200) { say('Beep! Your balance is too low to enter. Charge your card at a ticket machine.', 'bad'); return; }
      setFlag('gate-in');
      say(`Piko! Balance ${yen(s.wallet.ic.balance)}. The fare is taken when you tap out.`, 'good');
    }
    eng.current?.openGate(it);
  }

  function board() {
    const net = network.peek();
    const r = MISSION.ride!;
    const opts = net ? planOptions(net, r.from, r.to, period.peek(), false) : [];
    setFlag('ride-start');
    if (!opts.length) {
      // No journey available (e.g. at night): skip straight to the destination.
      setFlag(r.flag);
      enter(r.arrive.location, r.arrive.spawn);
      return;
    }
    goSimulated();
    gameRiding.value = true;
    // Ride from the platform we are on: prefer the journey that starts on the Keikyu Line.
    const fromHere = opts.find((o) => o.journey.legs[0]?.line.operator === MISSION.ride!.operator) ?? opts[0];
    startJourney(fromHere.journey);
    simSpeed.value = 30; // time-lapse: the 40-minute ride takes about a minute and a half
  }

  function zone(z: ZoneDef, side: number) {
    setFlag(`zone:${z.id}`);
    const f = flags.peek();
    if (z.id === 'walkway' && !f.has('walk-side')) {
      setFlag('walk-side');
      if (side < 0) { manners(1); say('You kept to the left side of the walkway. Nice.', 'good'); }
      else say('Tip: stand on the left of walkways and escalators in Tokyo.', 'info');
    }
    if (z.id === 'platform2' && !f.has('zone:platform1')) say('This is Platform 2, towards the other terminals. Platform 1 (for Shinagawa) is on the other side of the wall.', 'bad');
    if ((z.id === 'exit-west' || z.id === 'exit-south') && !f.has('zone:exit-east')) say(`This is the ${z.id === 'exit-west' ? 'West' : 'South'} Exit. Look for 東口 (East Exit).`, 'bad');
    if (z.id === 'exit-east') say('東口 · East Exit. Head up to the street.', 'good');
  }

  handlers.current = { use, zone };
  const close = () => (panel.value = null);
  const s = save.value;
  const curQuiz = quiz.value ? MISSION.etiquette.find((c) => c.id === quiz.value) : null;
  const riding = gameRiding.value;

  return (
    <div class={`game${riding ? ' riding' : ''}`}>
      <div class="game-canvas" ref={host} />

      {!riding && started && s && (
        <>
          <div class="g-top">
            <button class="g-btn" onClick={() => { if (confirm('Leave the game? Your progress is saved.')) go('explore'); }}>✕ Quit</button>
            <div class="g-loc"><b>{loc?.name}</b>{loc?.nameLocal && <span class="jp">{loc.nameLocal}</span>}</div>
            <button class="g-btn" onClick={() => (phoneOpen.value = true)}>📱 Phone</button>
          </div>
          {objective && (
            <div class="g-objective">
              <small>Objective {MISSION.objectives.indexOf(objective) + 1}/{MISSION.objectives.length}</small>
              <b>{objective.text}</b>
              {objective.hint && <span>{objective.hint}</span>}
            </div>
          )}
          <div class="g-wallet">
            <span title="Cash">💴 {yen(s.wallet.cash)}</span>
            {s.wallet.ic.owned && <span title="IC card balance">💳 {yen(s.wallet.ic.balance)}</span>}
            <span title="Manners">🙇 {s.manners}</span>
          </div>
          <Minimap eng={eng} loc={loc} />
          <Joystick eng={eng} />
          {prompt.value && !panel.value && (
            <button class="g-use" onClick={() => eng.current?.input.pressUse()}><kbd>E</kbd> {prompt.value.label}</button>
          )}
        </>
      )}

      {riding && (
        <div class="g-ride-note">
          <b>Riding to Shinjuku</b><span>Keikyu to Shinagawa, then the Yamanote Line (time-lapse)</span>
          <button class="g-btn" onClick={() => stopRide()}>Skip to Shinjuku</button>
        </div>
      )}

      {toast.value && <Toast key={toast.value.at} />}

      {panel.value?.kind === 'atm' && <AtmPanel onClose={close} />}
      {panel.value?.kind === 'ticket' && <TicketPanel onClose={close} />}
      {panel.value?.kind === 'shelf' && <ShelfPanel shelf={panel.value.id} onClose={close} />}
      {panel.value?.kind === 'counter' && <CounterPanel onClose={close} />}
      {panel.value?.kind === 'info' && <InfoPanel onClose={close} />}
      {curQuiz && <QuizPanel check={curQuiz} onDone={() => { setFlag(`q:${curQuiz.id}`); quiz.value = null; }} />}
      {phoneOpen.value && s && <Phone onClose={() => (phoneOpen.value = false)} />}

      {!started && <Intro onStart={start} />}
      {done && s && <Summary onAgain={() => start(true)} />}
    </div>
  );
}

// ---------------------------------------------------------------- pieces

function Toast() {
  const t = toast.value!;
  useEffect(() => { const h = setTimeout(() => { if (toast.value?.at === t.at) toast.value = null; }, 5200); return () => clearTimeout(h); }, [t.at]);
  return <div class={`g-toast ${t.tone}`} role="status">{t.text}</div>;
}

function Intro({ onStart }: { onStart: (fresh: boolean) => void }) {
  const resume = save.value?.mission === MISSION.id && save.value.flags.length > 0;
  return (
    <div class="g-modal intro">
      <div class="g-card g-light">
        <div class="g-body">
          <div class="g-eyebrow">Travel game · Tokyo</div>
          <h1>{MISSION.title}</h1>
          <p>{MISSION.intro}</p>
          <ul class="g-controls">
            <li><kbd>W A S D</kbd> or the joystick to walk, <kbd>Shift</kbd> to run</li>
            <li>Drag to look around</li>
            <li><kbd>E</kbd> or the button to interact</li>
            <li>📱 Phone: wallet, phrasebook and objectives</li>
          </ul>
          <div class="g-row">
            {resume && <button class="btn primary" onClick={() => onStart(false)}>Continue</button>}
            <button class={`btn ${resume ? 'ghost' : 'primary'}`} onClick={() => onStart(true)}>{resume ? 'Start over' : 'Start'}</button>
            <button class="btn ghost" onClick={() => go('explore')}>Back to the map</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Summary({ onAgain }: { onAgain: () => void }) {
  const s = save.value!;
  const stars = s.manners >= 8 ? 3 : s.manners >= 5 ? 2 : 1;
  return (
    <div class="g-modal">
      <div class="g-card g-light">
        <div class="g-body">
          <div class="g-eyebrow">Mission complete</div>
          <h1>{'★'.repeat(stars)}{'☆'.repeat(3 - stars)} Welcome to Tokyo!</h1>
          <div class="g-stats">
            <div><b>{yen(s.spent)}</b><small>spent</small></div>
            <div><b>{s.manners}</b><small>manners</small></div>
            <div><b>{s.phrases.length}</b><small>phrases learned</small></div>
            <div><b>+{MISSION.xp}</b><small>XP</small></div>
          </div>
          <p>You withdrew cash, bought an IC card, rode Keikyu and the Yamanote Line, found the East Exit and bought lunch in Japanese.</p>
          <div class="g-row">
            <button class="btn primary" onClick={() => go('explore')}>Back to the map</button>
            <button class="btn ghost" onClick={onAgain}>Play again</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Phone({ onClose }: { onClose: () => void }) {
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
          <div class="g-money"><span>Cash</span><b>{yen(s.wallet.cash)}</b></div>
          <div class="g-money"><span>IC card {s.wallet.ic.owned ? `(${s.wallet.ic.name})` : '(none yet)'}</span><b>{yen(s.wallet.ic.balance)}</b></div>
          <div class="g-money"><span>Bank card (available)</span><b>{yen(s.wallet.card)}</b></div>
          <div class="g-money"><span>Spent today</span><b>{yen(s.spent)}</b></div>
          {s.bag.length > 0 && <p class="muted">Basket: {s.bag.map((b) => b.name).join(', ')}</p>}
        </div>}
        {tab === 'phrases' && <div class="g-phone-body">
          {s.phrases.length === 0 && <p class="muted">Phrases you use appear here.</p>}
          {s.phrases.map((k) => PHRASES[k] && <div key={k} class="g-phrase"><b>{PHRASES[k].ro}</b><span class="jp">{PHRASES[k].jp}</span><small>{PHRASES[k].en}</small></div>)}
        </div>}
        {tab === 'tasks' && <div class="g-phone-body">
          {MISSION.objectives.map((o) => <div key={o.id} class={`g-task${flags.value.has(o.flag) ? ' done' : ''}`}>{flags.value.has(o.flag) ? '✓' : '○'} {o.text}</div>)}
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
