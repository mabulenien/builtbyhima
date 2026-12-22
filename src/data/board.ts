// The coach's "To do" list and "What happened" (owner, Dec 22: nothing may be missed).
// Every kind of job is listed here once. A job with nobody in it is shown as checked and clear,
// so an empty list means "looked at everything", not "forgot to look".

import type { IconName } from '../components/Icon';
import type { CoachKey } from '../i18n/coach';
import { ClientRow, daysSince, Flag, flags, pkg, Watch, ymd } from './coach';
import { paidForCurrent, Payment } from './money';
import { selfPlan, type SelfPerson } from './self';

export type Invite = { email: string; kind: 'hima' | 'self'; created_at: string };
export type FeedItem = {
  at: string;
  kind: 'join' | 'checkin' | 'msg' | 'workout' | 'pay' | 'sub' | 'cancel' | 'refund' | 'inbody' | 'slip' | 'post';
  id: string | null;
  name: string | null;
  coached: boolean | null;
  n: number | null;
  txt: string | null;
  amount: number | null;
  cur: string | null;
};
export type Board = { watch: Watch[]; invites: Invite[]; errors: { n: number; people: number; last: string | null }; feed: FeedItem[] };
export const NO_BOARD: Board = { watch: [], invites: [], errors: { n: 0, people: 0, last: null }, feed: [] };

export type JobItem = {
  key: string;
  uid?: string;
  title: string;
  /** why: a client's flag, or a text of its own */
  flag?: Flag;
  text?: { key: CoachKey; n?: number; d?: string };
  go: string;
  /** a message that may need no answer: the coach can clear it */
  clear?: ClientRow;
};
export type Job = { id: string; group: 'answer' | 'slipping' | 'money' | 'know'; icon: IconName; label: CoachKey; items: JobItem[] };

/** Days a "Coach yourself" person who stopped stays on the list. */
const SELF_RECENT = 7;
/** An invite not used after this many days is worth a message. */
const INVITE_DAYS = 1;

/** Today is this client's check-in day (0 = Saturday in the app) and no check-in came in the last 5 days. */
export function dueToday(r: ClientRow) {
  const p = pkg(r);
  if (!r.onboarded || r.checkin_day == null || (p.state !== 'active' && p.state !== 'ending')) return false;
  if ((new Date().getDay() + 1) % 7 !== r.checkin_day) return false;
  return !r.last_checkin || daysSince(r.last_checkin) >= 5;
}

export function jobs(a: { rows: ClientRow[]; pays: Record<string, Payment[]>; payments: Payment[]; board: Board; self: SelfPerson[]; reports: number }): Job[] {
  const flagged = a.rows.map((r) => ({ r, f: flags(r) }));
  const client = (r: ClientRow) => `/coach/client/${r.id}`;
  const by = (kinds: Flag['kind'][], go: (r: ClientRow) => string = client, clear = false): JobItem[] =>
    flagged.flatMap(({ r, f }) => {
      const flag = f.find((x) => kinds.includes(x.kind));
      return flag ? [{ key: r.id, uid: r.id, title: r.full_name, flag, go: go(r), ...(clear ? { clear: r } : {}) }] : [];
    });
  const chat = (r: ClientRow) => `/coach/chat/${r.id}`;
  const running = (r: ClientRow) => ['active', 'ending'].includes(pkg(r).state);
  const nameOf = (id: string) => a.rows.find((r) => r.id === id)?.full_name ?? '';

  const selfItems: JobItem[] = a.self.flatMap((p): JobItem[] => {
    const s = selfPlan(p);
    const base = { key: p.id, title: p.full_name || p.email || '', go: '/coach/clients?view=self' };
    if (!p.expires_at) return [];
    const left = -daysSince(p.expires_at);
    if (s.state === 'paid' && p.auto_renew === false) return [{ ...base, text: { key: 'jSelfStops', d: p.expires_at } }];
    if (s.state === 'trial' && p.auto_renew === false) return [{ ...base, text: { key: 'jSelfTrialStops', d: p.expires_at } }];
    if (s.state === 'trial' && left <= 2) return [{ ...base, text: { key: 'jSelfTrialEnds', d: p.expires_at } }];
    if (s.state === 'ended' && left <= 0 && -left <= SELF_RECENT) return [{ ...base, text: { key: 'jSelfEnded', d: p.expires_at } }];
    return [];
  });

  return [
    { id: 'plan', group: 'answer', icon: 'list', label: 'jPlan', items: by(['plan']) },
    { id: 'review', group: 'answer', icon: 'scale', label: 'jReview', items: by(['review']) },
    { id: 'unread', group: 'answer', icon: 'coach', label: 'jUnread', items: by(['unread'], chat) },
    { id: 'reply', group: 'answer', icon: 'send', label: 'jReply', items: by(['reply'], chat, true) },
    { id: 'reports', group: 'answer', icon: 'flag', label: 'jReports', items: a.reports ? [{ key: 'reports', title: '', text: { key: 'jReportsN', n: a.reports }, go: '/coach/reports' }] : [] },

    { id: 'late', group: 'slipping', icon: 'calendar', label: 'jLate', items: by(['late']) },
    { id: 'inactive', group: 'slipping', icon: 'train', label: 'jInactive', items: by(['inactive']) },
    { id: 'food', group: 'slipping', icon: 'food', label: 'jFood', items: by(['food']) },
    { id: 'quiet', group: 'slipping', icon: 'eyeOff', label: 'jQuiet', items: by(['quiet']) },
    { id: 'slip', group: 'slipping', icon: 'refresh', label: 'jSlip', items: by(['slip']) },
    { id: 'tough', group: 'slipping', icon: 'moon', label: 'jTough', items: by(['tough']) },

    { id: 'renew', group: 'money', icon: 'clock', label: 'jRenew', items: by(['ended', 'ending']) },
    {
      id: 'pending', group: 'money', icon: 'wallet', label: 'jPending',
      items: a.payments.filter((p) => p.status === 'pending').map((p) => ({ key: p.id, uid: p.client_id, title: nameOf(p.client_id), text: { key: 'jPendingD', d: p.paid_on }, go: `/coach/payment?edit=${p.id}` })),
    },
    {
      // a test purchase from TestFlight counts as recorded here: there is nothing to chase
      id: 'unpaid', group: 'money', icon: 'wallet', label: 'jUnpaid',
      items: a.rows
        .filter((r) => running(r) && !paidForCurrent(r, a.pays[r.id]) && !(a.pays[r.id] ?? []).some((p) => p.status === 'test' || p.status === 'pending'))
        .map((r) => ({ key: r.id, uid: r.id, title: r.full_name, text: { key: 'jUnpaidD' }, go: `/coach/payment?client=${r.id}` })),
    },
    {
      id: 'invites', group: 'money', icon: 'gift', label: 'jInvites',
      items: a.board.invites.filter((i) => daysSince(i.created_at) >= INVITE_DAYS).map((i) => ({ key: i.email, title: i.email, text: { key: 'jInviteD', d: i.created_at }, go: '/coach/activate' })),
    },
    { id: 'self', group: 'money', icon: 'users', label: 'jSelf', items: selfItems },

    { id: 'due', group: 'know', icon: 'calendar', label: 'jDue', items: a.rows.filter(dueToday).map((r) => ({ key: r.id, uid: r.id, title: r.full_name, text: { key: 'jDueD' }, go: chat(r) })) },
    { id: 'oldplan', group: 'know', icon: 'list', label: 'jOldPlan', items: by(['oldplan']) },
    { id: 'setup', group: 'know', icon: 'me', label: 'jSetup', items: by(['setup', 'new']) },
    { id: 'errors', group: 'know', icon: 'ban', label: 'jErrors', items: a.board.errors.n ? [{ key: 'errors', title: '', text: { key: 'jErrorsN', n: a.board.errors.people || 1 }, go: '' }] : [] },
  ];
}

// ---------- samples ----------
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();

export function demoBoard(rows: ClientRow[]): Board {
  const watch = rows.map((r, i): Watch => ({
    id: r.id,
    last_open: hoursAgo(i === 2 ? 24 * 6 : 1 + i * 2),
    meals_done: i === 12 ? 4 : 10,
    meals_planned: 12,
    meal_days: 3,
    waiting_since: i === 5 ? hoursAgo(30) : null,
    workout_at: hoursAgo(24 * (i === 8 ? 49 : 12)),
    meals_at: hoursAgo(24 * 12),
    energy: i === 4 ? 2 : 4,
    sleep: i === 4 ? 2 : 4,
    stress: 2,
    felt_on: r.last_checkin,
    push_on: i !== 6,
  }));
  const f = (h: number, kind: FeedItem['kind'], i: number, x: Partial<FeedItem> = {}): FeedItem => ({ at: hoursAgo(h), kind, id: rows[i]?.id ?? null, name: rows[i]?.full_name ?? null, coached: true, n: null, txt: null, amount: null, cur: null, ...x });
  return {
    watch,
    invites: [{ email: 'khaled@example.com', kind: 'hima', created_at: hoursAgo(24 * 4) }],
    errors: { n: 0, people: 0, last: null },
    feed: [
      f(0.4, 'msg', 0, { n: 2 }),
      f(1.2, 'checkin', 13, { n: 56.4 }),
      f(2.5, 'workout', 7, { n: 18 }),
      f(4, 'sub', 0, { id: 's1', name: 'Karim Adel', coached: false, txt: 'self.yearly', amount: 39.99, cur: 'USD' }),
      f(5, 'join', 0, { id: 's4', name: 'Mona Fathy', coached: false }),
      f(26, 'cancel', 0, { id: 's2', name: 'Lina Haddad', coached: false, txt: 'self' }),
      f(27, 'pay', 3, { txt: 'paid', amount: 3000, cur: 'EGP' }),
      f(29, 'workout', 1, { n: 21 }),
      f(31, 'inbody', 9, { n: 30.2 }),
      f(52, 'slip', 2, { txt: 'food' }),
      f(54, 'workout', 8, { n: 24 }),
      f(75, 'post', 9),
    ],
  };
}

/** The feed cut into days, newest first. */
export function byDay(feed: FeedItem[]) {
  const out: { day: string; items: FeedItem[] }[] = [];
  for (const x of feed) {
    const day = ymd(new Date(x.at));
    if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
    out[out.length - 1].items.push(x);
  }
  return out;
}
