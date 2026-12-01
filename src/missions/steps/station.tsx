import { useEffect, useRef, useState } from 'preact/hooks';
import type { StepCtx } from '../../types';
import { Feedback, type FeedbackState } from './shared';

type ExitKey = 'west' | 'east' | 'south' | 'newSouth';
type Result = 'ok' | 'close';

const EXITS: Record<ExitKey, { x: number; y: number; jp: string; en: string; sign: string }> = {
  west: { x: 52, y: 200, jp: '西口', en: 'West Exit', sign: "Tokyo Metropolitan Gov't Bldg · Omoide Yokochō · Odakyū · Keiō" },
  east: { x: 588, y: 200, jp: '東口', en: 'East Exit', sign: 'Kabukichō · Shinjuku-dōri · Lumine EST' },
  south: { x: 250, y: 372, jp: '南口', en: 'South Exit', sign: 'Kōshū-kaidō Ave · Shinjuku Gyoen (≈ 10 min)' },
  newSouth: { x: 444, y: 372, jp: '新南改札', en: 'New South Exit', sign: 'Busta Shinjuku (Expressway Bus Terminal) · Takashimaya · Shinjuku Gyoen' },
};

interface Round { dest: string; sub: string; icon: string; res: Partial<Record<ExitKey, Result>>; why: Partial<Record<ExitKey, string>> }

const ROUNDS: Round[] = [
  { dest: 'Tokyo Metropolitan Government Building', sub: 'free observation decks', icon: '🏙️', res: { west: 'ok' }, why: { east: 'The East Exit leads to Kabukichō. The skyscraper district is on the opposite (west) side.', south: 'The South Exit puts you on Kōshū-kaidō. The TMG Building is north-west, a long detour.', newSouth: 'The New South Exit serves the bus terminal on the south-east side, the wrong direction.' } },
  { dest: 'Kabukichō', sub: 'neon streets & the Godzilla head', icon: '🦖', res: { east: 'ok' }, why: { west: 'The West Exit leads to the skyscrapers. Kabukichō is north-east.', south: "You'd have to walk all the way around the station. Use the East Exit.", newSouth: 'The New South Exit is for buses and Takashimaya. Kabukichō is via the East Exit.' } },
  { dest: 'Busta Shinjuku', sub: 'highway bus to Mt. Fuji', icon: '🚌', res: { newSouth: 'ok', south: 'close' }, why: { west: 'Busta is above the tracks on the south side. The West Exit is far off.', east: 'Busta is on the south side. Use the New South Exit.', south: 'Close enough! The South Exit is right across the street, but the New South Exit leads straight up into Busta.' } },
  { dest: 'Shinjuku Gyoen National Garden', sub: 'cherry blossoms & greenhouses', icon: '🌸', res: { south: 'ok', newSouth: 'ok' }, why: { west: 'The garden is south-east. The West Exit sends you the opposite way.', east: "Possible, but it's a longer walk. The South or New South exits are closest (≈ 10 min)." } },
];

const START = { x: 325, y: 260 };

export function StationStep({ ctx }: { ctx: StepCtx }) {
  const [round, setRound] = useState(0);
  const [marks, setMarks] = useState<Partial<Record<ExitKey, 'right' | 'wrong' | 'close'>>>({});
  const [player, setPlayer] = useState({ ...START, animate: false });
  const [locked, setLocked] = useState(false);
  const [solved, setSolved] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [fb, setFb] = useState<FeedbackState | null>(null);
  const t0 = useRef(performance.now());
  const timers = useRef<number[]>([]);

  const r = ROUNDS[round];
  const last = round === ROUNDS.length - 1;

  // Timer runs until the round is solved.
  useEffect(() => {
    if (locked) return;
    const id = window.setInterval(() => setElapsed((performance.now() - t0.current) / 1000), 100);
    return () => clearInterval(id);
  }, [locked, round]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));

  const choose = (k: ExitKey) => {
    if (locked) return;
    const res = r.res[k];
    const e = EXITS[k];
    if (!res) {
      ctx.mistake();
      setMarks((m) => ({ ...m, [k]: 'wrong' }));
      setFb({ kind: 'bad', content: <><strong>{e.en} isn't ideal.</strong> {r.why[k]}</> });
      return;
    }
    setLocked(true);
    const secs = ((performance.now() - t0.current) / 1000).toFixed(1);
    setElapsed(Number(secs));
    // Walk along the concourse, then to the exit (stopping just short of the sign).
    const south = e.y > 300;
    setPlayer({ x: south ? e.x : START.x, y: south ? 315 : 200, animate: true });
    later(520, () => setPlayer({ x: south ? e.x : e.x < 320 ? e.x + 58 : e.x - 58, y: south ? e.y - 34 : e.y, animate: true }));
    later(1050, () => {
      setMarks((m) => ({ ...m, [k]: res === 'ok' ? 'right' : 'close' }));
      setSolved(true);
      setFb({ kind: 'ok', content: <><strong>{res === 'ok' ? 'You made it!' : 'Close enough!'}</strong> {res === 'close' ? r.why[k] : `${e.jp} ${e.en} is the right way.`} <span class="muted">({secs}s)</span></> });
      if (last) ctx.done();
    });
  };

  const nextRound = () => {
    setRound(round + 1);
    setMarks({});
    setPlayer({ ...START, animate: false });
    setLocked(false);
    setSolved(false);
    setHintUsed(false);
    setElapsed(0);
    setFb(null);
    t0.current = performance.now();
  };

  const showHint = () => {
    ctx.mistake();
    setHintUsed(true);
    setFb({
      kind: 'hint',
      content: (
        <div class="signboard">
          {Object.values(EXITS).map((e) => <div key={e.en}><span class="s-exit">{e.jp} {e.en}</span><span>{e.sign}</span></div>)}
        </div>
      ),
    });
  };

  return (
    <>
      <div class="st-head">
        <div class="st-dest">
          <span class="st-icon">{r.icon}</span>
          <div><small>Get to</small><b>{r.dest}</b><span>{r.sub}</span></div>
        </div>
        <div class="st-meta"><span>Destination {round + 1}/{ROUNDS.length}</span><span class="st-time">{elapsed.toFixed(1)}s</span></div>
      </div>
      <div class="st-map">
        <svg viewBox="0 0 640 400" role="img" aria-label="Simplified map of Shinjuku Station">
          <defs>
            <pattern id="tiles" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#f4f3ef" />
              <path d="M16 0H0V16" fill="none" stroke="#e6e4dd" stroke-width="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="640" height="400" fill="#dfe8e2" />
          <rect x="110" y="56" width="420" height="290" rx="14" fill="url(#tiles)" stroke="#c9cdc8" />
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <rect x={172 + i * 46} y="68" width="26" height="262" rx="4" fill="#9ec5e8" />
              <text x={185 + i * 46} y="90" class="st-plat">{7 + i * 2}-{8 + i * 2}</text>
            </g>
          ))}
          <rect x="110" y="182" width="420" height="38" fill="#f6e7b8" opacity=".9" />
          <text x="320" y="206" class="st-pass">Central passage 中央通路</text>
          <rect x="140" y="300" width="390" height="30" fill="#f6e7b8" opacity=".9" />
          <text x="335" y="320" class="st-pass">South concourse</text>
          <path d="M110 200 H 70 M530 200 H 570 M250 330 V 352 M444 330 V 352" stroke="#c9b37a" stroke-width="10" stroke-linecap="round" />
          {(Object.keys(EXITS) as ExitKey[]).map((k) => {
            const e = EXITS[k];
            return (
              <g
                key={k}
                class={`st-exit${marks[k] ? ` ${marks[k]}` : ''}`}
                tabIndex={0}
                role="button"
                aria-label={e.en}
                onClick={() => choose(k)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(k); } }}
              >
                <rect x={e.x - 46} y={e.y - 20} width="92" height="40" rx="6" />
                <text x={e.x} y={e.y - 3} class="ex-jp">{e.jp}</text>
                <text x={e.x} y={e.y + 13} class="ex-en">{e.en}</text>
              </g>
            );
          })}
          <g class="st-player" style={{ transform: `translate(${player.x}px, ${player.y}px)`, transition: player.animate ? 'transform .5s ease-in-out' : 'none' }}>
            <circle r="11" fill="#e2483d" stroke="#fff" stroke-width="3" />
            <circle r="22" fill="#e2483d" opacity=".18" class="pulse" />
          </g>
          <text x="325" y="290" class="st-you" style={{ opacity: locked ? 0 : 1 }}>You are here</text>
        </svg>
      </div>
      <div class="st-actions">
        <button class="btn ghost sm st-hint" disabled={hintUsed || (solved && last)} onClick={showHint}>🪧 Read the signboard (hint)</button>
        {solved && !last && <button class="btn primary sm st-next" onClick={nextRound}>Next destination →</button>}
      </div>
      <Feedback state={fb} />
    </>
  );
}
