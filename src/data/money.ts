// The coach's money tracker: what one payment holds, totals by month and currency,
// renewals coming up, and sample payments that match the sample clients.
// Each currency is kept apart (EGP clients and Gulf clients paying in USD are never mixed).

import { addDays, ARCHIVE_DAYS, ClientRow, DAY_MS, daysSince, pkg, ymd } from './coach';

export const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const METHODS = ['instapay', 'vodafone', 'paymob', 'bank', 'cash', 'card', 'other', 'apple'] as const;
/** What the coach can pick when recording a payment by hand ('apple' is written by the server from App Store purchases). */
export const PICK_METHODS = METHODS.filter((m) => m !== 'apple');
export type Method = (typeof METHODS)[number];
/** 'test' = a TestFlight / App Review purchase (Apple Sandbox): shown, never counted */
export type PayStatus = 'paid' | 'pending' | 'refunded' | 'test';

export type Payment = {
  id: string;
  client_id: string;
  amount: number;
  currency: Currency;
  method: Method;
  status: PayStatus;
  /** YYYY-MM-DD */
  paid_on: string;
  package_name: string | null;
  package_weeks: number | null;
  note: string | null;
  created_at: string;
};

export const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** Percent change from `prev` to `now` (null when there is nothing to compare). */
export const change = (now: number, prev: number) => (prev > 0 ? (now - prev) / prev : null);

const SYMBOL: Partial<Record<Currency, string>> = { USD: '$', EUR: '€', GBP: '£' };

/** Currencies split in 1000 (fils / baisa): amounts keep 3 decimals. */
export const DECIMALS3: readonly Currency[] = ['KWD', 'BHD', 'OMR'];
export const decimalsOf = (cur: Currency) => (DECIMALS3.includes(cur) ? 3 : 0);

/** 3,000 EGP / $199 / 1,250 SAR / 45.500 KWD. Thousands grouped; KWD, BHD and OMR keep 3 decimals. */
export function money(v: number, cur: Currency, n: (s: string | number) => string = String, compact = false) {
  const dec = decimalsOf(cur);
  const round = dec ? Math.round(v * 1000) / 1000 : Math.round(v);
  let body: string;
  if (compact && Math.abs(round) >= 10000) body = `${(round / 1000).toFixed(Math.abs(round) >= 100000 ? 0 : 1).replace(/\.0$/, '')}k`;
  else body = round.toLocaleString('en-US', { minimumFractionDigits: compact ? 0 : dec, maximumFractionDigits: dec });
  const sym = SYMBOL[cur];
  // kept left-to-right inside Arabic text, so it always reads "3,000 EGP"
  return sym ? `\u2066${sym}${n(body)}\u2069` : `\u2066${n(body)} ${cur}\u2069`;
}

export const monthKey = (s: string) => s.slice(0, 7);
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Only money that came in (refunds and pending payments do not count). */
const counted = (p: Payment) => p.status === 'paid';

/** Total paid per currency for payments that pass the test. */
export function totals(list: Payment[], test: (p: Payment) => boolean = () => true) {
  const out: Partial<Record<Currency, number>> = {};
  for (const p of list) if (counted(p) && test(p)) out[p.currency] = (out[p.currency] ?? 0) + p.amount;
  return out;
}

/** The currencies that appear, most money first. */
export function currenciesOf(list: Payment[]): Currency[] {
  const t = totals(list);
  // every currency used (a pending or refunded one too), most money first
  const seen = [...new Set(list.map((p) => p.currency))];
  return seen.sort((a, b) => (t[b] ?? 0) - (t[a] ?? 0));
}

/** Paid in one calendar month (0 = this month, 1 = last month, …). */
export function monthTotal(list: Payment[], cur: Currency, back = 0) {
  const d = new Date();
  const key = keyOf(new Date(d.getFullYear(), d.getMonth() - back, 1));
  return list.filter((p) => counted(p) && p.currency === cur && monthKey(p.paid_on) === key).reduce((a, p) => a + p.amount, 0);
}

/** Paid from the 1st of a month up to today's day of the month (fair month-to-date comparison). */
export function monthToDate(list: Payment[], cur: Currency, back = 0) {
  const d = new Date();
  const key = keyOf(new Date(d.getFullYear(), d.getMonth() - back, 1));
  const day = d.getDate();
  return list.filter((p) => counted(p) && p.currency === cur && monthKey(p.paid_on) === key && Number(p.paid_on.slice(8, 10)) <= day).reduce((a, p) => a + p.amount, 0);
}

/** The last `months` months, oldest first, for the revenue chart. */
export function byMonth(list: Payment[], cur: Currency, months = 12) {
  const now = new Date();
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    const key = keyOf(d);
    const total = list.filter((p) => counted(p) && p.currency === cur && monthKey(p.paid_on) === key).reduce((a, p) => a + p.amount, 0);
    return { key, month: d.getMonth(), year: d.getFullYear(), total };
  });
}

/** Paid since 1 January this year. */
export function yearTotal(list: Payment[], cur: Currency) {
  const y = String(new Date().getFullYear());
  return list.filter((p) => counted(p) && p.currency === cur && p.paid_on.startsWith(y)).reduce((a, p) => a + p.amount, 0);
}

/** Each client's payments, newest first. */
export function byClient(list: Payment[]) {
  const map: Record<string, Payment[]> = {};
  for (const p of list) (map[p.client_id] ??= []).push(p);
  for (const k of Object.keys(map)) map[k].sort((a, b) => b.paid_on.localeCompare(a.paid_on) || b.created_at.localeCompare(a.created_at));
  return map;
}

/**
 * A payment covers the running package: made on or after its start, or up to 35 days before it
 * (early renewals book the next package to start when the current one ends).
 */
export function paidForCurrent(r: Pick<ClientRow, 'package_start'>, mine: Payment[] | undefined) {
  if (!r.package_start) return false;
  const from = addDays(r.package_start, -35);
  return (mine ?? []).some((x) => counted(x) && x.paid_on >= from);
}

/** The client's last real payment (used to guess what a renewal will bring in). */
export const lastPaid = (mine: Payment[] | undefined) => mine?.find(counted) ?? null;

/**
 * Money that comes in every month from active packages: each client's last payment spread over
 * the package length (12 weeks at 3,000 EGP = about 1,086 EGP a month). Per currency.
 */
export function monthlyRun(rows: ClientRow[], pays: Record<string, Payment[]>) {
  const out: Partial<Record<Currency, number>> = {};
  for (const r of rows) {
    const p = pkg(r);
    if (p.state !== 'active' && p.state !== 'ending') continue;
    const last = lastPaid(pays[r.id]);
    if (!last) continue;
    const weeks = last.package_weeks ?? r.package_weeks ?? 12;
    out[last.currency] = (out[last.currency] ?? 0) + last.amount / (weeks / (52 / 12));
  }
  return out;
}

export type Renewal = { row: ClientRow; endsOn: string; daysLeft: number; overdue: boolean; expect: Payment | null; paid: boolean };

/**
 * Packages that end in the next `within` days, or ended in the last 30 days with no new payment.
 * A client who already paid after their package started again is not listed.
 */
export function renewals(rows: ClientRow[], pays: Record<string, Payment[]>, within = 30): Renewal[] {
  const out: Renewal[] = [];
  for (const r of rows) {
    if (!r.package_start || !r.package_weeks) continue;
    const p = pkg(r);
    // renewed early: the next package is booked and has not started yet, nothing is due
    if (p.startsIn > 0) continue;
    // by the calendar from the local start day ("YYYY-MM-DD" read by new Date() is UTC midnight)
    const endsOn = addDays(r.package_start, r.package_weeks * 7);
    const overdue = p.state === 'ended';
    if (overdue && daysSince(endsOn) > ARCHIVE_DAYS) continue; // a past client by now
    if (!overdue && p.daysLeft > within) continue;
    const mine = pays[r.id] ?? [];
    // already paid for the next package: a payment made after this package started
    // (a package booked to start later is skipped above, so its early payment is not mistaken for this one)
    const paid = mine.some((x) => counted(x) && x.paid_on > r.package_start!);
    if (paid) continue;
    out.push({ row: r, endsOn, daysLeft: overdue ? -daysSince(endsOn) : p.daysLeft, overdue, expect: lastPaid(mine), paid });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/**
 * The renewals that belong to one currency (what the client paid last time). Clients with no
 * payment yet are counted under the main currency, so they are never lost.
 */
export const renewalsIn = (list: Renewal[], cur: Currency, main: Currency) => list.filter((x) => (x.expect ? x.expect.currency === cur : cur === main));

/** Expected from the renewals list, per currency. */
export function expected(list: Renewal[]) {
  const out: Partial<Record<Currency, number>> = {};
  for (const x of list) if (x.expect) out[x.expect.currency] = (out[x.expect.currency] ?? 0) + x.expect.amount;
  return out;
}

/** Share of clients who paid more than once, out of clients whose first package has ended. */
export function renewalRate(rows: ClientRow[], pays: Record<string, Payment[]>) {
  let base = 0;
  let renewed = 0;
  for (const r of rows) {
    const mine = (pays[r.id] ?? []).filter(counted);
    if (!mine.length) continue;
    const first = mine[mine.length - 1];
    const weeks = first.package_weeks ?? 12;
    if (daysSince(first.paid_on) < weeks * 7) continue; // first package still running
    base++;
    if (mine.length > 1) renewed++;
  }
  return base ? renewed / base : null;
}

// ---------- sample payments for the sample clients ----------

const agoDay = (days: number) => addDays(ymd(new Date()), -days);

export function demoPayments(rows: ClientRow[]): Payment[] {
  const out: Payment[] = [];
  // two Gulf clients pay in dollars, the rest the founding Egypt price
  const usd = new Set(['demo-5', 'demo-9', 'demo-10']);
  const methods: Method[] = ['instapay', 'vodafone', 'paymob', 'bank', 'instapay', 'cash', 'instapay', 'paymob'];
  rows.forEach((r, i) => {
    if (!r.package_start || !r.package_weeks) return;
    const start = daysSince(r.package_start);
    // this package plus earlier ones back to about a year ago
    for (let k = 0, at = start; at < 400 && k < 5; k++, at += r.package_weeks * 7 + (k % 2 ? 3 : 9)) {
      const isUsd = usd.has(r.id);
      out.push({
        id: `${r.id}-p${k}`,
        client_id: r.id,
        amount: isUsd ? (r.package_weeks >= 24 ? 349 : k === 0 ? 199 : 189) : r.package_weeks >= 24 ? 5500 : r.package_weeks <= 4 ? 1200 : k === 0 && i === 0 ? 4500 : 3000,
        currency: isUsd ? 'USD' : 'EGP',
        method: isUsd ? 'paymob' : methods[(i + k) % methods.length],
        status: 'paid',
        paid_on: agoDay(at),
        package_name: r.package_name,
        package_weeks: r.package_weeks,
        note: null,
        created_at: new Date(Date.now() - at * DAY_MS).toISOString(),
      });
      if (i === 3 || i === 7 || i === 12) break; // newer clients: one package only
    }
  });
  // one bank transfer still waiting to clear
  const pendingFor = rows[2];
  if (pendingFor) out.push({ id: 'demo-pending', client_id: pendingFor.id, amount: 3000, currency: 'EGP', method: 'bank', status: 'pending', paid_on: agoDay(1), package_name: pendingFor.package_name, package_weeks: 12, note: pendingFor.lang === 'ar' ? 'أُرسل التحويل، بانتظار البنك' : 'Transfer sent, waiting for the bank', created_at: new Date().toISOString() });
  return out;
}
