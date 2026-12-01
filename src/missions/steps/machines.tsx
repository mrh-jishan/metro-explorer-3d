import { useEffect, useState } from 'preact/hooks';
import type { Step, StepCtx } from '../../types';
import { Feedback, TaskBar, yen, type FeedbackState } from './shared';

type Of<T extends Step['type']> = Extract<Step, { type: T }>;

// ---------- IC card charge machine ----------
type TmState = 'jp' | 'en' | 'insert' | 'amount' | 'pay' | 'done' | 'finished';

export function TicketMachineStep({ step, ctx }: { step: Of<'ticketMachine'>; ctx: StepCtx }) {
  const [state, setState] = useState<TmState>('jp');
  const [inserted, setInserted] = useState(0);
  const [fb, setFb] = useState<FeedbackState | null>(null);
  const ok = (content: FeedbackState['content']) => setFb({ kind: 'ok', content });
  const bad = (content: FeedbackState['content'], mistake = true) => {
    if (mistake) ctx.mistake();
    setFb({ kind: 'bad', content });
  };
  const change = inserted - step.amount;
  const newBalance = step.balance + step.amount;

  const menuAction = (a: 'ticket' | 'charge' | 'pass' | 'receipt') => {
    const jp = state === 'jp';
    if (a === 'charge') {
      ok(jp ? <>Impressive, you spotted <b>チャージ</b> (charge) without switching to English!</> : <>Right: "Charge" adds money to an IC card.</>);
      setState('insert');
    } else if (a === 'ticket') bad(<><b>{jp ? 'きっぷ (kippu)' : 'Tickets'}</b> buys a single paper ticket. You want to add money to your card.</>);
    else if (a === 'pass') bad(<><b>定期券 (teiki-ken)</b> is a commuter pass for locals. Look for charge.</>);
    else bad(<><b>領収書</b> prints a receipt. Not what you need yet.</>);
  };

  const chooseAmount = (amt: number) => {
    if (amt === step.amount) { setState('pay'); ok('Now pay. Insert bills on the right.'); }
    else bad(<>Your task is to charge <b>{yen(step.amount)}</b>, not {yen(amt)}.</>);
  };

  const insertCard = () => {
    if (state === 'insert') { setState('amount'); ok('Card read. The screen shows your balance.'); }
    else if (state === 'jp' || state === 'en') bad('Choose what you want on the screen first. The machine will ask for your card.', false);
  };

  const insertBill = (v: number) => {
    if (state !== 'pay') { bad('Choose what you want first. Money goes in last.', false); return; }
    const total = inserted + v;
    setInserted(total);
    if (total >= step.amount) { setState('done'); ok('Payment received. Take your card and change from the tray.'); }
  };

  const take = () => {
    setState('finished');
    ok(<><strong>Done!</strong> Your card now holds {yen(newBalance)}. Always grab your card <i>and</i> change, because machines beep loudly if you forget.</>);
    ctx.done();
  };

  const en = state !== 'jp';
  let screen;
  switch (state) {
    case 'jp':
    case 'en':
      screen = (
        <>
          <div class="tm-top">
            <span>{en ? 'Please select' : 'ご希望のボタンを押してください'}</span>
            <button class="tm-lang" onClick={() => { setState(en ? 'jp' : 'en'); if (!en) ok(<>Good: nearly every machine has an <b>English</b> button.</>); }}>{en ? '日本語' : 'English'}</button>
          </div>
          <div class="tm-grid">
            <button class="tm-btn" onClick={() => menuAction('ticket')}>{en ? 'Tickets' : 'きっぷ'}</button>
            <button class="tm-btn green" onClick={() => menuAction('charge')}>{en ? <>Charge<small>Suica / PASMO</small></> : 'チャージ'}</button>
            <button class="tm-btn" onClick={() => menuAction('pass')}>{en ? 'Commuter Pass' : '定期券'}</button>
            <button class="tm-btn" onClick={() => menuAction('receipt')}>{en ? 'Receipt' : '領収書'}</button>
          </div>
        </>
      );
      break;
    case 'insert':
      screen = (
        <>
          <div class="tm-msg"><div class="tm-big">Please insert your IC card</div><div>カードを入れてください</div><div class="tm-arrow">→</div></div>
          <button class="tm-cancel" onClick={() => setState('en')}>Cancel</button>
        </>
      );
      break;
    case 'amount':
      screen = (
        <>
          <div class="tm-top"><span>Balance <b>{yen(step.balance)}</b></span><span>Select amount</span></div>
          <div class="tm-grid amounts">
            {[1000, 2000, 3000, 5000, 10000].map((a) => <button key={a} class="tm-btn" onClick={() => chooseAmount(a)}>{yen(a)}</button>)}
            <button class="tm-btn ghost" onClick={() => setState('en')}>Cancel</button>
          </div>
        </>
      );
      break;
    case 'pay':
      screen = (
        <div class="tm-msg">
          <div>Charge amount</div>
          <div class="tm-big">{yen(step.amount)}</div>
          <div class="tm-row"><span>Inserted</span><b>{yen(inserted)}</b></div>
          <div class="tm-row"><span>Remaining</span><b>{yen(Math.max(0, step.amount - inserted))}</b></div>
          <div class="tm-sub">Please insert money · お金を入れてください</div>
        </div>
      );
      break;
    case 'done':
      screen = (
        <div class="tm-msg ok">
          <div class="tm-big">Charge complete ✓</div>
          <div class="tm-row"><span>New balance</span><b>{yen(newBalance)}</b></div>
          {change > 0 && <div class="tm-row"><span>Change</span><b>{yen(change)}</b></div>}
          <div class="tm-sub">Please take your card{change > 0 ? ' and change' : ''}.</div>
        </div>
      );
      break;
    case 'finished':
      screen = <div class="tm-msg"><div class="tm-big">ありがとうございました</div><div>Thank you</div></div>;
  }

  return (
    <>
      <TaskBar task={step.task} />
      <div class="tm">
        <div class="tm-head"><span>JR</span> きっぷうりば · Ticket machine</div>
        <div class="tm-body">
          <div class="tm-screen" aria-live="polite">{screen}</div>
          <div class="tm-side">
            <div class="tm-label">IC card / カード</div>
            <button class={`tm-cardslot${state === 'insert' ? ' glow' : ''}`} aria-label="Insert IC card" onClick={insertCard}>
              <span class="ic-card"><b>Suica</b><small>IC</small></span>
            </button>
            <div class="tm-label">Bills / 紙幣</div>
            <div class="tm-bills">
              {[1000, 5000, 10000].map((v) => <button key={v} class={`tm-bill${state === 'pay' ? ' glow' : ''}`} onClick={() => insertBill(v)}>{yen(v)}</button>)}
            </div>
            <div class="tm-label">Tray / 取出口</div>
            <div class="tm-tray">
              {state === 'done' && (
                <button class="tm-take" onClick={take}>
                  <span class="ic-card sm"><b>Suica</b></span>
                  {change > 0 && <span class="cash">{yen(change)}</span>}
                  <span>Take</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <Feedback state={fb} />
    </>
  );
}

// ---------- ticket gate ----------
export function GateStep({ step, ctx }: { step: Of<'gate'>; ctx: StepCtx }) {
  const [passed, setPassed] = useState(false);
  const [display, setDisplay] = useState<number | null>(null);
  const [fb, setFb] = useState<FeedbackState | null>(null);

  useEffect(() => {
    if (!passed) return;
    const t = setTimeout(() => setDisplay(step.balance - step.fare), 1600);
    return () => clearTimeout(t);
  }, [passed]);

  const tapMine = () => {
    if (passed) return;
    setPassed(true);
    setDisplay(step.balance);
    setFb({ kind: 'ok', content: <><strong>Pi!</strong> The gate opens. Tap and keep walking at a normal pace, no need to stop. Your fare (here {yen(step.fare)}) is deducted when you <i>exit</i> at your destination.</> });
    ctx.done();
  };
  const wrong = (content: FeedbackState['content']) => {
    if (passed) return;
    ctx.mistake();
    setFb({ kind: 'bad', content });
  };
  const slot = () => wrong(<>That slot is for <b>paper tickets</b>. IC cards go on the round blue reader on top.</>);

  return (
    <>
      <TaskBar task={step.task} />
      <div class={`gate-scene${passed ? ' open' : ''}`}>
        <div class="gate-signs"><span class="gs ok">IC ← 入場</span><span class="gs">→</span></div>
        <div class="gates">
          <div class="gate-cab">
            <button class="gate-reader decoy" aria-label="Reader on the left cabinet" onClick={() => wrong(<>That reader belongs to the lane on your <b>left</b>. Your reader is always on your <b>right</b>-hand side.</>)}><span>IC</span></button>
            <div class="gate-slot-wrap"><button class="gate-slot" aria-label="Ticket slot" onClick={slot} /></div>
          </div>
          <div class="gate-lane"><div class="flaps"><span /><span /></div><div class="walker">🚶</div></div>
          <div class="gate-cab">
            <button class="gate-reader mine" aria-label="Reader on the right cabinet" onClick={tapMine}><span>IC</span></button>
            <div class="gate-display">{display === null ? '- -' : <><small>残額 balance</small>{yen(display)}</>}</div>
            <div class="gate-slot-wrap"><button class="gate-slot" aria-label="Ticket slot" onClick={slot} /></div>
          </div>
        </div>
        <div class="gate-floor" />
      </div>
      <p class="hint center">You're walking into the middle lane. Where do you tap your card?</p>
      <Feedback state={fb} />
    </>
  );
}

// ---------- restaurant ticket machine ----------
const MENU = [
  { id: 'shoyu', jp: '醤油ラーメン', en: 'Shōyu ramen', p: 950, e: '🍜' },
  { id: 'miso', jp: '味噌ラーメン', en: 'Miso ramen', p: 1000, e: '🍜' },
  { id: 'tonkotsu', jp: '豚骨ラーメン', en: 'Tonkotsu ramen', p: 1050, e: '🍜' },
  { id: 'egg', jp: '味玉', en: 'Seasoned egg', p: 150, e: '🥚' },
  { id: 'gyoza', jp: '餃子', en: 'Gyōza', p: 400, e: '🥟' },
  { id: 'rice', jp: 'ライス', en: 'Rice', p: 200, e: '🍚' },
  { id: 'beer', jp: 'ビール', en: 'Beer', p: 600, e: '🍺' },
  { id: 'kaedama', jp: '替玉', en: 'Extra noodles', p: 150, e: '➕' },
] as const;
type MenuItem = (typeof MENU)[number];
const NEED: MenuItem['id'][] = ['shoyu', 'egg'];

export function FoodTicketStep({ step, ctx }: { step: Of<'foodTicket'>; ctx: StepCtx }) {
  const [credit, setCredit] = useState(0);
  const [tickets, setTickets] = useState<{ item: MenuItem; ok: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  const [fb, setFb] = useState<FeedbackState | null>(null);
  const bought = tickets.filter((t) => t.ok).map((t) => t.item.id);

  const press = (m: MenuItem) => {
    if (finished) return;
    if (credit < m.p) { setFb({ kind: 'bad', content: 'Insert money first. The button lights up when you have enough credit.' }); return; }
    const wanted = NEED.includes(m.id) && !bought.includes(m.id);
    if (!wanted) ctx.mistake();
    setCredit(credit - m.p);
    setTickets([...tickets, { item: m, ok: wanted }]);
    if (!wanted) setFb({ kind: 'bad', content: <>Oops, <b>{m.en}</b> wasn't on your order. In real life, show the ticket to staff and say "Sumimasen, machigaemashita" (sorry, I made a mistake).</> });
    else if (bought.length + 1 === NEED.length) setFb({ kind: 'ok', content: <>Both tickets printed. Now collect your change with the <b>おつり</b> lever.</> });
    else setFb({ kind: 'ok', content: `Got the ${m.en}. What else was on your order?` });
  };

  const collectChange = () => {
    if (finished) return;
    if (bought.length < NEED.length) {
      if (credit) { setFb({ kind: 'bad', content: `Returned ${yen(credit)}, but you haven't finished ordering yet.` }); setCredit(0); }
      else setFb({ kind: 'bad', content: 'Nothing to return yet. Insert money and pick your items.' });
      return;
    }
    setFinished(true);
    setFb({ kind: 'ok', content: <><strong>Itadakimasu!</strong> {credit ? `${yen(credit)} change collected. ` : ''}Hand your tickets to the staff (or leave them on the counter), and they'll start cooking. You may be asked about noodle firmness: <i>katame</i> = firm, <i>futsū</i> = normal.</> });
    setCredit(0);
    ctx.done();
  };

  return (
    <>
      <TaskBar task={step.task} />
      <div class="ft">
        <div class="ft-machine">
          <div class="ft-head">食券 <small>Meal tickets</small></div>
          <div class="ft-grid">
            {MENU.map((m) => (
              <button key={m.id} class={`ft-btn${credit >= m.p ? ' lit' : ''}`} onClick={() => press(m)}>
                <span class="ft-e">{m.e}</span><span class="ft-jp">{m.jp}</span><span class="ft-en">{m.en}</span><span class="ft-p">{yen(m.p)}</span>
              </button>
            ))}
          </div>
          <div class="ft-bottom">
            <div class="ft-credit"><small>投入金額 Credit</small><b>{yen(credit)}</b></div>
            <div class="ft-money">
              {[1000, 500, 100].map((v) => (
                <button key={v} class={`ft-coin${v === 1000 ? ' bill' : ''}`} onClick={() => !finished && setCredit(credit + v)}>{yen(v)}</button>
              ))}
            </div>
            <button class="ft-change" onClick={collectChange}>おつり<small>Change</small></button>
          </div>
        </div>
        <div class="ft-tickets">
          <div class="tm-label">Your tickets</div>
          <div class="ft-out">
            {tickets.map((t, i) => <div key={i} class={`ticket${t.ok ? '' : ' void'}`}><span>{t.item.jp}</span><small>{t.item.en}</small></div>)}
          </div>
        </div>
      </div>
      <p class="hint">Real machines light up a button only once you've inserted enough money.</p>
      <Feedback state={fb} />
    </>
  );
}
