import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Mission, MissionId, Step, StepCtx } from '../types';
import { completeMission, progress } from '../state/progress';
import { ChoiceStep, InfoStep, SequenceStep } from './steps/basic';
import { FoodTicketStep, GateStep, TicketMachineStep } from './steps/machines';
import { StationStep } from './steps/station';

function StepView({ step, ctx }: { step: Step; ctx: StepCtx }) {
  switch (step.type) {
    case 'info': return <InfoStep step={step} ctx={ctx} />;
    case 'choice': return <ChoiceStep step={step} ctx={ctx} />;
    case 'sequence': return <SequenceStep step={step} ctx={ctx} />;
    case 'ticketMachine': return <TicketMachineStep step={step} ctx={ctx} />;
    case 'gate': return <GateStep step={step} ctx={ctx} />;
    case 'foodTicket': return <FoodTicketStep step={step} ctx={ctx} />;
    case 'station': return <StationStep ctx={ctx} />;
  }
}

interface Result { stars: number; gain: number; next?: Mission }

interface Props {
  mission: Mission;
  /** All missions of the current city, to suggest the next one. */
  all: Mission[];
  cityId: string;
  onClose: () => void;
  onNext: (id: MissionId) => void;
}

export function MissionOverlay({ mission, all, cityId, onClose, onNext }: Props) {
  const [i, setI] = useState(0);
  const [canNext, setCanNext] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const mistakes = useRef(0);
  const n = mission.steps.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // A fresh context per step; each step can cost at most 2 mistakes.
  const ctx = useMemo<StepCtx>(() => {
    let stepMistakes = 0;
    return {
      done: () => setCanNext(true),
      mistake: () => { if (stepMistakes++ < 2) mistakes.current++; },
    };
  }, [i]);

  const advance = () => {
    if (!canNext) return;
    if (i < n - 1) {
      setI(i + 1);
      setCanNext(false);
      return;
    }
    const m = mistakes.current;
    const stars = m <= 1 ? 3 : m <= 4 ? 2 : 1;
    const gain = completeMission(`${cityId}/${mission.id}`, Math.round((mission.xp * stars) / 3), stars);
    const done = progress.value.done;
    setResult({ stars, gain, next: all.find((x) => !done[`${cityId}/${x.id}`]) });
  };

  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="m-card" role="dialog" aria-modal="true" aria-labelledby="m-title" style={{ '--accent': mission.color }}>
        <header class="m-head">
          <div class="m-icon" aria-hidden="true">{mission.icon}</div>
          <div class="m-titles">
            <div class="m-eyebrow">Mission · {mission.minutes} min · {mission.xp} XP</div>
            <h2 id="m-title">{mission.title}</h2>
          </div>
          <button class="icon-btn m-close" aria-label="Close mission" onClick={onClose}>✕</button>
        </header>
        <div class="m-progress"><span style={{ width: `${result ? 100 : (i / n) * 100}%` }} /></div>
        <div class="m-body">
          {result ? (
            <Complete result={result} onNext={onNext} onReplay={() => onNext(mission.id)} onClose={onClose} />
          ) : (
            <div key={i} class={`step step-${mission.steps[i].type}`}>
              <StepView step={mission.steps[i]} ctx={ctx} />
            </div>
          )}
        </div>
        {!result && (
          <footer class="m-foot">
            <span class="m-count">Step {i + 1} of {n}</span>
            <button class="btn primary m-next" disabled={!canNext} onClick={advance}>{i === n - 1 ? 'Finish mission' : 'Continue'}</button>
          </footer>
        )}
      </div>
    </div>
  );
}

function Complete({ result, onNext, onReplay, onClose }: { result: Result; onNext: (id: MissionId) => void; onReplay: () => void; onClose: () => void }) {
  const { stars, gain, next } = result;
  return (
    <div class="complete">
      <div class="confetti" aria-hidden="true">
        {Array.from({ length: 24 }, (_, k) => <i key={k} style={{ '--k': k }} />)}
      </div>
      <div class="stars" aria-label={`${stars} of 3 stars`}>
        {[1, 2, 3].map((k) => <span key={k} class={k <= stars ? 'on' : ''} style={{ '--d': `${k * 0.15}s` }}>★</span>)}
      </div>
      <h3>Mission complete!</h3>
      <p>{stars === 3 ? "Flawless. You're ready for the real thing." : stars === 2 ? 'Great job, just a couple of slips.' : 'You got there! Replay any time to earn more stars.'}</p>
      <div class="xp-gain">+{gain} XP</div>
      <div class="complete-actions">
        {next ? <button class="btn primary c-next" onClick={() => onNext(next.id)}>Next: {next.title} →</button> : <div class="all-done">🎉 You've completed every mission!</div>}
        <button class="btn ghost c-replay" onClick={onReplay}>Replay</button>
        <button class="btn ghost c-map" onClick={onClose}>Back to the map</button>
      </div>
    </div>
  );
}
