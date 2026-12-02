import type { Line } from '../sim/network';
import { cityId } from '../state/city';
import { progress } from '../state/progress';
import { href } from '../state/ui';
import type { Mission } from '../types';

import { cityPack } from '../state/city';

/** Money in the current city's currency (fares are stored in minor-free units: yen, or US cents for USD). */
export const yen = (n: number) => {
  const cur = cityPack.value?.meta.currency ?? 'JPY';
  if (cur === 'USD') return `$${(n / 100).toFixed(2)}`;
  if (cur === 'GBP') return `£${(n / 100).toFixed(2)}`;
  if (cur === 'KRW') return `₩${Math.round(n).toLocaleString('en-US')}`;
  return `¥${Math.round(n).toLocaleString('en-US')}`;
};
export const mins = (sec: number) => `${Math.max(1, Math.round(sec / 60))} min`;

export function LineBadge({ line, code }: { line: Line; code?: string }) {
  const light = /^#(F|E|D|C)/i.test(line.color) || ['#FFD400', '#9ACD32', '#B5B5AC', '#C1A470'].includes(line.color);
  return (
    <a class="line-badge" href={href('line', line.id)} style={{ '--c': line.color, '--fg': light ? '#1d2a2f' : '#fff' }} title={line.name}>
      <b>{line.badge ?? line.id.replace(/[a-z]+$/, '')}</b>{code && <span>{code.replace(/^[A-Z]+/, '')}</span>}
    </a>
  );
}

export function MissionCard({ mission: m, compact = false }: { mission: Mission; compact?: boolean }) {
  const result = progress.value.done[`${cityId.value}/${m.id}`];
  return (
    <a class={`mcard${compact ? ' compact' : ''}${result ? ' done' : ''}`} href={href('mission', m.id)} style={{ '--accent': m.color }}>
      <span class="mcard-icon" aria-hidden="true">{m.icon}</span>
      <span class="mcard-body">
        <b>{m.title}</b>
        {!compact && <span class="mcard-desc">{m.short}</span>}
        <span class="mcard-meta">
          {m.minutes} min · {m.xp} XP
          {result && <span class="mini-stars" aria-label={`${result.stars} stars`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</span>}
        </span>
      </span>
      <span class="mcard-go" aria-hidden="true">{result ? '✓' : '→'}</span>
    </a>
  );
}

export function Panel({ side = 'right', onClose, children, class: cls = '' }: { side?: 'left' | 'right'; onClose?: () => void; children: preact.ComponentChildren; class?: string }) {
  return (
    <aside class={`panel panel-${side} ${cls}`}>
      {onClose && <button class="icon-btn panel-close" aria-label="Close" onClick={onClose}>✕</button>}
      {children}
    </aside>
  );
}
