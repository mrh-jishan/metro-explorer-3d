import { useEffect, useRef, useState } from 'preact/hooks';
import type { EtiquetteCheck, FormDef, Item, ScreenAction, Script, Traveller } from '../types';
import { check, fill, fx, money, run, save, update, type LogLine } from '../state';

const FOCUSABLE = '.g-choice:not([disabled]), .g-opts button:not([disabled]), .g-act-item, .g-act-target, .g-keypad button';

/**
 * Keyboard for panels: ↑ ↓ (and ← → in rows) move between choices, Enter or
 * Space picks, Esc closes. The first choice is focused whenever a new screen
 * appears, so a panel can be played without the mouse.
 */
function useKeyNav(card: { current: HTMLElement | null }, onClose?: () => void) {
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const items = () => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((b) => b.offsetParent !== null);
    const focusFirst = () => { if (!el.contains(document.activeElement) || !(document.activeElement as HTMLElement).offsetParent) items()[0]?.focus({ preventScroll: false }); };
    focusFirst();
    const mo = new MutationObserver(() => requestAnimationFrame(focusFirst));
    mo.observe(el, { childList: true, subtree: true });
    const kd = (e: KeyboardEvent) => {
      // Only the top-most panel listens.
      const modals = document.querySelectorAll('.g-modal');
      if (modals[modals.length - 1] !== el.parentElement) return;
      if (e.key === 'Escape' && onClose) { e.preventDefault(); onClose(); return; }
      const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      const list = items();
      if (!list.length) return;
      e.preventDefault();
      const i = list.indexOf(document.activeElement as HTMLElement);
      const next = list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length];
      next.focus(); next.scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('keydown', kd, true);
    return () => { mo.disconnect(); window.removeEventListener('keydown', kd, true); };
  }, []);
}

function Shell({ title, sub, tone, onClose, children }: { title: string; sub?: string; tone: 'kiosk' | 'light'; onClose?: () => void; children: preact.ComponentChildren }) {
  const card = useRef<HTMLDivElement>(null);
  useKeyNav(card, onClose);
  return (
    <div class="g-modal" role="dialog" aria-label={title}>
      <div ref={card} class={`g-card g-${tone}`}>
        <header class="g-head">
          <div><b>{title}</b>{sub && <small>{sub}</small>}</div>
          {onClose && <button class="g-x" aria-label="Close" onClick={onClose}>✕</button>}
        </header>
        <div class="g-body">{children}</div>
      </div>
    </div>
  );
}

/** A physical action: drag an item onto a target, hold a pad, or tap a target. */
function ActionWidget({ a, onDone }: { a: ScreenAction; onDone: () => void }) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [picked, setPicked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [taps, setTaps] = useState(0);
  const [done, setDone] = useState(false);
  const target = useRef<HTMLDivElement>(null);
  const holdT = useRef<number | null>(null);
  const finish = () => { if (done) return; setDone(true); fx.sfx('ok'); setTimeout(onDone, 350); };
  const overTarget = (x: number, y: number) => { const r = target.current?.getBoundingClientRect(); return !!r && x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20; };
  const startHold = () => {
    if (done) return;
    const t0 = performance.now(), dur = (a.seconds ?? 1.5) * 1000;
    const step = () => { const p = Math.min(1, (performance.now() - t0) / dur); setProgress(p); if (p >= 1) { holdT.current = null; finish(); } else holdT.current = requestAnimationFrame(step); };
    fx.sfx('beep');
    holdT.current = requestAnimationFrame(step);
  };
  const stopHold = () => { if (holdT.current) { cancelAnimationFrame(holdT.current); holdT.current = null; if (!done) setProgress(0); } };
  return (
    <div class={`g-action g-act-${a.kind}${done ? ' done' : ''}`}>
      <p class="g-act-prompt">{a.prompt}</p>
      <div class="g-act-stage">
        {a.kind === 'drag' && !done && (
          <button class={`g-act-item${picked ? ' picked' : ''}`} aria-label={`${a.itemLabel ?? a.item}: drag to ${a.targetLabel ?? a.target}`}
            style={drag ? { transform: `translate(${drag.x}px, ${drag.y}px)`, transition: 'none', zIndex: 3 } : undefined}
            onClick={() => setPicked(!picked)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(true); target.current?.focus(); } }}
            onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); (e.currentTarget as HTMLElement).dataset.sx = String(e.clientX); (e.currentTarget as HTMLElement).dataset.sy = String(e.clientY); }}
            onPointerMove={(e) => { const el = e.currentTarget as HTMLElement; if (!el.hasPointerCapture(e.pointerId)) return; setDrag({ x: e.clientX - Number(el.dataset.sx), y: e.clientY - Number(el.dataset.sy) }); }}
            onPointerUp={(e) => { if (drag && overTarget(e.clientX, e.clientY)) finish(); setDrag(null); }}>
            <span class="g-act-emoji">{a.item}</span>{a.itemLabel && <small>{a.itemLabel}</small>}
          </button>
        )}
        <div ref={target} class={`g-act-target${picked ? ' ready' : ''}`} role="button" tabIndex={0} aria-label={a.targetLabel ?? a.target}
          onClick={() => {
            if (a.kind === 'drag' && picked) finish();
            if (a.kind === 'tap' && !done) { const n = taps + 1; setTaps(n); fx.sfx('clap'); if (n >= (a.count ?? 1)) finish(); }
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            if (a.kind === 'hold') { if (!e.repeat) startHold(); } else (e.currentTarget as HTMLElement).click();
          }}
          onKeyUp={a.kind === 'hold' ? (e) => { if (e.key === 'Enter' || e.key === ' ') stopHold(); } : undefined}
          onPointerDown={a.kind === 'hold' ? startHold : undefined} onPointerUp={a.kind === 'hold' ? stopHold : undefined} onPointerLeave={a.kind === 'hold' ? stopHold : undefined}>
          {a.kind === 'hold' && <svg class="g-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" /><circle class="fill" cx="50" cy="50" r="44" style={{ strokeDashoffset: `${276 * (1 - progress)}` }} /></svg>}
          <span class="g-act-emoji">{done && a.kind === 'drag' ? `${a.target}${a.item ?? ''}` : a.target}</span>
          {a.targetLabel && <small>{a.targetLabel}</small>}
          {a.kind === 'tap' && (a.count ?? 1) > 1 && <em>{taps}/{a.count}</em>}
        </div>
      </div>
      <small class="muted">{a.kind === 'drag' ? 'Drag it over (or tap it, then the target; keyboard: Enter twice)' : a.kind === 'hold' ? 'Press and hold (mouse, finger, or hold Enter)' : 'Tap (or press Enter)'}</small>
    </div>
  );
}

/**
 * Runs a Script: machine screens (ATM, ticket machines) or a conversation
 * (register, information desk), with conditions and effects from the data.
 */
export function ScriptPanel({ script, lang, onClose, openForm }: { script: Script; lang: string; onClose: () => void; openForm?: (id: string) => void }) {
  const [screenId, setScreenId] = useState(script.start);
  const [pin, setPin] = useState('');
  const [log, setLog] = useState<LogLine[]>([]);
  const [extra, setExtra] = useState(0);
  const screen = script.screens.find((s) => s.id === screenId) ?? script.screens[0];
  save.value; // re-render on wallet changes

  // Staff lines are spoken and logged when a screen opens.
  useEffect(() => {
    if (!screen.staff) return;
    setLog((l) => [...l, { who: 'staff', text: screen.staff!.text, local: screen.staff!.local }]);
    fx.speak(screen.staff.local ?? screen.staff.text, screen.staff.local ? lang : 'en');
  }, [screenId]);

  const go = (next: string | null | undefined) => {
    if (next === null) { onClose(); return; }
    if (next) { setScreenId(next); setPin(''); }
  };
  const conv = script.tone === 'light';
  return (
    <Shell title={script.title} sub={script.sub} tone={script.tone} onClose={onClose}>
      {conv && log.length > 0 && <div class="g-chat">{log.map((l, i) => <p key={i} class={`g-line ${l.who}`}>{l.local && <span class="jp">{l.local}</span>}{l.text}</p>)}</div>}
      <div class={conv ? 'g-conv' : 'g-screen'}>
        {screen.title && <p class="g-screen-t">{fill(screen.title, extra)}</p>}
        {screen.text && <p class={conv ? 'g-ask' : ''} dangerouslySetInnerHTML={{ __html: fill(screen.text, extra).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') }} />}
        {screen.action && <ActionWidget key={screenId} a={screen.action} onDone={() => {
          const lines = run(screen.action!.effects, extra);
          if (conv) setLog((l) => [...l, ...(screen.action!.done ? [{ who: 'note' as const, text: screen.action!.done }] : []), ...lines]);
          go(screen.action!.next);
        }} />}
        {screen.keypad && <>
          <div class="g-pin">{Array.from({ length: screen.keypad.digits }, (_, i) => <i key={i} class={pin.length > i ? 'on' : ''} />)}</div>
          <div class="g-keypad">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((k) => (
            <button key={k} onClick={() => {
              fx.sfx('beep');
              if (k === '⌫') setPin(pin.slice(0, -1));
              else if (k === 'OK') { if (pin.length === screen.keypad!.digits) go(screen.keypad!.next); }
              else if (pin.length < screen.keypad!.digits) setPin(pin + k);
            }}>{k}</button>
          ))}</div>
          {screen.keypad.hint && <small class="muted">{screen.keypad.hint}</small>}
        </>}
        <div class="g-choices">
          {screen.options.filter((o) => check(o.show, extra)).map((o, i) => {
            const ok = check(o.enable, extra);
            return (
              <button key={`${screenId}-${i}`} class="g-choice" disabled={!ok} onClick={() => {
                const add = o.effects?.find((e) => e.extra !== undefined)?.extra;
                const ex = add !== undefined ? extra + add : extra;
                if (add !== undefined) setExtra(ex);
                if (!conv) fx.sfx('beep');
                const lines = run(o.effects, ex);
                if (conv) setLog((l) => [...l, ...(o.t.startsWith('(') ? [] : [{ who: 'you' as const, text: o.sub ? `${o.t} (${o.sub})` : o.t }]), ...lines]);
                if (o.form && openForm) { openForm(o.form); return; }
                go(o.next);
              }}>
                <span>{fill(o.t, extra)}</span>{o.sub && <small>{fill(o.sub, extra)}</small>}
              </button>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

/** A form to fill in, with your passport alongside. Wrong fields are explained. */
export function FormPanel({ form, traveller, onClose }: { form: FormDef; traveller?: Traveller; onClose: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const ok = (f: FormDef['fields'][number]) => (Array.isArray(f.answer) ? f.answer : [f.answer]).includes(vals[f.id] ?? '');
  const wrong = form.fields.filter((f) => !ok(f));
  return (
    <Shell title={form.title} sub={form.local} tone="light" onClose={onClose}>
      <p class="g-form-intro">{form.intro}</p>
      {traveller && (
        <div class="g-passport" aria-label="Your passport">
          <b>PASSPORT</b>
          <span>Name <i>{traveller.name}</i></span><span>Nationality <i>{traveller.nationality}</i></span>
          <span>Passport no. <i>{traveller.passport}</i></span><span>Born <i>{traveller.born}</i> · {traveller.sex}</span>
          <span>Flight <i>{traveller.flight}</i> from {traveller.from}</span><span>Staying <i>{traveller.stay}</i></span>
          <span>Hotel <i>{traveller.hotel}</i></span><span>Address <i>{traveller.address}</i></span><span>Phone <i>{traveller.phone}</i></span>
        </div>
      )}
      <div class="g-form">
        {form.fields.map((f) => (
          <div key={f.id} class={`g-field${checked && !ok(f) ? ' bad' : ''}`}>
            <label>{f.label}{f.local && <span class="jp"> {f.local}</span>}</label>
            <div class="g-opts">{f.options.map((o) => <button key={o} class={vals[f.id] === o ? 'on' : ''} onClick={() => { setVals((v) => ({ ...v, [f.id]: o })); fx.sfx('beep'); }}>{o}</button>)}</div>
            {checked && !ok(f) && <small class="g-why">{f.why}</small>}
          </div>
        ))}
      </div>
      <div class="g-choices"><button class="g-choice" onClick={() => {
        setChecked(true);
        if (wrong.length) { fx.sfx('fail'); return; }
        fx.sfx('ok');
        run(form.done);
        onClose();
      }}><span>{checked && wrong.length ? `Fix ${wrong.length} field${wrong.length > 1 ? 's' : ''} and submit` : 'Submit'}</span></button></div>
    </Shell>
  );
}

export function ShelfPanel({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const bag = save.value!.bag;
  return (
    <Shell title="Shelf" sub="Tap to add to your basket" tone="light" onClose={onClose}>
      <div class="g-items">{items.map((it) => (
        <button key={it.id} class="g-item" onClick={() => { fx.sfx('beep'); update((x) => ({ ...x, bag: [...x.bag, it] })); }}>
          <b>{it.name}</b><span class="jp">{it.local}</span><em>{money(it.price)}</em>
        </button>
      ))}</div>
      <p class="g-basket">Basket: {bag.length ? bag.map((b) => b.name).join(', ') : 'empty'} {bag.length > 0 && <b>{money(bag.reduce((a, b) => a + b.price, 0))}</b>}</p>
      {bag.length > 0 && <button class="g-choice" onClick={() => update((x) => ({ ...x, bag: x.bag.slice(0, -1) }))}><span>Put the last item back</span></button>}
    </Shell>
  );
}

export function QuizPanel({ check: c, onDone }: { check: EtiquetteCheck; onDone: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const o = pick !== null ? c.options[pick] : null;
  return (
    <Shell title="Etiquette check" sub="Local manners" tone="light">
      <p class="g-ask">{c.q}</p>
      {o ? <>
        <p class={`g-feedback ${o.ok ? 'ok' : 'no'}`}>{o.ok ? 'Good manners! ' : ''}{o.f}</p>
        <div class="g-choices"><button class="g-choice" onClick={onDone}><span>Continue</span></button></div>
      </> : <div class="g-choices">{c.options.map((x, i) => (
        <button key={i} class="g-choice" onClick={() => { setPick(i); if (x.ok) { run([{ manners: 2 }]); fx.sfx('ok'); } else fx.sfx('fail'); }}><span>{x.t}</span></button>
      ))}</div>}
    </Shell>
  );
}
