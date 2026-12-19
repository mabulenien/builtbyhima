import type { Lang } from '../i18n/strings';
import { toArabicDigits } from '../i18n/strings';

const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const daysEn = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const daysAr = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

/** Day index with Saturday = 0 (the Egyptian week). */
export const weekIndex = (d: Date) => (d.getDay() + 1) % 7;

/** "Saturday, 28 Nov" / "السبت، 28 نوفمبر" */
export function longDate(d: Date, lang: Lang) {
  if (lang === 'ar') return `${daysAr[weekIndex(d)]}، ${toArabicDigits(String(d.getDate()))} ${monthsAr[d.getMonth()]}`;
  return `${daysEn[weekIndex(d)]}, ${d.getDate()} ${monthsEn[d.getMonth()]}`;
}

/** "Sat, 19 Dec": fits beside the Home header buttons on a small phone. */
export function shortDay(d: Date, lang: Lang) {
  if (lang === 'ar') return `${daysAr[weekIndex(d)]} ${toArabicDigits(String(d.getDate()))} ${monthsAr[d.getMonth()]}`;
  return `${daysEn[weekIndex(d)].slice(0, 3)}, ${d.getDate()} ${monthsEn[d.getMonth()].slice(0, 3)}`;
}

/** The next 6 days starting today, for the Train week strip. */
export function nextDays(count = 6) {
  const out: Date[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
  return out;
}
