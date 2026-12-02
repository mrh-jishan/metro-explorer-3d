import { useEffect, useState } from 'preact/hooks';
import type { EtiquetteCheck, Item, Script } from '../types';
import { check, fill, fx, money, run, save, update, type LogLine } from '../state';

function Shell({ title, sub, tone, onClose, children }: { title: string; sub?: string; tone: 'kiosk' | 'light'; onClose?: () => void; children: preact.ComponentChildren }) {
  return (
    <div class="g-modal" role="dialog" aria-label={title}>
      <div class={`g-card g-${tone}`}>
        <header class="g-head">
          <div><b>{title}</b>{sub && <small>{sub}</small>}</div>
          {onClose && <button class="g-x" aria-label="Close" onClick={onClose}>✕</button>}
        </header>
        <div class="g-body">{children}</div>
      </div>
    </div>
  );
}

/**
 * Runs a Script: machine screens (ATM, ticket machines) or a conversation
 * (register, information desk), with conditions and effects from the data.
 */
export function ScriptPanel({ script, lang, onClose }: { script: Script; lang: string; onClose: () => void }) {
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
