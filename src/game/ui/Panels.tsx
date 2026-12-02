import { useState } from 'preact/hooks';
import type { EtiquetteCheck } from '../types';
import { learnPhrase, manners, pay, save, say, setFlag, update, type Item } from '../state';
import { KONBINI_SHELVES, PHRASES } from '../missions/tokyoArrival';

const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;

function Shell({ title, sub, tone = 'dark', onClose, children }: { title: string; sub?: string; tone?: 'dark' | 'light' | 'kiosk'; onClose: () => void; children: preact.ComponentChildren }) {
  return (
    <div class="g-modal" role="dialog" aria-label={title}>
      <div class={`g-card g-${tone}`}>
        <header class="g-head">
          <div><b>{title}</b>{sub && <small>{sub}</small>}</div>
          <button class="g-x" aria-label="Close" onClick={onClose}>✕</button>
        </header>
        <div class="g-body">{children}</div>
      </div>
    </div>
  );
}

function Choices({ options, onPick }: { options: { t: string; sub?: string; disabled?: boolean }[]; onPick: (i: number) => void }) {
  return <div class="g-choices">{options.map((o, i) => <button key={i} class="g-choice" disabled={o.disabled} onClick={() => onPick(i)}><span>{o.t}</span>{o.sub && <small>{o.sub}</small>}</button>)}</div>;
}

// ---------------------------------------------------------------- ATM

export function AtmPanel({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [pin, setPin] = useState('');
  const [amount, setAmount] = useState(0);
  const [cardOut, setCardOut] = useState(false);
  const FEE = 220;
  const s = save.value!;
  const screen = (() => {
    switch (step) {
      case 0: return <><p class="g-screen-t">ようこそ · Welcome</p><p>Choose your language.</p><Choices options={[{ t: 'English' }, { t: '日本語' }, { t: '中文' }, { t: '한국어' }]} onPick={() => setStep(1)} /></>;
      case 1: return <><p class="g-screen-t">Insert your card</p><p>Overseas Visa, Mastercard, UnionPay, JCB and Amex cards work at 7 Bank ATMs.</p><Choices options={[{ t: 'Insert card', sub: 'Debit card' }]} onPick={() => setStep(2)} /></>;
      case 2: return (
        <>
          <p class="g-screen-t">Enter your PIN</p>
          <div class="g-pin">{[0, 1, 2, 3].map((i) => <i key={i} class={pin.length > i ? 'on' : ''} />)}</div>
          <div class="g-keypad">{[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'OK'].map((k) => (
            <button key={String(k)} onClick={() => {
              if (k === '⌫') setPin(pin.slice(0, -1));
              else if (k === 'OK') { if (pin.length === 4) setStep(3); }
              else if (pin.length < 4) setPin(pin + k);
            }}>{k}</button>
          ))}</div>
          <small class="muted">Any four digits work here. Shield the keypad with your hand.</small>
        </>
      );
      case 3: return <><p class="g-screen-t">Select a transaction</p><Choices options={[{ t: 'Withdrawal', sub: 'お引き出し' }, { t: 'Balance inquiry', sub: '残高照会' }]} onPick={(i) => (i === 0 ? setStep(4) : say('Balance: about ' + yen(s.wallet.card) + ' available.', 'info'))} /></>;
      case 4: return <><p class="g-screen-t">How much?</p><p>Many restaurants and small shops take cash only. ¥20,000 to ¥30,000 is a comfortable start.</p><Choices options={[10_000, 20_000, 30_000, 50_000].map((a) => ({ t: yen(a), disabled: a + FEE > s.wallet.card }))} onPick={(i) => { setAmount([10_000, 20_000, 30_000, 50_000][i]); setStep(5); }} /></>;
      case 5: return <><p class="g-screen-t">Fee notice</p><p>This ATM charges <b>{yen(FEE)}</b>. Your bank may add its own foreign transaction fee.</p><Choices options={[{ t: 'Accept and continue' }, { t: 'Cancel' }]} onPick={(i) => (i === 0 ? setStep(6) : onClose())} /></>;
      default: return (
        <>
          <p class="g-screen-t">{cardOut ? 'Please take your cash' : 'Please take your card'}</p>
          {!cardOut
            ? <Choices options={[{ t: 'Take your card', sub: 'カードをお取りください' }, { t: 'Wait for the cash first' }]} onPick={(i) => {
                if (i === 1) { say('The card comes out first. Forgetting it in the ATM is the most common mistake: take it now.', 'bad'); return; }
                setCardOut(true);
              }} />
            : <Choices options={[{ t: `Take ${yen(amount)}` }]} onPick={() => {
                update((x) => ({ ...x, wallet: { ...x.wallet, cash: x.wallet.cash + amount, card: x.wallet.card - amount - FEE } }));
                setFlag('cash');
                say(`You have ${yen(save.value!.wallet.cash)} in cash.`, 'good');
                onClose();
              }} />}
        </>
      );
    }
  })();
  return <Shell title="7 Bank ATM" sub="セブン銀行" tone="kiosk" onClose={onClose}><div class="g-screen">{screen}</div></Shell>;
}

// ---------------------------------------------------------------- Ticket machine

export function TicketPanel({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<'lang' | 'menu' | 'buy' | 'pay' | 'charge' | 'fare'>('lang');
  const [amount, setAmount] = useState(0);
  const s = save.value!;
  const DEPOSIT = 500;
  const issue = (amt: number) => {
    if (s.wallet.cash < amt) { say('This machine takes cash only, and you don\'t have enough. Get yen from the ATM first.', 'bad'); return; }
    pay(amt, 'cash');
    update((x) => ({ ...x, spent: x.spent - amt, wallet: { ...x.wallet, ic: { owned: true, name: 'PASMO', balance: amt - DEPOSIT } } }));
    setFlag('ic');
    say(`PASMO issued with ${yen(amt - DEPOSIT)} to ride (plus a ${yen(DEPOSIT)} refundable deposit).`, 'good');
    onClose();
  };
  const body = (() => {
    switch (step) {
      case 'lang': return <><p class="g-screen-t">きっぷ · Tickets</p><p>Touch "English" at the top right of the screen.</p><Choices options={[{ t: 'English' }, { t: '日本語' }]} onPick={() => setStep('menu')} /></>;
      case 'menu': return <><p class="g-screen-t">What would you like?</p><Choices options={[{ t: 'Buy a ticket', sub: 'きっぷ' }, { t: 'New IC card (PASMO)', sub: 'PASMO 新規購入' }, { t: 'Charge an IC card', sub: 'チャージ', disabled: !s.wallet.ic.owned }, { t: 'Check the fare to Shinjuku' }]} onPick={(i) => setStep((['buy', 'pay', 'charge', 'fare'] as const)[i])} /></>;
      case 'fare': return <><p class="g-screen-t">Haneda T3 → Shinjuku</p><p>Keikyu to Shinagawa, then the JR Yamanote Line. About <b>¥540</b> with an IC card (paper tickets cost slightly more, and you'd buy two). An IC card covers both companies with one tap.</p><Choices options={[{ t: 'Back' }]} onPick={() => setStep('menu')} /></>;
      case 'buy': return <><p class="g-screen-t">Paper ticket</p><p>Paper tickets only cover one company: you'd need another ticket at Shinagawa. An IC card is simpler.</p><Choices options={[{ t: 'Get an IC card instead' }, { t: 'Back' }]} onPick={(i) => setStep(i === 0 ? 'pay' : 'menu')} /></>;
      case 'pay': return <><p class="g-screen-t">New PASMO</p><p>Includes a {yen(DEPOSIT)} deposit, refunded when you return the card. Cash only. You have <b>{yen(s.wallet.cash)}</b>.</p><Choices options={[1000, 2000, 3000, 5000].map((a) => ({ t: yen(a), sub: `${yen(a - DEPOSIT)} to ride`, disabled: a > s.wallet.cash }))} onPick={(i) => { const a = [1000, 2000, 3000, 5000][i]; setAmount(a); issue(a); }} />{s.wallet.cash < 1000 && <p class="g-warn">You need cash. The ATM is in the arrivals hall.</p>}</>;
      case 'charge': return <><p class="g-screen-t">Charge</p><Choices options={[1000, 2000, 3000].map((a) => ({ t: yen(a), disabled: a > s.wallet.cash }))} onPick={(i) => { const a = [1000, 2000, 3000][i]; pay(a, 'cash'); update((x) => ({ ...x, spent: x.spent - a, wallet: { ...x.wallet, ic: { ...x.wallet.ic, balance: x.wallet.ic.balance + a } } })); say(`Charged ${yen(a)}.`, 'good'); onClose(); }} /></>;
    }
  })();
  void amount;
  return <Shell title="Ticket machine" sub="京急線 · Keikyu Line" tone="kiosk" onClose={onClose}><div class="g-screen">{body}</div></Shell>;
}

// ---------------------------------------------------------------- Convenience store

export function ShelfPanel({ shelf, onClose }: { shelf: string; onClose: () => void }) {
  const items = KONBINI_SHELVES[shelf] ?? [];
  const bag = save.value!.bag;
  const add = (it: Item) => update((x) => ({ ...x, bag: [...x.bag, it] }));
  return (
    <Shell title="Shelf" sub="Tap to add to your basket" tone="light" onClose={onClose}>
      <div class="g-items">{items.map((it) => (
        <button key={it.id} class="g-item" onClick={() => add(it)}>
          <b>{it.name}</b><span class="jp">{it.nameLocal}</span><em>{yen(it.price)}</em>
        </button>
      ))}</div>
      <p class="g-basket">Basket: {bag.length ? bag.map((b) => b.name).join(', ') : 'empty'} {bag.length > 0 && <b>{yen(bag.reduce((a, b) => a + b.price, 0))}</b>}</p>
    </Shell>
  );
}

interface Line { who: 'clerk' | 'you' | 'note'; jp?: string; text: string }

export function CounterPanel({ onClose }: { onClose: () => void }) {
  const s = save.value!;
  const total = s.bag.reduce((a, b) => a + b.price, 0);
  const heat = s.bag.some((b) => b.heat || b.id.startsWith('onigiri'));
  const [stage, setStage] = useState(0);
  const [log, setLog] = useState<Line[]>([{ who: 'clerk', jp: 'いらっしゃいませ！', text: 'Irasshaimase! (Welcome!)' }]);
  const [bagFee, setBagFee] = useState(0);
  const push = (...l: Line[]) => setLog((x) => [...x, ...l]);
  const stages: { prompt: string; options: { t: string; sub?: string; ok?: boolean; then: () => boolean | void }[] }[] = [
    {
      prompt: 'The clerk greets you as you put your items down.',
      options: [
        { t: '(Smile and nod)', ok: true, then: () => { push({ who: 'note', text: 'Nice. "Irasshaimase" is a greeting to customers; you don\'t say it back.' }); manners(1); } },
        { t: '"Irasshaimase!"', then: () => push({ who: 'note', text: 'The clerk smiles. "Irasshaimase" is only said by staff; a nod is enough.' }) },
      ],
    },
    ...(heat ? [{
      prompt: 'Atatamemasu ka? (Shall I heat it up?)',
      options: [
        { t: 'Hai, onegaishimasu', sub: 'Yes please', ok: true, then: () => { push({ who: 'you', jp: 'はい、お願いします', text: 'Yes please.' }); learnPhrase('onegai'); learnPhrase('atatame'); } },
        { t: 'Daijōbu desu', sub: 'No thanks', ok: true, then: () => { push({ who: 'you', jp: '大丈夫です', text: 'No thanks.' }); learnPhrase('daijobu'); learnPhrase('atatame'); } },
      ],
    }] : []),
    {
      prompt: 'Fukuro irimasu ka? (Do you need a bag? Bags cost a few yen.)',
      options: [
        { t: 'Daijōbu desu', sub: 'No thanks', ok: true, then: () => { push({ who: 'you', jp: '大丈夫です', text: 'No thanks, I\'m fine.' }); learnPhrase('daijobu'); learnPhrase('fukuro'); } },
        { t: 'Hai, onegaishimasu', sub: 'Yes please (+¥5)', ok: true, then: () => { push({ who: 'you', jp: 'はい、お願いします', text: 'Yes please.' }); setBagFee(5); learnPhrase('onegai'); learnPhrase('fukuro'); } },
      ],
    },
    {
      prompt: `That's ${yen(total + bagFee)}. How will you pay?`,
      options: [
        { t: 'Tap my IC card on the reader', sub: `PASMO: ${yen(s.wallet.ic.balance)}`, ok: s.wallet.ic.balance >= total + bagFee, then: () => {
          if (s.wallet.ic.balance < total + bagFee) { push({ who: 'note', text: 'Not enough on your IC card. Pay with cash, or charge it at a station machine.' }); return false; }
          pay(total + bagFee, 'ic'); push({ who: 'note', text: `Piko! Paid ${yen(total + bagFee)} with your IC card.` });
        } },
        { t: 'Put the cash on the tray', sub: `Cash: ${yen(s.wallet.cash)}`, ok: true, then: () => { pay(total + bagFee, 'cash'); manners(1); push({ who: 'note', text: 'Right: in Japan you place money on the small tray, not in the clerk\'s hand.' }); } },
        { t: 'Hand the cash to the clerk', then: () => { pay(total + bagFee, 'cash'); push({ who: 'note', text: 'The clerk gestures to the tray. Put money on the tray next time.' }); } },
      ],
    },
    {
      prompt: 'Arigatō gozaimashita! (Thank you very much!)',
      options: [
        { t: 'Arigatō gozaimasu', sub: 'Thank you', ok: true, then: () => { push({ who: 'you', jp: 'ありがとうございます', text: 'Thank you.' }); learnPhrase('arigato'); manners(1); } },
        { t: '(Leave without a word)', then: () => push({ who: 'note', text: 'Fine, but a quick "arigatō gozaimasu" goes a long way.' }) },
      ],
    },
  ];
  const cur = stages[stage];
  const finish = () => {
    update((x) => ({ ...x, bag: [] }));
    setFlag('bought');
    say('Lunch sorted. Enjoy your onigiri!', 'good');
    onClose();
  };
  return (
    <Shell title="Register" sub="レジ" tone="light" onClose={onClose}>
      <div class="g-chat">{log.map((l, i) => <p key={i} class={`g-line ${l.who}`}>{l.jp && <span class="jp">{l.jp}</span>}{l.text}</p>)}</div>
      {cur ? <>
        <p class="g-ask">{cur.prompt}</p>
        <Choices options={cur.options} onPick={(i) => { if (cur.options[i].then() !== false) setStage(stage + 1); }} />
      </> : <Choices options={[{ t: 'Take your lunch and go' }]} onPick={finish} />}
    </Shell>
  );
}

// ---------------------------------------------------------------- Information desk

export function InfoPanel({ onClose }: { onClose: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <Shell title="Information" sub="案内所" tone="light" onClose={onClose}>
      {!asked ? <>
        <p class="g-ask">Start politely, then ask. Which do you say?</p>
        <Choices options={[{ t: 'Sumimasen, eki wa doko desu ka?', sub: 'Excuse me, where is the station?' }, { t: 'Hey! Trains?' }]} onPick={(i) => {
          learnPhrase('sumimasen'); learnPhrase('doko');
          if (i === 0) manners(1);
          setAsked(true);
        }} />
      </> : <>
        <p class="g-line clerk"><span class="jp">電車はあちらです。動く歩道を通ってください。</span>The trains are that way: go through the moving walkway, then the ticket machines are on your left.</p>
        <p class="g-line note">Useful pattern: <b>Sumimasen, [place] wa doko desu ka?</b> "Excuse me, where is [place]?"</p>
        <Choices options={[{ t: 'Arigatō gozaimasu!' }]} onPick={() => { learnPhrase('arigato'); onClose(); }} />
      </>}
    </Shell>
  );
}

// ---------------------------------------------------------------- Etiquette question

export function QuizPanel({ check, onDone }: { check: EtiquetteCheck; onDone: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const o = pick !== null ? check.options[pick] : null;
  return (
    <Shell title="Etiquette check" sub="マナー" tone="light" onClose={() => (pick !== null ? onDone() : null)}>
      <p class="g-ask">{check.q}</p>
      {o ? <>
        <p class={`g-feedback ${o.ok ? 'ok' : 'no'}`}>{o.ok ? 'Good manners! ' : ''}{o.f}</p>
        <Choices options={[{ t: 'Continue' }]} onPick={onDone} />
      </> : <Choices options={check.options} onPick={(i) => { setPick(i); if (check.options[i].ok) manners(2); }} />}
    </Shell>
  );
}

export { PHRASES };
