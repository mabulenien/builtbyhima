import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { NotifPrompt } from '../components/NotifPrompt';
import { Btn, Card, Rise, Row } from '../components/ui';
import { useApp, useUI } from '../state/app';
import { dayList, useData } from '../state/data';
import { heartReadings, workoutDate } from '../state/live';
import { sc } from '../theme/scale';

// The workout report, shown the moment a workout is finished (on the phone or on the watch).
export default function Report() {
  const { day, ex, start, date: dateParam } = useLocalSearchParams<{ day?: string; ex?: string; start?: string; date?: string }>();
  const { c, t, n, lang, cardioDone, cardioMin } = useApp();
  const { findDay, todaySets, bestOf } = useData();
  const planDay = ex ? findDay(ex, day) : undefined;
  const list = planDay ? dayList(planDay) : [];
  // the day the workout started, captured before the live state was ended (a workout past midnight
  // would otherwise look for its sets on the new day and show an empty report)
  const [date] = useState(() => (dateParam && /^\d{4}-\d\d-\d\d$/.test(dateParam) ? dateParam : workoutDate()));
  // fixed when the screen opens, so the minutes don't keep counting
  const [now] = useState(Date.now());

  const rows = list
    .map((e) => {
      const sets = todaySets(e.id, date);
      const volume = sets.reduce((a, s) => a + s.kg * s.reps, 0);
      const top = sets.reduce((b, s) => (s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps) ? s : b), { kg: 0, reps: 0 });
      // a record beats the best set ever logged before (not only last time)
      const prev = bestOf(e.id);
      const record = !!prev && prev.kg > 0 && top.kg > 0 && (top.kg > prev.kg || (top.kg === prev.kg && top.reps > prev.reps));
      return { e, sets, volume, top, record };
    })
    .filter((r) => r.sets.length > 0);

  const sets = rows.reduce((a, r) => a + r.sets.length, 0);
  const lifted = Math.round(rows.reduce((a, r) => a + r.volume, 0));
  const records = rows.filter((r) => r.record).length;
  const began = Number(start) || 0;
  const minutes = began > 0 ? Math.max(1, Math.round((now - began) / 60000)) : 0;
  const hr = heartReadings();
  const avgHr = hr.length ? Math.round(hr.reduce((a, b) => a + b, 0) / hr.length) : 0;
  const title = planDay ? planDay[lang] : t('report.title');
  // nothing logged (no sets, no cardio): a plain summary, no "Workout done" and no "0 kg lifted"
  const empty = sets === 0 && !cardioDone;
  const ar = lang === 'ar';
  // sets are "مجموعة" in Arabic, with the noun agreeing with the number; "1 set" in English
  const setsLabel = (k: number) => (ar ? (k === 2 ? 'مجموعتان' : k % 100 >= 3 && k % 100 <= 10 ? 'مجموعات' : 'مجموعة') : k === 1 ? 'set' : 'sets');
  const setsCount = (k: number) =>
    ar ? (k === 1 ? 'مجموعة واحدة' : k === 2 ? 'مجموعتان' : k % 100 >= 3 && k % 100 <= 10 ? `${k} مجموعات` : k % 100 >= 11 ? `${k} مجموعةً` : `${k} مجموعة`) : `${k} ${k === 1 ? 'set' : 'sets'}`;

  const stat = (value: string, label: string, accent?: boolean) => (
    <Card style={{ flex: 1 }} padV={12} padH={12}>
      <Txt v="num" latin size={24} color={accent ? c.orange : c.fg}>
        {value}
      </Txt>
      <Txt size={11} muted>
        {label}
      </Txt>
    </Card>
  );

  return (
    <Screen
      gap={14}
      footer={
        <View style={{ gap: sc(10) }}>
          {empty ? null : <Btn title={t('report.share')} onPress={() => router.replace('/story?done=1' as never)} />}
          <Btn ghost={!empty} title={t('report.done')} onPress={() => router.replace('/(tabs)' as never)} />
        </View>
      }
    >
      <Rise>
        <Row gap={8} style={{ marginTop: sc(8) }}>
          {empty ? null : <Icon name="check" size={sc(18)} color={c.limeText} />}
          <Txt w={700} size={13} lime={!empty} muted={empty}>
            {empty ? (ar ? 'لم تُسجَّل أي مجموعة في هذا التمرين' : 'No sets were logged in this workout') : t('report.kicker')}
          </Txt>
        </Row>
        <Txt v="display" size={30} style={{ marginTop: sc(4) }}>
          {title}
        </Txt>
      </Rise>
      <Rise i={1} style={{ gap: sc(8) }}>
        <Row gap={8}>
          {lifted > 0 ? stat(lifted.toLocaleString('en-US'), t('report.lifted')) : null}
          {stat(minutes ? String(minutes) : '–', minutes === 1 && lang !== 'ar' ? 'minute' : t('report.minutes'))}
        </Row>
        {sets > 0 ? (
          <Row gap={8}>
            {stat(String(sets), setsLabel(sets))}
            {stat(String(records), t('report.records'), records > 0)}
          </Row>
        ) : null}
        {avgHr || cardioDone ? (
          <Row gap={8}>
            {avgHr ? stat(String(avgHr), t('report.avgHr')) : null}
            {cardioDone ? stat(String(cardioMin ?? planDay?.cardio?.minutes ?? 0), t('report.cardio')) : null}
          </Row>
        ) : null}
        {hr.length > 4 ? <HrGraph hr={hr} /> : null}
      </Rise>
      {/* a workout just finished: a useful moment to offer reminders (the system prompt only after a tap) */}
      {empty ? null : (
        <Rise i={1}>
          <NotifPrompt afterWorkout />
        </Rise>
      )}
      <Rise i={2} style={{ gap: sc(6) }}>
        {rows.map((r) => (
          <Card key={r.e.id} padV={10} padH={12}>
            <Row between>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13.5}>
                  {lang === 'ar' ? r.e.ar : r.e.en}
                </Txt>
                <Txt size={11.5} muted>
                  {n(`${setsCount(r.sets.length)}${r.volume > 0 ? ` · ${Math.round(r.volume)} ${t('common.kg')}` : ''}`)}
                </Txt>
              </View>
              {r.top.kg > 0 ? (
                <Txt v="num" latin size={15} color={r.record ? c.orange : c.fg}>
                  {`${r.top.kg} × ${r.top.reps}`}
                </Txt>
              ) : null}
            </Row>
          </Card>
        ))}
      </Rise>
    </Screen>
  );
}

// heart rate through the workout, from the watch readings
function HrGraph({ hr }: { hr: number[] }) {
  const { c } = useUI();
  const W = 300, H = 70;
  const pts = hr.length > 120 ? hr.filter((_, i) => i % Math.ceil(hr.length / 120) === 0) : hr;
  const lo = Math.min(...pts) - 5, hi = Math.max(...pts) + 5;
  const line = pts.map((v, i) => `${(i / (pts.length - 1)) * W},${H - ((v - lo) / (hi - lo)) * H}`).join(' ');
  return (
    <Card padV={10} padH={12}>
      <Row between>
        <Txt size={11} muted>♥ {Math.min(...hr)}–{Math.max(...hr)}</Txt>
      </Row>
      <Svg width="100%" height={sc(70)} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <Polyline points={line} fill="none" stroke={c.limeText} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    </Card>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
