// How far each client has come: progress toward the goal weight and the changes
// between their first and latest check-in. Used by the progress board and the overview.

import type { ClientRow } from './coach';

export type WeighInLite = { date: string; kg: number; bf: number | null; waist: number | null };

export type GoalProgress = {
  /** 0 to 1 of the way from the start weight to the goal weight, or null without a goal */
  pct: number | null;
  start: number | null;
  now: number | null;
  goal: number | null;
  /** kg since the start (negative = lost) */
  kg: number | null;
  /** body fat points since the first check-in */
  bf: number | null;
  /** waist cm since the first check-in */
  waist: number | null;
  /** weights for the sparkline, oldest first */
  line: number[];
  /** the client is moving the wrong way (gaining on a fat-loss goal, or losing on a muscle goal) */
  wrongWay: boolean;
};

const r1 = (v: number) => Math.round(v * 10) / 10;

export function goalProgress(r: ClientRow, w: WeighInLite[] | undefined): GoalProgress {
  const list = w ?? [];
  const start = r.start_weight_kg ?? list[0]?.kg ?? null;
  const now = list.length ? list[list.length - 1].kg : r.last_weight;
  const goal = r.goal_weight_kg;
  let pct: number | null = null;
  if (start != null && now != null && goal != null && Math.abs(start - goal) >= 0.5) pct = Math.max(0, Math.min(1, (start - now) / (start - goal)));
  const first = list[0];
  const last = list[list.length - 1];
  const kg = start != null && now != null ? r1(now - start) : null;
  const wrongWay = kg != null && goal != null && start != null && Math.abs(kg) >= 0.5 && Math.sign(kg) !== Math.sign(goal - start);
  return {
    pct,
    start,
    now,
    goal,
    kg,
    bf: first?.bf != null && last?.bf != null && list.length > 1 ? r1(last.bf - first.bf) : null,
    waist: first?.waist != null && last?.waist != null && list.length > 1 ? r1(last.waist - first.waist) : null,
    line: list.length ? (start != null && Math.abs(list[0].kg - start) > 0.05 ? [start, ...list.map((x) => x.kg)] : list.map((x) => x.kg)) : start != null && now != null ? [start, now] : [],
    wrongWay,
  };
}
