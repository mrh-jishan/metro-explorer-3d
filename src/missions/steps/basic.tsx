import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Step, StepCtx } from '../../types';
import { Feedback, Html, pick, shuffle, type FeedbackState } from './shared';

type Of<T extends Step['type']> = Extract<Step, { type: T }>;

export function InfoStep({ step, ctx }: { step: Of<'info'>; ctx: StepCtx }) {
  useEffect(() => ctx.done(), []);
  return (
    <div class="info-step">
      {step.art && <div class="info-art" aria-hidden="true">{step.art}</div>}
      <h3>{step.title}</h3>
      <Html as="div" html={step.body} />
    </div>
  );
}

export function ChoiceStep({ step, ctx }: { step: Of<'choice'>; ctx: StepCtx }) {
  const [wrong, setWrong] = useState<number[]>([]);
  const [solved, setSolved] = useState<number | null>(null);
  const [fb, setFb] = useState<FeedbackState | null>(null);

  const choose = (i: number) => {
    if (solved !== null || wrong.includes(i)) return;
    const o = step.options[i];
    if (o.ok) {
      setSolved(i);
      setFb({ kind: 'ok', content: <><strong>{pick(['Correct!', 'Nice one!', 'Exactly.', 'Spot on.'])}</strong> {o.f}</> });
      ctx.done();
    } else {
      setWrong([...wrong, i]);
      ctx.mistake();
      setFb({ kind: 'bad', content: <><strong>Not quite.</strong> {o.f ?? 'Try another option.'}</> });
    }
  };

  return (
    <>
      {step.scene && <Html as="div" class="scene-card" html={step.scene} />}
      <h3 class="q">{step.q}</h3>
      <div class={`options${solved !== null ? ' solved' : ''}`}>
        {step.options.map((o, i) => (
          <button key={i} class={`option${solved === i ? ' right' : ''}${wrong.includes(i) ? ' wrong' : ''}`} onClick={() => choose(i)}>
            <span class="opt-key">{'ABCD'[i]}</span>
            <span>{o.t}</span>
          </button>
        ))}
      </div>
      <Feedback state={fb} />
    </>
  );
}

export function SequenceStep({ step, ctx }: { step: Of<'sequence'>; ctx: StepCtx }) {
  const order = useMemo(() => {
    const idx = step.items.map((_, i) => i);
    let s = shuffle(idx);
    while (s.every((v, i) => v === i)) s = shuffle(idx);
    return s;
  }, [step]);
  const [placed, setPlaced] = useState(0);
  const [shake, setShake] = useState<{ idx: number; n: number } | null>(null);
  const [fb, setFb] = useState<FeedbackState | null>(null);

  const tap = (idx: number) => {
    if (idx === placed) {
      const next = placed + 1;
      setPlaced(next);
      setShake(null);
      if (next === step.items.length) {
        setFb({ kind: 'ok', content: <><strong>Perfect order!</strong> {step.explain}</> });
        ctx.done();
      } else setFb(null);
    } else {
      setShake({ idx, n: (shake?.n ?? 0) + 1 });
      ctx.mistake();
      setFb({ kind: 'bad', content: <><strong>Not yet.</strong> Think about what has to happen {placed === 0 ? 'first' : 'next'}.</> });
    }
  };

  return (
    <>
      <h3 class="q">{step.q}</h3>
      <p class="hint">Tap the steps in the right order.</p>
      <ol class="seq-done">
        {step.items.slice(0, placed).map((t) => <li key={t}>{t}</li>)}
      </ol>
      <div class="seq-pool">
        {order.filter((i) => i >= placed).map((i) => (
          <button key={shake?.idx === i ? `${i}-${shake.n}` : i} class={`seq-item${shake?.idx === i ? ' shake' : ''}`} onClick={() => tap(i)}>
            {step.items[i]}
          </button>
        ))}
      </div>
      <Feedback state={fb} />
    </>
  );
}
