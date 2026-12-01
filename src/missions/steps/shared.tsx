import type { ComponentChildren } from 'preact';

export const yen = (n: number) => `¥${Math.round(n).toLocaleString('en-US')}`;

export type FeedbackKind = 'ok' | 'bad' | 'hint';
export interface FeedbackState { kind: FeedbackKind; content: ComponentChildren }

export function Feedback({ state }: { state: FeedbackState | null }) {
  return (
    <div class={`feedback${state ? ` ${state.kind}` : ''}`} aria-live="polite">
      {state?.content}
    </div>
  );
}

/** Renders trusted, authored mission HTML (task text with <b>, scene markup). */
export function Html({ html, as: Tag = 'span', class: cls }: { html: string; as?: 'span' | 'div'; class?: string }) {
  return <Tag class={cls} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function TaskBar({ task }: { task: string }) {
  return (
    <div class="task-bar">
      <span class="task-tag">Task</span>
      <Html html={task} />
    </div>
  );
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
