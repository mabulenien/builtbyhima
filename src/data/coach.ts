// The coach dashboard's rules, kept apart from the screens: what one client row holds,
// which clients need the coach today and why, and the package countdown.
// Also the sample clients the coach can switch on to see the dashboard filled in.

import type { CoachKey } from '../i18n/coach';
import { latinDigits } from '../lib/digits';
import type { PlanDay } from './plan';
import { norm } from './search';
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
  /** exact last day of Hima coaching, when the coach set one (wins over the weeks) */
  package_end?: string | null;
  /** the newest "Make it up" slip (last 2 weeks) */
  last_slip?: Slip | null;
  /** when the 30-day rule deleted their photos and files (server) */
  files_cleared_at?: string | null;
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
  /** the coach has made this client's own plan (not the starter one); undefined on an old server */
  coach_plan?: boolean;
  /** what the server saw beside the list (last time in the app, meals, waiting messages); missing on an old server */
  watch?: Watch;
  /** the coach said the last message needs no answer */
  reply_ok?: boolean;
};

export type Watch = {
  id: string;
  /** the app was last opened (null: signed out, or never signed in) */
  last_open: string | null;
  /** meals ticked and planned over the last 3 full days */
  meals_done: number | null;
  meals_planned: number | null;
  meal_days: number;
  /** the client's first message after the coach's last one */
  waiting_since: string | null;
  /** the last time the coach (not the client) changed the plan */
  workout_at: string | null;
  meals_at: string | null;
  /** how they felt in the last check-in, 1 to 5 */
  energy: number | null;
  sleep: number | null;
  stress: number | null;
  felt_on: string | null;
  /** notifications reach their phone */
  push_on: boolean;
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
  /** free access given by the coach, last day included (null = off, 2099-12-31 = no end) */
  free_until?: string | null;
  /** a man allowed Hima to see his progress photos (women's photos are never shown to the coach) */
  share_photos?: boolean;
  /** progress was restarted on this day: earlier check-ins stay saved but no longer count (Before = first one after it) */
  restart_at?: string | null;
};

export type ChatMsg = { id: string; client_id: string; sender_id: string; body: string; created_at: string; read_at: string | null; state?: 'sending' | 'failed'; kind?: 'text' | 'voice' | 'photo' | 'card'; audio_path?: string | null; image_path?: string | null; duration_ms?: number | null; /** a voice note still on this phone (being sent, or a sample) */ local_uri?: string };

const DAY = 86400000;
export const DAY_MS = DAY;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const dateOf = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
/**
 * Whole days from a date (YYYY-MM-DD or a timestamp) until today. Rounded: across a daylight
 * saving change two local midnights are 23 or 25 hours apart, and flooring lost a day.
 */
export const daysSince = (s: string) => Math.round((midnight(new Date()) - midnight(s.length > 10 ? new Date(s) : dateOf(s))) / DAY);
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A calendar day (YYYY-MM-DD) moved by whole days, by the calendar (never by 24-hour steps, which slip across DST). */
export const addDays = (s: string, days: number) => {
  const d = dateOf(s);
  d.setDate(d.getDate() + days);
  return ymd(d);
};

/**
 * Text as the coach's search compares it: lower case, Western digits, one form of the Arabic
 * letters that are often typed either way (أ/إ/آ -> ا, ة -> ه, ى -> ي), no tashkeel. Email
 * characters are kept so "@gmail" still finds people.
 */
export const searchKey = (s: string | null | undefined) =>
  latinDigits(s ?? '')
    .split(/[\s]+/)
    .map((w) => (w.includes('@') ? w.toLowerCase() : norm(w)))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
/** The client matches what was typed in a search box (name or email, any spelling of the letters above). */
export const matchesClient = (r: Pick<ClientRow, 'full_name' | 'email'>, q: string) => {
  const needle = searchKey(q);
  if (!needle) return true;
  return searchKey(r.full_name).includes(needle) || (r.email ?? '').toLowerCase().includes(latinDigits(q).trim().toLowerCase());
};

/** "2026-11-30" typed with any digits -> a real day, or null. */
export function parseDay(s: string): string | null {
  const v = latinDigits(s.trim()).replace(/[/.\s]+/g, '-');
  // year first (2027-03-01) or, as written in Egypt and the Gulf, day first (1-3-2027 = 1 March 2027)
  const dm = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(v);
  const m = dm ? [v, dm[3], dm[2], dm[1]] : /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (dt.getFullYear() !== Number(m[1]) || dt.getMonth() !== Number(m[2]) - 1 || dt.getDate() !== Number(m[3])) return null;
  return ymd(dt);
}

type PkgDates = Pick<ClientRow, 'package_weeks' | 'package_start' | 'package_end'>;
/**
 * The package's last day (YYYY-MM-DD; "ends today" on it), or null with no package. An exact end day
 * set by the coach wins over the weeks (weeks: start + weeks x 7, as it always was).
 */
export function pkgLastDay(r: PkgDates) {
  if (!r.package_start || !r.package_weeks) return null;
  return r.package_end ?? addDays(r.package_start, r.package_weeks * 7);
}
/** Days from one calendar day to another. */
const between = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / DAY);

export type Pkg = { state: 'none' | 'active' | 'ending' | 'ended'; daysLeft: number; week: number; weeks: number; pct: number; /** days until a renewed package starts (0 = already running) */ startsIn: number };

/** Where the client's package stands today. "ending" = 7 days or fewer left. */
export function pkg(r: PkgDates): Pkg {
  const last = pkgLastDay(r);
  if (!last || !r.package_start) return { state: 'none', daysLeft: 0, week: 0, weeks: 0, pct: 0, startsIn: 0 };
  const total = Math.max(1, between(r.package_start, last));
  const weeks = Math.max(1, Math.ceil(total / 7));
  const since = daysSince(r.package_start);
  const gone = Math.max(0, since);
  // 0 on the last day ("ends today"); the day after, it has ended
  const daysLeft = total - gone;
  const week = Math.min(weeks, Math.floor(gone / 7) + 1);
  return { state: daysLeft < 0 ? 'ended' : daysLeft <= 7 ? 'ending' : 'active', daysLeft: Math.max(0, daysLeft), week, weeks, pct: Math.min(1, gone / total), startsIn: Math.max(0, -since) };
}

/**
 * The day a renewed package starts: when the current package is still running, the new one
 * follows on after it ends (the client keeps the days they paid for); otherwise the payment day.
 */
export function renewStart(r: PkgDates, paidOn: string) {
  const last = pkgLastDay(r);
  if (!last) return paidOn;
  // weeks: the old last day is where the next package starts (as before); an exact end: the day after it
  const end = r.package_end ? addDays(last, 1) : last;
  return end > paidOn ? end : paidOn;
}

/** Share of the planned training days done in the last 7 days (0 to 1), or null with no plan. */
export const adherence = (r: ClientRow) => (r.planned_days ? Math.min(1, r.trained_7d / r.planned_days) : null);

export type Flag = {
  kind: 'plan' | 'review' | 'unread' | 'reply' | 'food' | 'quiet' | 'tough' | 'oldplan' | 'slip' | 'late' | 'inactive' | 'ended' | 'ending' | 'new' | 'setup';
  /** red = the client is slipping, lime = something to answer, soft = good to know */
  tone: 'red' | 'lime' | 'soft';
  text: CoachKey;
  n?: number;
  /** a word put into the text as {p} (the make-up picked) */
  p?: CoachKey;
};

/** Days after a package ends before the client counts as a past client (no more flags). */
export const ARCHIVE_DAYS = 30;

/** Coaching was stopped by the coach (Stop coaching sets 0 weeks and keeps the start date). */
export const stopped = (r: Pick<ClientRow, 'package_weeks' | 'package_start'>) => !!r.package_start && r.package_weeks === 0;

/** A past client: coaching was stopped, or the package ended more than 30 days ago and nothing new is waiting. */
export function archived(r: ClientRow) {
  if (stopped(r)) return true;
  const end = pkgLastDay(r);
  if (!end) return false;
  return daysSince(end) > ARCHIVE_DAYS && r.to_review === 0 && r.unread === 0;
}

/** A slip the client owned up to with "Make it up", and the make-up they took on for the next day. */
export type Slip = { client_id: string; made: string; day: string; slip: 'workout' | 'food' | 'both'; pick: 'cardio' | 'carbs' | 'steps' | 'sets' | 'redo'; spun?: boolean | null; done: boolean };
/** Sample slips for the demo clients: one made up, one still open, one missed. */
export function demoSlips(rows: ClientRow[]): Slip[] {
  const live = rows.filter((r) => !stopped(r)).slice(0, 3);
  const t = ymd(new Date());
  const day = (n: number) => addDays(t, n);
  const out: Slip[] = [];
  if (live[0]) out.push({ client_id: live[0].id, made: day(-1), day: t, slip: 'food', pick: 'carbs', spun: true, done: false });
  if (live[1]) out.push({ client_id: live[1].id, made: day(-3), day: day(-2), slip: 'workout', pick: 'cardio', spun: false, done: true });
  if (live[2]) out.push({ client_id: live[2].id, made: day(-4), day: day(-3), slip: 'both', pick: 'steps', spun: false, done: false });
  return out;
}
/** A make-up whose day has passed without "I did it". */
export const slipMissed = (s: Slip) => !s.done && daysSince(s.day) > 0;

/** The last day the client was coached: the package's last day, or the day the coach stopped it. */
export function endedOn(r: PkgDates) {
  if (stopped(r)) return r.package_end ?? null;
  return pkgLastDay(r);
}
/** Membership over (stopped, or its last day has passed): the Expired list. */
export function expired(r: ClientRow) {
  if (stopped(r)) return true;
  const end = pkgLastDay(r);
  return !!end && daysSince(end) > 0;
}
/** Photos and files of an expired client are deleted this many days after the last day, unless they renew. */
export const WIPE_DAYS = 30;
/** The day their photos and files go (null: not known, or already gone). */
export function wipeOn(r: ClientRow) {
  if (r.files_cleared_at) return null;
  const end = endedOn(r);
  return end ? addDays(end, WIPE_DAYS + 1) : null;
}

/** Days without opening the app before the coach is told. */
export const QUIET_DAYS = 4;
/** A workout plan this old is due a change. */
export const OLD_PLAN_DAYS = 42;

/** Everything about one client that needs the coach, most urgent first. */
export function flags(r: ClientRow): Flag[] {
  const out: Flag[] = [];
  if (archived(r)) return out;
  if (r.to_review > 0) out.push({ kind: 'review', tone: 'lime', text: r.to_review > 1 ? 'fReviewN' : 'fReview', n: r.to_review });
  if (r.unread > 0) out.push({ kind: 'unread', tone: 'lime', text: r.unread > 1 ? 'fUnreadN' : 'fUnread', n: r.unread });
  const w = r.watch;
  // opened by the coach but never answered (3 hours of peace first, forgotten after 2 weeks)
  if (w?.waiting_since && r.last_from_client !== false && !r.unread && !r.reply_ok) {
    const hours = (Date.now() - Date.parse(w.waiting_since)) / 3600000;
    if (hours >= 3 && hours <= 24 * 14) out.push(hours < 24 ? { kind: 'reply', tone: 'lime', text: 'fReplyH', n: Math.floor(hours) } : { kind: 'reply', tone: 'lime', text: 'fReplyD', n: Math.floor(hours / 24) });
  }
  const p = pkg(r);
  // paid for 1-on-1 and still waiting for Hima's own plan: the first thing to do for a new client
  if (r.coach_plan === false && (p.state === 'active' || p.state === 'ending')) out.push({ kind: 'plan', tone: 'lime', text: 'fMakePlan' });
  if (!r.onboarded) {
    out.push({ kind: 'setup', tone: 'soft', text: 'fSetup' });
    return out;
  }
  if (p.state === 'ended') out.push({ kind: 'ended', tone: 'red', text: 'fEnded' });
  // "Make it up" (the last 3 days): a slip and its make-up for the next day; red when the make-up day passed undone
  const sl = r.last_slip;
  if (sl && daysSince(sl.made) <= 3) {
    const pick = `mu_${sl.pick}` as CoachKey;
    if (slipMissed(sl)) out.push({ kind: 'slip', tone: 'red', text: 'fSlipMissed', p: pick });
    else if (!sl.done) out.push({ kind: 'slip', tone: 'lime', text: daysSince(sl.made) === 0 ? 'fSlipToday' : 'fSlip', p: pick });
    // made up: nothing to do (it shows on the client's page)
  }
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
  if (w && (p.state === 'active' || p.state === 'ending')) {
    // the app itself was not opened: nothing they do can be seen, and no message is read
    if (!w.last_open) out.push({ kind: 'quiet', tone: 'red', text: 'fSignedOut' });
    else if (daysSince(w.last_open) >= QUIET_DAYS) out.push({ kind: 'quiet', tone: 'red', text: 'fQuiet', n: daysSince(w.last_open) });
    // fewer than half of the planned meals ticked over the last 3 full days (at least 2 of them seen)
    if (w.meals_planned && w.meal_days >= 2 && (w.meals_done ?? 0) / w.meals_planned < 0.5) out.push({ kind: 'food', tone: 'red', text: 'fFood', n: Math.round(((w.meals_done ?? 0) / w.meals_planned) * 100) });
    if (w.felt_on && daysSince(w.felt_on) <= 7) {
      const bad = [(w.energy ?? 3) <= 2 ? 'fLowEnergy' : null, (w.sleep ?? 3) <= 2 ? 'fLowSleep' : null, (w.stress ?? 3) >= 4 ? 'fHighStress' : null].filter((x) => x) as CoachKey[];
      if (bad.length) out.push({ kind: 'tough', tone: 'red', text: bad.length > 1 ? 'fToughWeek' : bad[0] });
    }
    if (r.coach_plan !== false && w.workout_at && daysSince(w.workout_at) >= OLD_PLAN_DAYS) out.push({ kind: 'oldplan', tone: 'soft', text: 'fOldPlan', n: Math.floor(daysSince(w.workout_at) / 7) });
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
const weight = (f: Flag) => ({ plan: 0, review: 0, unread: 1, reply: 1, slip: 2, late: 2, quiet: 2, inactive: 3, food: 3, tough: 3, ended: 4, ending: 5, oldplan: 6, new: 6, setup: 7 })[f.kind];
/** The client needs the coach (the same test for Today's "Needs you" and the Clients filter). */
export const needsYou = (r: ClientRow) => flags(r).length > 0;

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
  ['Mariam Hany', 'female', 'fit', 63.2, 62.0, 60, 24.0, 12, 5, 1, 1, 0, 5, 1, 'Check-in sent', 5],
  ['Karim Nabil', 'male', 'fat', 104.0, 99.5, 90, 28.6, 12, 60, 6, 0, 2, 3, 0, null, 0],
  ['Nour El-Din', 'male', 'muscle', 74.0, 76.1, 80, 13.0, 12, 88, 4, 0, 1, 5, 0, 'Deal, renewing next week', 30],
  ['Laila Samir', 'female', 'fat', 82.3, 82.3, 70, 31.0, 0, 0, null, 0, null, 0, 0, null, 0],
  ['Hassan Fathy', 'male', 'fit', 88.0, 85.4, 82, 20.5, 12, 34, 5, 0, 0, 4, 0, 'Done with legs', 3],
  ['Ahmed Saeed', 'male', 'fat', 112.0, 101.3, 92, 29.5, 24, 120, 3, 0, 1, 5, 0, null, 0],
  ['Reem Abdullah', 'female', 'fat', 78.5, 72.1, 65, 30.2, 12, 50, 2, 0, 0, 4, 0, 'Lost another kilo this week', 40],
  ['Fahad Al-Mutairi', 'male', 'muscle', 70.0, 73.4, 78, 15.0, 12, 65, 4, 0, 1, 4, 0, null, 0],
  ['Dina Farouk', 'female', 'fit', 59.0, 58.2, 57, 23.0, 4, 22, 1, 0, 2, 3, 0, null, 0],
  ['Mostafa Gamal', 'male', 'fat', 95.0, 93.8, 85, 26.0, 12, 15, 6, 0, 5, 2, 0, null, 0],
  ['Nada Ibrahim', 'female', 'muscle', 55.0, 56.4, 58, 22.0, 12, 70, 0, 1, 0, 5, 0, 'Sent my photos', 2],
];

/** The same sample clients in Arabic: name and last message, in the order of SEEDS. */
const SEEDS_AR: [name: string, msg: string | null][] = [
  ['عمر خالد', 'كابتن، هل يمكنني استبدال الأرز بالبطاطس اليوم؟'],
  ['سارة مصطفى', 'شكراً، الخطة الجديدة رائعة'],
  ['يوسف عادل', 'سأكون مسافراً هذا الأسبوع'],
  ['مريم هاني', 'أرسلت القياس'],
  ['كريم نبيل', null],
  ['نور الدين', 'اتفقنا، سأجدّد الأسبوع القادم'],
  ['ليلى سمير', null],
  ['حسن فتحي', 'انتهيت من تمرين الأرجل'],
  ['أحمد سعيد', null],
  ['ريم عبدالله', 'خسرت كيلو آخر هذا الأسبوع'],
  ['فهد المطيري', null],
  ['دينا فاروق', null],
  ['مصطفى جمال', null],
  ['ندى إبراهيم', 'أرسلت صوري'],
];

export const demoRows = (lang: 'en' | 'ar' = 'en'): ClientRow[] =>
  SEEDS.map(([enName, sex, goal, start, now, goalKg, bf, weeks, pAgo, lc, review, lt, trained, unread, enMsg, hours], i) => {
    const name = lang === 'ar' ? SEEDS_AR[i][0] : enName;
    const msg = lang === 'ar' ? SEEDS_AR[i][1] : enMsg;
    return {
    id: `demo-${i}`,
    full_name: name,
    email: `${enName.split(' ')[0].toLowerCase()}@example.com`,
    sex,
    goal,
    lang,
    checkin_day: i % 7,
    height_cm: sex === 'male' ? 176 + (i % 4) * 2 : 162 + (i % 3) * 2,
    start_weight_kg: start,
    goal_weight_kg: goalKg,
    package_name: weeks ? (lang === 'ar' ? `تدريب ${weeks / 4} ${weeks / 4 === 1 ? 'شهر' : 'أشهر'}` : `${weeks / 4} month${weeks / 4 === 1 ? '' : 's'} coaching`) : null,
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
    // every sample last message is written by the client
    last_from_client: msg ? true : null,
  };
  });

export function demoDetail(r: ClientRow): ClientDetail {
  const count = r.checkins;
  const start = r.start_weight_kg ?? 80;
  const end = r.last_weight ?? start;
  const lastAgo = r.last_checkin ? daysSince(r.last_checkin) : 0;
  const ar = r.lang === 'ar';
  const checkins: CoachCheckin[] = Array.from({ length: count }, (_, i) => {
    const f = count === 1 ? 1 : i / (count - 1);
    const w = Math.round((start + (end - start) * f + (i % 2 ? 0.3 : -0.2) * (i === count - 1 ? 0 : 1)) * 10) / 10;
    const newest = i === count - 1;
    return {
      id: `${r.id}-c${i}`,
      checkin_date: ago(lastAgo + (count - 1 - i) * 7),
      weight_kg: newest ? end : w,
      waist_cm: Math.round(((r.sex === 'female' ? 80 : 92) + (end - start) * f * 0.85) * 10) / 10,
      neck_cm: 38,
      hips_cm: r.sex === 'female' ? Math.round((101 - f * 3) * 10) / 10 : null,
      body_fat_pct: Math.round(((r.last_body_fat ?? 22) + (1 - f) * (r.goal === 'muscle' ? 0.8 : Math.abs(end - start) * 0.5)) * 10) / 10,
      energy: 3 + (i % 3 === 0 ? 1 : 0),
      sleep: 3 + (i % 2),
      hunger: 2 + (i % 3),
      stress: 2 + (i % 2),
      note: newest ? (ar ? 'شعرت بقوة هذا الأسبوع. أكلت خارج البيت مرة واحدة يوم الجمعة.' : 'Felt strong this week. Ate out once on Friday.') : null,
      photo_front: null,
      photo_side: null,
      photo_back: null,
      coach_reply: newest && r.to_review ? null : ar ? 'أسبوع جيد. حافظ على البروتين وأضف مجموعة أخرى في تمرين السحب.' : 'Good week. Keep the protein up and add one more set on rows.',
      reviewed_at: newest && r.to_review ? null : agoTs(24),
    };
  });
  return { checkins, workout: null, meals: null, notes: r.id === 'demo-0' ? (ar ? 'إصابة قديمة في الركبة اليسرى. لا طعنات عميقة.' : 'Old knee injury (left). No deep lunges.') : '' };
}

export function demoThread(r: ClientRow): ChatMsg[] {
  if (!r.last_message) return [];
  const ar = r.lang === 'ar';
  const m = (i: number, mine: boolean, body: string, hours: number, read = true): ChatMsg => ({ id: `${r.id}-m${i}`, client_id: r.id, sender_id: mine ? 'coach' : r.id, body, created_at: agoTs(hours), read_at: read ? agoTs(hours - 0.1) : null });
  const h = (Date.now() - new Date(r.last_message_at ?? Date.now()).getTime()) / 3600000;
  const first = r.full_name.split(' ')[0];
  const out = [
    m(0, true, ar ? `أهلاً ${first}. خطتك في التطبيق. راسلني في أي وقت.` : `Welcome ${first}. Your plan is in the app. Send me a message any time.`, h + 50),
    m(1, false, ar ? 'شكراً كابتن، سأبدأ غداً.' : 'Thanks coach, starting tomorrow.', h + 49),
    m(2, true, ar ? 'ممتاز. لا تنسَ القياس كل أسبوع.' : 'Perfect. Remember your check-in every week.', h + 26),
  ];
  // the client's newest messages: as many unread as the list says
  const extra = ar ? ['سؤال سريع عن خطتي', 'وهل يمكنني التمرين صائماً؟'] : ['Quick question about my plan', 'Also, can I train fasted?'];
  const unread = r.last_from_client ? r.unread : 0;
  for (let j = Math.max(0, unread - 1); j > 0; j--) out.push(m(2 + j, false, extra[(j - 1) % extra.length], h + j * 0.2, false));
  out.push(m(9, !r.last_from_client, r.last_message, h, unread === 0));
  return out;
}

/** Owner rule (Dec 14): a woman's progress photos never reach the coach; a man's only when he allowed it.
 *  Returns the i18n key of the note to show instead, or null when the photos may be shown. */
export function photosHidden(r?: { sex?: string | null } | null, dt?: { share_photos?: boolean } | null): 'photosHers' | 'photosAsk' | null {
  if (r?.sex === 'female') return 'photosHers';
  if (dt && !dt.share_photos) return 'photosAsk';
  return null;
}
