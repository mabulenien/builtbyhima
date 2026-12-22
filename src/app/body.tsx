// "Today's body": the full page behind the Today's body and Activity cards on Home.
// Sleep (with stages), HRV, resting heart, exercise minutes, steps and workouts for 7 / 30 / 90 days,
// each compared with the person's own normal. Data from Apple Health (or Health Connect on Android).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Card, IconBtn, Press, Rise, Row, Seg } from '../components/ui';
import { goBack } from '../data/nav';
import { useL } from '../i18n/local';
import { askBodyPage, BodyDay, BodyHistory, readBodyHistory, readiness, WatchWorkout } from '../lib/health';
import { useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';

const W = {
  title: ["Today's body", 'جسمك اليوم'],
  push: ['Ready to push', 'جاهز لرفع الشدة'],
  normal: ['Train as planned', 'تمرّن كما في خطتك'],
  easy: ['Take it easier today', 'خفّف اليوم'],
  unknown: ['Not enough data yet', 'لا توجد بيانات كافية بعد'],
  pushD: ['Your body has recovered well. A good day to push your weights.', 'تعافى جسمك جيدًا. يوم مناسب لزيادة الأوزان.'],
  normalD: ['A normal day for your body. Train as planned.', 'يوم عادي لجسمك. تمرّن كما في خطتك.'],
  easyD: ['Your body is tired. Keep today’s weights, no new records.', 'جسمك متعب. حافظ على أوزانك اليوم دون محاولة أرقام جديدة.'],
  unknownD: ['Wear your watch to sleep for a few nights and this page fills in.', 'ارتدِ ساعتك أثناء النوم بضع ليالٍ وستمتلئ هذه الصفحة.'],
  notMed: ['A general guide from your watch data, not medical advice.', 'دليل عام من بيانات ساعتك، وليس نصيحة طبية.'],
  sleep: ['Sleep', 'النوم'],
  hrv: ['Heart rate variability', 'تقلّب نبض القلب'],
  hrvS: ['HRV', 'تقلّب النبض'],
  rhrS: ['Resting HR', 'نبض الراحة'],
  rhr: ['Resting heart', 'نبض الراحة'],
  better: ['Better', 'أفضل'],
  norm: ['Normal', 'طبيعي'],
  lower: ['Lower', 'أقل'],
  d7: ['7 days', '7 أيام'],
  d30: ['30 days', '30 يومًا'],
  d90: ['90 days', '90 يومًا'],
  lastNight: ['last night', 'الليلة الماضية'],
  noSleep: ['No sleep recorded last night', 'لم يُسجَّل نوم الليلة الماضية'],
  deep: ['Deep', 'عميق'],
  core: ['Core', 'أساسي'],
  rem: ['REM', 'REM'],
  awake: ['Awake', 'استيقاظ'],
  sleepAvg: ['{n}-night average {x}. Goal 7h 30m.', 'متوسط {n} ليلة {x}. الهدف 7:30 ساعة.'],
  band: ['your normal', 'معدلك الطبيعي'],
  hrvUp: ['Higher than your normal ({a} to {b}). Your body is ready for hard work.', 'أعلى من معدلك الطبيعي ({a} إلى {b}). جسمك جاهز لتمرين قوي.'],
  hrvIn: ['Inside your normal ({a} to {b}).', 'ضمن معدلك الطبيعي ({a} إلى {b}).'],
  hrvDown: ['Lower than your normal ({a} to {b}). Recover today: sleep, water, lighter weights.', 'أقل من معدلك الطبيعي ({a} إلى {b}). اهتم بالتعافي اليوم: نوم وماء وأوزان أخف.'],
  rhrIn: ['Inside your normal ({a} to {b}). Lower over months means a fitter heart.', 'ضمن معدلك الطبيعي ({a} إلى {b}). انخفاضه مع الأشهر يعني قلبًا أقوى.'],
  rhrUp: ['Above your normal ({a} to {b}). Often short sleep, stress or a cold coming.', 'أعلى من معدلك الطبيعي ({a} إلى {b}). غالبًا بسبب قلة النوم أو التوتر أو بداية زكام.'],
  rhrDown: ['Below your normal ({a} to {b}). A well-rested heart.', 'أقل من معدلك الطبيعي ({a} إلى {b}). قلب مرتاح.'],
  noData: ['No data in this time yet.', 'لا توجد بيانات في هذه الفترة بعد.'],
  ex: ['Exercise minutes', 'دقائق التمرين'],
  exToday: ['of 30 min today', 'من 30 دقيقة اليوم'],
  exNote: ['{x} of the last {n} days hit 30 minutes.', 'وصلت إلى 30 دقيقة في {x} من آخر {n} يوم.'],
  steps: ['Steps', 'الخطوات'],
  stepsAvg: ['{n}-day average {x}', 'متوسط {n} يوم {x}'],
  kcal: ['active kcal', 'سعرة نشطة'],
  wk: ['Workouts from your watch', 'تمارين من ساعتك'],
  wkNone: ['No workouts recorded by your watch in this time.', 'لم تسجّل ساعتك تمارين في هذه الفترة.'],
  min: ['{x} min', '{x} د'],
  kcalN: ['{x} kcal', '{x} سعرة'],
  how: ['How BBH reads this', 'كيف يقرأ BBH هذه الأرقام'],
  howTxt: [
    'We compare today with your own last 7 days, not with other people. Good sleep, HRV above your normal and a calm resting heart mean push. Short sleep or a resting heart 5+ above normal means take it easier.',
    'نقارن يومك بآخر 7 أيام لك أنت، لا بغيرك. نوم جيد وتقلّب نبض أعلى من معدلك ونبض راحة هادئ تعني: ارفع الشدة. نوم قصير أو نبض راحة أعلى بـ5 أو أكثر يعني: خفّف اليوم.',
  ],
  from: ['From Apple Health:', 'من Apple Health:'],
  fromA: ['From Health Connect:', 'من Health Connect:'],
  yourWatch: ['your watch', 'ساعتك'],
  manage: ['Manage', 'إدارة'],
  today: ['Today', 'اليوم'],
  yday: ['Yesterday', 'أمس'],
  needBuild: ['Reading health data works in the App Store version of the app.', 'قراءة البيانات الصحية تعمل في نسخة المتجر من التطبيق.'],
  strength: ['Strength', 'تمرين قوة'],
  walk: ['Walk', 'مشي'],
  run: ['Run', 'جري'],
  cycle: ['Cycling', 'دراجة'],
  hiit: ['HIIT', 'تمرين متقطع عالي الشدة'],
  hike: ['Hike', 'هايكنغ'],
  swim: ['Swim', 'سباحة'],
  yoga: ['Yoga', 'يوغا'],
  cardio: ['Cardio', 'كارديو'],
  workout: ['Workout', 'تمرين'],
} as const;

type Range = '7' | '30' | '90';

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** the person's normal: average ± one spread of the days before today (needs 3 days) */
function normal(xs: number[]) {
  const v = xs.filter((x) => x > 0);
  if (v.length < 3) return null;
  const m = mean(v);
  const sd = Math.sqrt(mean(v.map((x) => (x - m) ** 2)));
  const pad = Math.max(sd, m * 0.05);
  return { lo: Math.round(m - pad), hi: Math.round(m + pad), avg: Math.round(m) };
}

const KIND: Record<number, keyof typeof W> = { 50: 'strength', 20: 'strength', 59: 'strength', 52: 'walk', 37: 'run', 13: 'cycle', 74: 'cycle', 63: 'hiit', 24: 'hike', 46: 'swim', 57: 'yoga', 16: 'cardio', 35: 'cardio', 68: 'cardio', 73: 'cardio', 11: 'cardio' };

export default function BodyPage() {
  const { c, lang, n } = useUI();
  const d = useDir();
  const L = useL(W);
  const ar = lang === 'ar';
  const [range, setRange] = useState<Range>('7');
  const [h, setH] = useState<BodyHistory | null | undefined>(undefined);

  const load = useCallback(async (days: number) => {
    setH(undefined);
    // 90 days so that 30 / 90 also have the 7 days before them; the page cuts what it shows
    setH(await readBodyHistory(Math.max(days, 14)));
  }, []);
  useEffect(() => {
    askBodyPage().finally(() => load(+range));
  }, [range, load]);

  const hm = (m: number) => (ar ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`);
  const shown = useMemo(() => (h ? h.days.slice(-+range) : []), [h, range]);
  const today = shown[shown.length - 1];
  const before = h ? h.days.slice(-8, -1) : [];

  const fmtDay = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

  const header = (
    <Rise i={0}>
      <Row gap={12}>
        <IconBtn name="back" mirror onPress={goBack} label={ar ? 'رجوع' : 'Back'} />
        <View style={{ flex: 1 }}>
          <Txt v="display" size={22}>
            {L('title')}
          </Txt>
          <Txt size={11.5} muted>
            {fmtDay(today?.day ?? new Date().toISOString().slice(0, 10))}
          </Txt>
        </View>
      </Row>
    </Rise>
  );

  if (h === undefined)
    return (
      <Screen>
        {header}
        <View style={{ paddingVertical: sc(60), alignItems: 'center' }}>
          <ActivityIndicator color={c.limeText} />
        </View>
      </Screen>
    );
  if (h === null || !today)
    return (
      <Screen>
        {header}
        <Card>
          <Txt size={13} muted>
            {L('needBuild')}
          </Txt>
        </Card>
      </Screen>
    );

  // --- today against the person's own last 7 days ---
  const hrvN = normal(before.map((x) => x.hrv));
  const rhrN = normal(before.map((x) => x.restingHr));
  const r = readiness({
    sleepMin: today.sleep.total,
    restingHr: today.restingHr,
    restingHrAvg: rhrN?.avg ?? 0,
    hrv: today.hrv,
    hrvAvg: hrvN?.avg ?? 0,
    exerciseMin: today.exerciseMin,
  });
  const tag = (v: number, nn: ReturnType<typeof normal>, higherBetter: boolean): 'better' | 'norm' | 'lower' | null => {
    if (!v || !nn) return null;
    if (v > nn.hi) return higherBetter ? 'better' : 'lower';
    if (v < nn.lo) return higherBetter ? 'lower' : 'better';
    return 'norm';
  };
  const sleepTag = today.sleep.total ? (today.sleep.total >= 420 ? 'norm' : 'lower') : null;
  const verdictColor = r === 'push' ? c.limeText : r === 'easy' ? c.orange : c.fg;

  const sig = (label: string, value: string, t: 'better' | 'norm' | 'lower' | null) => (
    <View style={{ flex: 1, paddingVertical: sc(10), paddingHorizontal: sc(8), borderRadius: sc(14), backgroundColor: c.panel2, gap: sc(4) }}>
      <Txt size={10} muted numberOfLines={1}>
        {label}
      </Txt>
      <Txt v="num" latin size={18} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      {t ? (
        <View style={{ alignSelf: d.alignStart, paddingHorizontal: sc(8), paddingVertical: sc(2), borderRadius: 999, backgroundColor: t === 'better' ? c.lime : t === 'lower' ? `${c.orange}33` : c.line }}>
          <Txt size={9.5} w={800} color={t === 'better' ? c.onLime : t === 'lower' ? c.orange : c.muted}>
            {L(t)}
          </Txt>
        </View>
      ) : null}
    </View>
  );

  // --- sleep ---
  const nights = shown.filter((x) => x.sleep.total > 0);
  const sleepAvg = Math.round(mean(nights.map((x) => x.sleep.total)));
  const s = today.sleep;
  const staged = s.deep + s.core + s.rem > 0;

  // --- exercise / steps ---
  const exHit = shown.filter((x) => x.exerciseMin >= 30).length;
  const stepsAvg = Math.round(mean(shown.map((x) => x.steps)));

  const hrvMsg = !today.hrv || !hrvN ? null : today.hrv > hrvN.hi ? 'hrvUp' : today.hrv < hrvN.lo ? 'hrvDown' : 'hrvIn';
  const rhrMsg = !today.restingHr || !rhrN ? null : today.restingHr > rhrN.hi ? 'rhrUp' : today.restingHr < rhrN.lo ? 'rhrDown' : 'rhrIn';

  const sources = sourceLine(h.sources, L('yourWatch'));

  return (
    <Screen>
      {header}

      {/* the verdict */}
      <Rise i={1}>
        <View style={{ borderRadius: sc(22), padding: sc(16), gap: sc(8), backgroundColor: r === 'push' ? (c.bg === '#020C0F' ? '#1C2110' : '#EAF7B4') : c.panel, borderWidth: 1, borderColor: r === 'push' ? c.limeText : c.line }}>
          <Row gap={6}>
            <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: verdictColor }} />
            <Txt size={12} w={800} color={verdictColor}>
              {L(r)}
            </Txt>
          </Row>
          <Txt w={800} size={18}>
            {L(`${r}D` as 'pushD')}
          </Txt>
          <Txt size={11} muted>
            {L('notMed')}
          </Txt>
          <Row gap={8} style={{ marginTop: sc(4) }}>
            {sig(L('sleep'), s.total ? hm(s.total) : '–', sleepTag)}
            {sig(L('hrvS'), today.hrv ? String(today.hrv) : '–', tag(today.hrv, hrvN, true))}
            {sig(L('rhrS'), today.restingHr ? String(today.restingHr) : '–', tag(today.restingHr, rhrN, false))}
          </Row>
        </View>
      </Rise>

      <Rise i={2}>
        <Seg
          options={[
            { value: '7', label: L('d7') },
            { value: '30', label: L('d30') },
            { value: '90', label: L('d90') },
          ]}
          value={range}
          onChange={setRange}
        />
      </Rise>

      {/* sleep */}
      <Rise i={3}>
        <Card>
          <Dot color={c.blue} label={L('sleep')} />
          {s.total ? (
            <Row gap={6} align="flex-end" style={{ marginTop: sc(6) }}>
              <Txt v="num" latin size={30}>
                {hm(s.total)}
              </Txt>
              <Txt size={11.5} muted style={{ marginBottom: sc(5) }}>
                {L('lastNight')}
              </Txt>
            </Row>
          ) : (
            <Txt size={12.5} muted style={{ marginTop: sc(6) }}>
              {L('noSleep')}
            </Txt>
          )}
          {staged ? (
            <>
              <View style={{ flexDirection: d.row, height: sc(8), borderRadius: 999, overflow: 'hidden', marginTop: sc(10), gap: 2 }}>
                {[
                  [s.deep, '#2E7BD6'],
                  [s.core, c.blue],
                  [s.rem, '#9CCBFF'],
                  [s.awake, c.red],
                ].map(([v, col], i) => (Number(v) > 0 ? <View key={i} style={{ flex: Number(v), backgroundColor: String(col) }} /> : null))}
              </View>
              <View style={{ flexDirection: d.row, flexWrap: 'wrap', marginTop: sc(8), rowGap: sc(4) }}>
                {(
                  [
                    ['deep', s.deep, '#2E7BD6'],
                    ['core', s.core, c.blue],
                    ['rem', s.rem, '#9CCBFF'],
                    ['awake', s.awake, c.red],
                  ] as const
                ).map(([k, v, col]) => (
                  <View key={k} style={{ width: '50%', flexDirection: d.row, alignItems: 'center', gap: sc(6), paddingEnd: sc(10) }}>
                    <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: col }} />
                    <Txt size={11.5} muted style={{ flex: 1 }}>
                      {L(k)}
                    </Txt>
                    <Txt size={11.5} w={800} latin>
                      {hm(v)}
                    </Txt>
                  </View>
                ))}
              </View>
            </>
          ) : null}
          {nights.length ? (
            <>
              <Bars days={shown} value={(x) => x.sleep.total} goal={450} hi={c.blue} lo={`${c.blue}55`} lang={lang} />
              <Txt size={11} muted style={{ marginTop: sc(8) }}>
                {L('sleepAvg', { n: n(nights.length), x: hm(sleepAvg) })}
              </Txt>
            </>
          ) : null}
        </Card>
      </Rise>

      {/* HRV */}
      <Rise i={4}>
        <Card>
          <Row between>
            <Dot color={c.limeText} label={L('hrv')} />
            {tag(today.hrv, hrvN, true) ? <Tag t={tag(today.hrv, hrvN, true)!} /> : null}
          </Row>
          <BigNum value={today.hrv} unit="ms" />
          <LineChart days={shown} value={(x) => x.hrv} band={hrvN} color={c.limeText} />
          {hrvMsg && hrvN ? (
            <Txt size={11.5} muted style={{ marginTop: sc(8) }}>
              {L(hrvMsg, { a: n(hrvN.lo), b: n(hrvN.hi) })}
            </Txt>
          ) : null}
        </Card>
      </Rise>

      {/* resting heart */}
      <Rise i={5}>
        <Card>
          <Row between>
            <Dot color={c.orange} label={L('rhr')} />
            {tag(today.restingHr, rhrN, false) ? <Tag t={tag(today.restingHr, rhrN, false)!} /> : null}
          </Row>
          <BigNum value={today.restingHr} unit={ar ? 'نبضة/د' : 'bpm'} />
          <LineChart days={shown} value={(x) => x.restingHr} band={rhrN} color={c.orange} />
          {rhrMsg && rhrN ? (
            <Txt size={11.5} muted style={{ marginTop: sc(8) }}>
              {L(rhrMsg, { a: n(rhrN.lo), b: n(rhrN.hi) })}
            </Txt>
          ) : null}
        </Card>
      </Rise>

      {/* exercise minutes */}
      <Rise i={6}>
        <Card>
          <Dot color={c.orange} label={L('ex')} />
          <Row gap={6} align="flex-end" style={{ marginTop: sc(6) }}>
            <Txt v="num" latin size={30}>
              {today.exerciseMin}
            </Txt>
            <Txt size={11.5} muted style={{ marginBottom: sc(5) }}>
              {L('exToday')}
            </Txt>
          </Row>
          <Bars days={shown} value={(x) => x.exerciseMin} goal={30} hi={c.orange} lo={`${c.orange}40`} lang={lang} />
          <Txt size={11} muted style={{ marginTop: sc(8) }}>
            {L('exNote', { x: n(exHit), n: n(shown.length) })}
          </Txt>
        </Card>
      </Rise>

      {/* steps */}
      <Rise i={7}>
        <Card>
          <Row between align="flex-start">
            <View>
              <Dot color={c.fg} label={L('steps')} />
              <Txt v="num" latin size={30} style={{ marginTop: sc(6) }}>
                {today.steps.toLocaleString('en-US')}
              </Txt>
              <Txt size={11} muted>
                {L('stepsAvg', { n: n(shown.length), x: stepsAvg.toLocaleString('en-US') })}
              </Txt>
            </View>
            <View style={{ alignItems: d.alignEnd, marginTop: sc(22) }}>
              <Txt v="num" latin size={22} color={c.orange}>
                {today.kcal}
              </Txt>
              <Txt size={11} muted>
                {L('kcal')}
              </Txt>
            </View>
          </Row>
          <Bars days={shown} value={(x) => x.steps} hi={c.lime} lo={c.line} lang={lang} />
        </Card>
      </Rise>

      {/* workouts */}
      <Rise i={8}>
        <Card>
          <Txt w={800} size={13.5}>
            {L('wk')}
          </Txt>
          {h.workouts.filter((w) => w.start.slice(0, 10) >= shown[0].day).length ? (
            h.workouts
              .filter((w) => w.start.slice(0, 10) >= shown[0].day)
              .slice(0, 6)
              .map((w, i) => <WorkoutRow key={`${w.start}${i}`} w={w} today={today.day} yday={h.days[h.days.length - 2]?.day} />)
          ) : (
            <Txt size={12} muted style={{ marginTop: sc(6) }}>
              {L('wkNone')}
            </Txt>
          )}
        </Card>
      </Rise>

      <Rise i={9}>
        <Card>
          <Txt w={800} size={13}>
            {L('how')}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(4), lineHeight: sc(17) }}>
            {L('howTxt')}
          </Txt>
        </Card>
      </Rise>

      <Rise i={10}>
        <Row between style={{ paddingHorizontal: sc(14), paddingVertical: sc(12), borderRadius: sc(16), borderWidth: 1, borderColor: c.line, borderStyle: 'dashed' }}>
          <Txt size={11.5} muted style={{ flex: 1 }}>
            {L(Platform.OS === 'android' ? 'fromA' : 'from')}{' '}
            <Txt size={11.5} w={800} latin>
              {sources}
            </Txt>
          </Txt>
          {Platform.OS === 'ios' ? (
            <Press onPress={() => Linking.openURL('x-apple-health://').catch(() => {})} accessibilityLabel={L('manage')}>
              <Txt size={11.5} w={800} lime>
                {L('manage')}
              </Txt>
            </Press>
          ) : null}
        </Row>
      </Rise>
    </Screen>
  );
}

function WorkoutRow({ w, today, yday }: { w: WatchWorkout; today: string; yday?: string }) {
  const { c, lang, n } = useUI();
  const d = useDir();
  const L = useL(W);
  const ar = lang === 'ar';
  const t = new Date(w.start);
  const local = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const when = local === today ? L('today') : local === yday ? L('yday') : t.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const k = KIND[w.kind];
  return (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12), paddingVertical: sc(10), borderTopWidth: 1, borderTopColor: c.line, marginTop: sc(8) }}>
      <View style={{ width: sc(36), height: sc(36), borderRadius: sc(12), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={k === 'walk' || k === 'hike' || k === 'run' ? 'steps' : k === 'strength' || !k ? 'train' : 'heart'} size={sc(17)} color={c.limeText} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w={800} size={13.5}>
          {L(k ?? 'workout')}
        </Txt>
        <Txt size={11} muted>
          {when}
        </Txt>
      </View>
      <View style={{ alignItems: d.alignEnd }}>
        <Txt w={800} size={14} latin>
          {L('min', { x: n(w.min) })}
        </Txt>
        {w.kcal ? (
          <Txt size={11} muted latin>
            {L('kcalN', { x: n(w.kcal) })}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

/** "Apple Watch, Whoop": the devices and apps the numbers came from (never the person's device name). */
function sourceLine(names: string[], fallback: string) {
  const out = new Set<string>();
  for (const raw of names) {
    const s = raw.toLowerCase();
    if (s.includes('watch')) out.add('Apple Watch');
    else if (s.includes('iphone')) out.add('iPhone');
    else if (/whoop|oura|garmin|fitbit|polar|samsung|withings|coros|suunto|amazfit|zepp|ultrahuman/.test(s)) out.add(raw.split(' ')[0]);
  }
  return out.size ? [...out].slice(0, 3).join(', ') : fallback;
}

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={6}>
      <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: color }} />
      <Txt w={800} size={12.5}>
        {label}
      </Txt>
    </Row>
  );
}

function Tag({ t }: { t: 'better' | 'norm' | 'lower' }) {
  const { c } = useUI();
  const L = useL(W);
  return (
    <View style={{ paddingHorizontal: sc(9), paddingVertical: sc(3), borderRadius: 999, backgroundColor: t === 'better' ? c.lime : t === 'lower' ? `${c.orange}33` : c.panel2 }}>
      <Txt size={10} w={800} color={t === 'better' ? c.onLime : t === 'lower' ? c.orange : c.muted}>
        {L(t)}
      </Txt>
    </View>
  );
}

function BigNum({ value, unit }: { value: number; unit: string }) {
  return (
    <Row gap={6} align="flex-end" style={{ marginTop: sc(6) }}>
      <Txt v="num" latin size={30}>
        {value ? String(value) : '–'}
      </Txt>
      <Txt size={11.5} muted style={{ marginBottom: sc(5) }}>
        {unit}
      </Txt>
    </Row>
  );
}

/** Bars, oldest first; today in full colour. 7 days get weekday letters, longer ranges a few dates. */
function Bars({ days, value, goal, hi, lo, lang }: { days: BodyDay[]; value: (x: BodyDay) => number; goal?: number; hi: string; lo: string; lang: 'en' | 'ar' }) {
  const { c } = useUI();
  const d = useDir();
  const [w, setW] = useState(0);
  const H = sc(70);
  const vals = days.map(value);
  const max = Math.max(...vals, goal ? goal * 1.15 : 0, 1);
  const gap = days.length <= 7 ? sc(8) : days.length <= 30 ? sc(3) : sc(1);
  const bw = w ? (w - gap * (days.length - 1)) / days.length : 0;
  const label = (s: string) =>
    days.length <= 7
      ? new Date(`${s}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'narrow' })
      : new Date(`${s}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
  const marks = days.length <= 7 ? days.map((_, i) => i) : [0, Math.floor((days.length - 1) / 2), days.length - 1];
  return (
    <View style={{ marginTop: sc(12) }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <View style={{ transform: d.mirror }}>
          <Svg width={w} height={H}>
            {vals.map((v, i) => {
              const bh = Math.max(sc(3), (v / max) * H);
              const last = i === vals.length - 1;
              return <Rect key={i} x={i * (bw + gap)} y={H - bh} width={Math.max(1, bw)} height={bh} rx={Math.min(sc(6), bw / 2)} fill={last || (goal && v >= goal) ? hi : lo} />;
            })}
            {goal ? <Line x1={0} x2={w} y1={H - (goal / max) * H} y2={H - (goal / max) * H} stroke={c.muted} strokeWidth={1} strokeDasharray="4 4" /> : null}
          </Svg>
        </View>
      ) : (
        <View style={{ height: H }} />
      )}
      <View style={{ flexDirection: d.row, marginTop: sc(6), height: sc(14) }}>
        {days.length <= 7
          ? days.map((x, i) => (
              <Txt key={x.day} size={9.5} muted w={i === days.length - 1 ? 800 : 500} align="center" style={{ flex: 1 }}>
                {label(x.day)}
              </Txt>
            ))
          : marks.map((i, k) => (
              <Txt key={i} size={9.5} muted latin align={k === 0 ? 'start' : k === 2 ? 'end' : 'center'} style={{ flex: 1 }}>
                {label(days[i].day)}
              </Txt>
            ))}
      </View>
    </View>
  );
}

/** A line over the days with the person's normal as a soft band; today is the dot at the end. */
function LineChart({ days, value, band, color }: { days: BodyDay[]; value: (x: BodyDay) => number; band: { lo: number; hi: number } | null; color: string }) {
  const { c } = useUI();
  const d = useDir();
  const L = useL(W);
  const [w, setW] = useState(0);
  const H = sc(90);
  const pts = days.map((x, i) => ({ i, v: value(x) })).filter((p) => p.v > 0);
  if (pts.length < 2)
    return (
      <Txt size={11.5} muted style={{ marginTop: sc(8) }}>
        {L('noData')}
      </Txt>
    );
  const vs = pts.map((p) => p.v).concat(band ? [band.lo, band.hi] : []);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const pad = Math.max(2, (hi - lo) * 0.15);
  const y = (v: number) => H - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * H;
  const x = (i: number) => (days.length === 1 ? w : (i / (days.length - 1)) * (w - sc(6)));
  const path = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <View style={{ marginTop: sc(12) }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <View style={{ transform: d.mirror }}>
          <Svg width={w} height={H}>
            {band ? <Rect x={0} y={y(band.hi)} width={w} height={Math.max(2, y(band.lo) - y(band.hi))} fill={`${color}22`} /> : null}
            <Path d={path} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {last.i === days.length - 1 ? <Circle cx={x(last.i)} cy={y(last.v)} r={sc(4)} fill={color} stroke={c.panel} strokeWidth={2} /> : null}
          </Svg>
        </View>
      ) : (
        <View style={{ height: H }} />
      )}
      {band ? (
        <Row gap={6} style={{ marginTop: sc(6) }}>
          <View style={{ width: sc(14), height: sc(8), borderRadius: 2, backgroundColor: `${color}33` }} />
          <Txt size={10.5} muted>
            {L('band')}
          </Txt>
        </Row>
      ) : null}
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
