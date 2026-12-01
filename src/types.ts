export type MissionId = string;

export interface ChoiceOption {
  t: string;
  ok?: boolean;
  f?: string;
}

export type Step =
  | { type: 'info'; title: string; art?: string; /** Trusted, authored HTML. */ body: string }
  | { type: 'choice'; q: string; scene?: string; options: ChoiceOption[] }
  | { type: 'sequence'; q: string; items: string[]; explain?: string }
  | { type: 'ticketMachine'; task: string; amount: number; balance: number }
  | { type: 'gate'; task: string; balance: number; fare: number }
  | { type: 'foodTicket'; task: string }
  | { type: 'station' };

export interface Mission {
  id: MissionId;
  title: string;
  short: string;
  icon: string;
  minutes: number;
  xp: number;
  color: string;
  place: string;
  steps: Step[];
}

/** Passed to every step component. */
export interface StepCtx {
  done: () => void;
  mistake: () => void;
}
