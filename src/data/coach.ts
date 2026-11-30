// The coach dashboard's rules, kept apart from the screens: what one client row holds,
// which clients need the coach today and why, and the package countdown.
// Also the sample clients the coach can switch on to see the dashboard filled in.

import type { CoachKey } from '../i18n/coach';
import type { PlanDay } from './plan';
import type { Meal } from './sample';

export type ClientRow = {
  id: string;
  full_name: string;
  email: string | null;
  sex: 'male' | 'female' | null;
  goal: 'fat' | 'muscle' | 'fit' | null;
  lang: 'en' | 'ar';
  checkin_day: number | null;
  height_cm: number | null;
  start_weight_kg: number | null;
  goal_weight_kg: number | null;
  package_name: string | null;
  package_weeks: number | null;
  package_start: string | null;
  onboarded: boolean;
  created_at: string;
  last_checkin: string | null;
  last_weight: number | null;
  last_body_fat: number | null;
  checkins: number;
  to_review: number;
  last_trained: string | null;
  trained_7d: number;
  planned_days: number | null;
  unread: number;
  last_message: string | null;
  last_message_at: string | null;
  last_from_client: boolean | null;
};

export type CoachCheckin = {
  id: string;
  checkin_date: string;
  weight_kg: number;
  waist_cm: number | null;
  neck_cm: number | null;
  hips_cm: number | null;
  body_fat_pct: number | null;
  energy: number | null;
  sleep: number | null;
  hunger: number | null;
  stress: number | null;
  note: string | null;
  photo_front: string | null;
  photo_side: string | null;
  photo_back: string | null;
  coach_reply: string | null;
  reviewed_at: string | null;
};

export type ClientDetail = {
  /** oldest first */
  checkins: CoachCheckin[];
  workout: { days: PlanDay[] } | null;
  meals: { kcal: number; protein: number; carbs: number; fat: number; water: number; meals: Meal[] } | null;
  notes: string;
};

export type ChatMsg = { id: string; client_id: string; sender_id: string; body: string; created_at: string; read_at: string | null; state?: 'sending' | 'failed'; kind?: 'text' | 'voice'; audio_path?: string | null; duration_ms?: number | null; /** a voice note still on this phone (being sent, or a sample) */ local_uri?: string };

const DAY = 86400000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const dateOf = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
/** Whole days from a date (YYYY-MM-DD or a timestamp) until today. */
export const daysSince = (s: string) => Math.floor((midnight(new Date()) - midnight(s.length > 10 ? new Date(s) : dateOf(s))) / DAY);
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type Pkg = { state: 'none' | 'active' | 'ending' | 'ended'; daysLeft: number; week: number; weeks: number; pct: number };

/** Where the client's package stands today. "ending" = 7 days or fewer left. */
export function pkg(r: Pick<ClientRow, 'package_weeks' | 'package_start'>): Pkg {
  if (!r.package_weeks || !r.package_start) return { state: 'none', daysLeft: 0, week: 0, weeks: 0, pct: 0 };
  const total = r.package_weeks * 7;
  const gone = Math.max(0, daysSince(r.package_start));
  const daysLeft = total - gone;
  const week = Math.min(r.package_weeks, Math.floor(gone / 7) + 1);
  return { state: daysLeft < 0 ? 'ended' : daysLeft <= 7 ? 'ending' : 'active', daysLeft: Math.max(0, daysLeft), week, weeks: r.package_weeks, pct: Math.min(1, gone / total) };
}

/** Share of the planned training days done in the last 7 days (0 to 1), or null with no plan. */
export const adherence = (r: ClientRow) => (r.planned_days ? Math.min(1, r.trained_7d / r.planned_days) : null);

export type Flag = {
  kind: 'review' | 'unread' | 'late' | 'inactive' | 'ended' | 'ending' | 'new' | 'setup';
  /** red = the client is slipping, lime = something to answer, soft = good to know */
  tone: 'red' | 'lime' | 'soft';
  text: CoachKey;
  n?: number;
};

/** Everything about one client that needs the coach, most urgent first. */
export function flags(r: ClientRow): Flag[] {
  const out: Flag[] = [];
  if (r.to_review > 0) out.push({ kind: 'review', tone: 'lime', text: r.to_review > 1 ? 'fReviewN' : 'fReview', n: r.to_review });
  if (r.unread > 0) out.push({ kind: 'unread', tone: 'lime', text: r.unread > 1 ? 'fUnreadN' : 'fUnread', n: r.unread });
  if (!r.onboarded) {
    out.push({ kind: 'setup', tone: 'soft', text: 'fSetup' });
    return out;
  }
  const p = pkg(r);
  if (p.state === 'ended') out.push({ kind: 'ended', tone: 'red', text: 'fEnded' });
  // a check-in is expected every 7 days; one day of grace before it counts as late
  const since = r.last_checkin ? daysSince(r.last_checkin) : daysSince(r.created_at);
  const late = since - 8;
  if (late >= 0 && p.state !== 'ended') {
    if (!r.last_checkin) out.push({ kind: 'late', tone: 'red', text: 'fNoCheckin' });
    else out.push({ kind: 'late', tone: 'red', text: late + 1 === 1 ? 'fLate1' : 'fLate', n: late + 1 });
  }
  // no logged workout for 4 days or more (only when the plan has training days)
  if (r.planned_days && p.state !== 'ended') {
    const idle = r.last_trained ? daysSince(r.last_trained) : daysSince(r.created_at);
    if (idle >= 4) out.push(r.last_trained ? { kind: 'inactive', tone: 'red', text: 'fInactive', n: idle } : { kind: 'inactive', tone: 'red', text: 'fNeverTrained' });
  }
  if (p.state === 'ending') out.push({ kind: 'ending', tone: 'soft', text: p.daysLeft === 0 ? 'fEndsToday' : p.daysLeft === 1 ? 'fEnding1' : 'fEnding', n: p.daysLeft });
  if (p.state === 'none') out.push({ kind: 'new', tone: 'soft', text: 'fNoPackage' });
  return out;
}

export type Status = 'attention' | 'todo' | 'ok';
export function status(f: Flag[]): Status {
  if (f.some((x) => x.tone === 'red')) return 'attention';
  if (f.some((x) => x.tone === 'lime')) return 'todo';
  return 'ok';
}

/** Order for the "Needs you" list: things to answer first, then slipping clients, then notes. */
const weight = (f: Flag) => ({ review: 0, unread: 1, late: 2, inactive: 3, ended: 4, ending: 5, new: 6, setup: 7 })[f.kind];
export function todo(rows: ClientRow[]): { row: ClientRow; flags: Flag[] }[] {
  return rows
    .map((row) => ({ row, flags: flags(row) }))
    .filter((x) => x.flags.length)
    .sort((a, b) => weight(a.flags[0]) - weight(b.flags[0]) || a.row.full_name.localeCompare(b.row.full_name));
}

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

// ---------- sample clients (only shown when the coach switches them on) ----------

const ago = (days: number) => ymd(new Date(Date.now() - days * DAY));
const agoTs = (hours: number) => new Date(Date.now() - hours * 3600000).toISOString();

type Seed = [name: string, sex: 'male' | 'female', goal: 'fat' | 'muscle' | 'fit', start: number, now: number, goalKg: number, bf: number, pkgWeeks: number, pkgAgo: number, lastCheckin: number | null, toReview: number, lastTrained: number | null, trained: number, unread: number, msg: string | null, msgHours: number];
const SEEDS: Seed[] = [
  ['Omar Khaled', 'male', 'fat', 96.4, 91.2, 84, 23.1, 12, 30, 0, 1, 0, 4, 2, 'Coach, can I swap rice for potato today?', 1],
  ['Sara Mostafa', 'female', 'fat', 71.0, 67.8, 62, 27.4, 12, 44, 2, 0, 1, 4, 0, 'Thank you, the new plan feels great', 20],
  ['Youssef Adel', 'male', 'muscle', 68.5, 70.9, 76, 14.2, 12, 80, 11, 0, 6, 1, 0, 'Travelling this week', 150],
  ['Mariam Hany', 'female', 'fit', 63.2, 62.0, 60, 24.0, 12, 9, 1, 1, 0, 5, 1, 'Check-in sent', 5],
  ['Karim Nabil', 'male', 'fat', 104.0, 99.5, 90, 28.6, 12, 60, 6, 0, 2, 3, 0, null, 0],
  ['Nour El-Din', 'male', 'muscle', 74.0, 76.1, 80, 13.0, 12, 88, 4, 0, 1, 5, 0, 'Deal, renewing next week', 30],
  ['Laila Samir', 'female', 'fat', 82.3, 82.3, 70, 31.0, 0, 0, null, 0, null, 0, 0, null, 0],
  ['Hassan Fathy', 'male', 'fit', 88.0, 85.4, 82, 20.5, 12, 20, 5, 0, 0, 4, 0, 'Done with legs', 3],
];

export const demoRows = (lang: 'en' | 'ar' = 'en'): ClientRow[] =>
  SEEDS.map(([name, sex, goal, start, now, goalKg, bf, weeks, pAgo, lc, review, lt, trained, unread, msg, hours], i) => ({
    id: `demo-${i}`,
    full_name: name,
    email: `${name.split(' ')[0].toLowerCase()}@example.com`,
    sex,
    goal,
    lang: 'en',
    checkin_day: i % 7,
    height_cm: sex === 'male' ? 176 + (i % 4) * 2 : 162 + (i % 3) * 2,
    start_weight_kg: start,
    goal_weight_kg: goalKg,
    package_name: weeks ? (lang === 'ar' ? 'تدريب 3 أشهر' : '3 months coaching') : null,
    package_weeks: weeks || null,
    package_start: weeks ? ago(pAgo) : null,
    onboarded: true,
    created_at: agoTs((weeks ? pAgo : 1) * 24),
    last_checkin: lc == null ? null : ago(lc),
    last_weight: lc == null ? null : now,
    last_body_fat: lc == null ? null : bf,
    checkins: lc == null ? 0 : Math.max(1, Math.floor((pAgo - lc) / 7) + 1),
    to_review: review,
    last_trained: lt == null ? null : ago(lt),
    trained_7d: trained,
    planned_days: 5,
    unread,
    last_message: msg,
    last_message_at: msg ? agoTs(hours) : null,
    last_from_client: msg ? unread > 0 || i % 2 === 0 : null,
  }));

export function demoDetail(r: ClientRow): ClientDetail {
  const count = r.checkins;
  const start = r.start_weight_kg ?? 80;
  const end = r.last_weight ?? start;
  const lastAgo = r.last_checkin ? daysSince(r.last_checkin) : 0;
  const checkins: CoachCheckin[] = Array.from({ length: count }, (_, i) => {
    const f = count === 1 ? 1 : i / (count - 1);
    const w = Math.round((start + (end - start) * f + (i % 2 ? 0.3 : -0.2) * (i === count - 1 ? 0 : 1)) * 10) / 10;
    const newest = i === count - 1;
    return {
      id: `${r.id}-c${i}`,
      checkin_date: ago(lastAgo + (count - 1 - i) * 7),
      weight_kg: newest ? end : w,
      waist_cm: Math.round((92 - f * 5) * 10) / 10,
      neck_cm: 38,
      hips_cm: r.sex === 'female' ? Math.round((101 - f * 3) * 10) / 10 : null,
      body_fat_pct: Math.round(((r.last_body_fat ?? 22) + (1 - f) * 3) * 10) / 10,
      energy: 3 + (i % 3 === 0 ? 1 : 0),
      sleep: 3 + (i % 2),
      hunger: 2 + (i % 3),
      stress: 2 + (i % 2),
      note: newest ? 'Felt strong this week. Ate out once on Friday.' : null,
      photo_front: null,
      photo_side: null,
      photo_back: null,
      coach_reply: newest && r.to_review ? null : 'Good week. Keep the protein up and add one more set on rows.',
      reviewed_at: newest && r.to_review ? null : agoTs(24),
    };
  });
  return { checkins, workout: null, meals: null, notes: r.id === 'demo-0' ? 'Old knee injury (left). No deep lunges.' : '' };
}

export function demoThread(r: ClientRow): ChatMsg[] {
  if (!r.last_message) return [];
  const m = (i: number, mine: boolean, body: string, hours: number, read = true): ChatMsg => ({ id: `${r.id}-m${i}`, client_id: r.id, sender_id: mine ? 'coach' : r.id, body, created_at: agoTs(hours), read_at: read ? agoTs(hours - 0.1) : null });
  const h = (Date.now() - new Date(r.last_message_at ?? Date.now()).getTime()) / 3600000;
  return [
    m(0, true, `Welcome ${r.full_name.split(' ')[0]}. Your plan is in the app. Send me a message any time.`, h + 50),
    m(1, false, 'Thanks coach, starting tomorrow.', h + 49),
    m(2, true, 'Perfect. Remember your check-in every week.', h + 26),
    m(3, !r.last_from_client, r.last_message, h, r.unread === 0),
  ];
}
