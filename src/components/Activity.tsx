import AsyncStorage from '@react-native-async-storage/async-storage';
import { Visual } from './Visual';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { useL } from '../i18n/local';
import { connectHealth, DayActivity, healthAsked, readActivity, readiness, readTodayBody, syncActivity, syncBody, TodayBody } from '../lib/health';
import { useApp, useDir, useUI } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Label, Txt } from './Txt';
import { Btn, Card, Pill, Row } from './ui';

const W = {
  title: ['Activity', 'النشاط'],
  steps: ['steps', 'خطوة'],
  kcal: ['active kcal', 'سعرة نشطة'],
  today: ['Today', 'اليوم'],
  avg: ['7-day average {x}', 'متوسط 7 أيام {x}'],
  connectIos: ['Connect Apple Health', 'اربط Apple Health'],
  connectAndroid: ['Connect Health Connect', 'اربط Health Connect'],
  connectD: ['Steps and calories from your phone and watch', 'الخطوات والسعرات من هاتفك وساعتك'],
  sample: ['Sample', 'مثال'],
  needBuild: ['Reading health data works in the App Store version of the app.', 'قراءة البيانات الصحية تعمل في نسخة المتجر من التطبيق.'],
  denied: ['Allow steps and calories in your phone settings to see them here.', 'اسمح بالخطوات والسعرات من إعدادات هاتفك لتظهر هنا.'],
  watch: ['Apple Watch', 'Apple Watch'],
  body: ["Today's body", 'جسمك اليوم'],
  sleep: ['sleep', 'نوم'],
  rhr: ['resting heart', 'نبض الراحة'],
  hrv: ['HRV', 'تقلب النبض'],
  exMin: ['exercise min', 'دقائق تمرين'],
  push: ['Well recovered. A good day to push your weights.', 'تعافيت جيدًا. يوم مناسب لزيادة الأوزان.'],
  normal: ['Normal day. Train as planned.', 'يوم عادي. تمرّن كما هو مخطط.'],
  easy: ['Your body is tired. Keep today’s weights, no new records.', 'جسمك متعب. حافظ على أوزانك اليوم دون محاولة أرقام جديدة.'],
  notMed: ['A general guide from your watch data, not medical advice.', 'إرشاد عام من بيانات ساعتك، وليس نصيحة طبية.'],
  vsAvg: ['vs 7-day avg {x}', 'مقابل متوسط 7 أيام {x}'],
  from: ['From Apple Health: Apple Watch, Whoop, Garmin, Oura and more', 'من Apple Health: Apple Watch وWhoop وGarmin وOura وغيرها'],
  fromAndroid: ['From Health Connect: Samsung, Fitbit, Garmin, Whoop and more', 'من Health Connect: Samsung وFitbit وGarmin وWhoop وغيرها'],
  allow: ['Allow sleep and heart data', 'اسمح ببيانات النوم والقلب'],
  noData: ['Connected. Your steps and calories show here as soon as Apple Health has them.', 'تم الربط. تظهر خطواتك وسعراتك هنا فور توفّرها في Apple Health.'],
  noDataAndroid: ['Connected. Your steps and calories show here as soon as Health Connect has them.', 'تم الربط. تظهر خطواتك وسعراتك هنا فور توفّرها في Health Connect.'],
  noBody: ['No sleep or heart data yet. Wear your watch or ring to bed and it shows here in the morning.', 'لا توجد بيانات نوم أو نبض بعد. ارتدِ ساعتك أو خاتمك أثناء النوم، وستظهر هنا في الصباح.'],
  settings: ['To change what BBH may read: Settings › Health › Data Access & Devices › BBH.', 'لتغيير ما يقرؤه BBH: الإعدادات › الصحة › الوصول إلى البيانات والأجهزة › BBH.'],
  bodyD: ['Sleep, resting heart rate and HRV from your watch or ring, and how hard to train today.', 'النوم ونبض الراحة وتقلب النبض من ساعتك أو خاتمك، ومدى قوة تمرينك اليوم.'],
} as const;

const KEY = 'bbh:health-on';
const KEY_BODY = 'bbh:health-body-asked';
let lastBodySync = 0;
const EMPTY: TodayBody = { sleepMin: 0, restingHr: 0, restingHrAvg: 0, hrv: 0, hrvAvg: 0, exerciseMin: 0 };

/** Steps + active calories: real numbers once connected; nothing (no sample numbers) before that. */
export function useActivity() {
  const { session } = useData();
  const uid = session?.user.id ?? null;
  const [on, setOn] = useState(false);
  const [days, setDays] = useState<DayActivity[] | null>(null);

  const load = useCallback(async () => {
    const r = await readActivity(7);
    if (r) {
      setDays(r);
      if (uid) {
        syncActivity(uid, r);
        // sleep and heart too, once the person allowed them (for Hima's recovery view); at most every 3 hours
        AsyncStorage.getItem(KEY_BODY).then((asked) => {
          if (asked !== '1' || Date.now() - lastBodySync < 3 * 3600000) return;
          lastBodySync = Date.now();
          syncBody(uid);
        });
      }
    }
  }, [uid]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === '1') {
        setOn(true);
        load();
      }
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') AsyncStorage.getItem(KEY).then((v) => {
        if (v === '1') load();
      });
    });
    return () => sub.remove();
  }, [load]);

  const connect = useCallback(async () => {
    const st = await connectHealth();
    if (st === 'ready') {
      await AsyncStorage.setItem(KEY, '1');
      setOn(true);
      await load();
    }
    return st;
  }, [load]);

  const real = on && !!days;
  // connected once on this phone: never offer the Apple sheet again (it would show nothing anyway)
  return { on, real, days: real ? days! : ([] as DayActivity[]), connect };
}

export function ActivityCard() {
  const { c, n, showToast, lang } = useApp();
  const d = useDir();
  const L = useL(W);
  const { on, real, days, connect } = useActivity();
  const today = days[days.length - 1];
  const avg = days.length ? Math.round(days.reduce((s, x) => s + x.steps, 0) / days.length) : 0;
  const max = Math.max(...days.map((x) => x.steps), 1);
  const goal = 10000;
  const wd = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'narrow' });

  // connected, nothing to show yet: say so, no button (owner, Dec 20: ask once, never again)
  if (on && (!real || !today)) {
    return (
      <Card>
        <Row gap={6}>
          <Icon name="watch" size={sc(15)} color={c.limeText} />
          <Label>{L('title')}</Label>
        </Row>
        <Txt size={12} muted style={{ marginTop: sc(6) }}>
          {L(Platform.OS === 'android' ? 'noDataAndroid' : 'noData')}
        </Txt>
      </Card>
    );
  }
  // not connected yet: no sample numbers, just what it is and one button
  if (!real || !today) {
    return (
      <Card>
        <Row gap={6}>
          <Icon name="watch" size={sc(15)} color={c.limeText} />
          <Label>{L('title')}</Label>
        </Row>
        <Row gap={12} style={{ marginTop: sc(8) }}>
          <Visual name="health" ratio={4 / 5} radius={14} style={{ width: sc(84) }} />
          <Txt size={12} muted style={{ flex: 1, lineHeight: sc(18) }}>
            {L('connectD')}
          </Txt>
        </Row>
        <Btn
          small
          stretch
          ghost
          icon="heart"
          title={L(Platform.OS === 'android' ? 'connectAndroid' : 'connectIos')}
          style={{ marginTop: sc(12) }}
          onPress={async () => {
            const st = await connect();
            if (st === 'unavailable') showToast(L('needBuild'));
            else if (st === 'denied') showToast(L('denied'));
          }}
        />
      </Card>
    );
  }

  return (
    <Card onPress={() => router.push('/body' as never)}>
      <Row between>
        <Row gap={6}>
          <Icon name="watch" size={sc(15)} color={c.limeText} />
          <Label>{L('title')}</Label>
        </Row>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(14)} color={c.muted} />
        </View>
      </Row>
      <Row gap={12} align="flex-end" style={{ marginTop: sc(8) }}>
        <View style={{ flex: 1 }}>
          <Txt v="num" size={28}>
            {n(today.steps.toLocaleString('en-US'))}
          </Txt>
          <Txt size={11} muted>
            {L('steps')} · {L('avg', { x: n(avg.toLocaleString('en-US')) })}
          </Txt>
        </View>
        <View style={{ alignItems: d.alignEnd }}>
          <Row gap={4}>
            <Icon name="fire" size={sc(14)} color={c.orange} />
            <Txt v="num" size={22}>
              {n(today.kcal)}
            </Txt>
          </Row>
          <Txt size={11} muted>
            {L('kcal')}
          </Txt>
        </View>
      </Row>
      {/* last 7 days, today on the end */}
      <View style={{ flexDirection: d.row, alignItems: 'flex-end', gap: sc(6), height: sc(62), marginTop: sc(10) }}>
        {days.map((x, i) => {
          const last = i === days.length - 1;
          return (
            <View key={x.day} style={{ flex: 1, alignItems: 'center', gap: sc(4) }}>
              <View
                style={{
                  width: '100%',
                  height: Math.max(sc(4), (x.steps / max) * sc(44)),
                  borderRadius: sc(6),
                  backgroundColor: x.steps >= goal ? c.lime : last ? c.limeText : c.line,
                  opacity: last || x.steps >= goal ? 1 : 0.9,
                }}
              />
              <Txt size={9} muted>
                {wd(x.day)}
              </Txt>
            </View>
          );
        })}
      </View>
      {real ? null : (
        <Btn
          small
          stretch
          ghost
          icon="heart"
          title={L(Platform.OS === 'android' ? 'connectAndroid' : 'connectIos')}
          style={{ marginTop: sc(12) }}
          onPress={async () => {
            const st = await connect();
            if (st === 'unavailable') showToast(L('needBuild'));
            else if (st === 'denied') showToast(L('denied'));
          }}
        />
      )}
    </Card>
  );
}

/** Sleep, resting heart rate and HRV from any watch or ring, with one plain line on how hard to train. */
export function TodayBodyCard() {
  const { c, n } = useUI();
  const d = useDir();
  const L = useL(W);
  const { on, connect } = useActivity();
  const [b, setB] = useState<TodayBody | null>(null);

  const load = useCallback(() => {
    // a failed read still shows the card, with the Allow button
    readTodayBody().then((x) => setB(x ?? EMPTY));
  }, []);
  useEffect(() => {
    if (!on) return;
    // people who connected before the one full request get asked once more, then never again
    healthAsked().then(async (asked) => {
      await AsyncStorage.setItem(KEY_BODY, '1');
      if (!asked) await connectHealth();
      load();
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') load();
    });
    return () => sub.remove();
  }, [on, load]);

  // connected, first read still running
  if (on && !b) return null;
  if (!on || !b) {
    // not connected yet: say what this card gives and offer to connect
    return (
      <Card>
        <Row gap={6}>
          <Icon name="heart" size={sc(15)} color={c.limeText} />
          <Label>{L('body')}</Label>
        </Row>
        <Txt size={12.5} muted style={{ marginTop: sc(6) }}>
          {L('bodyD')}
        </Txt>
        <Btn small stretch ghost icon="heart" title={L(Platform.OS === 'android' ? 'connectAndroid' : 'connectIos')} style={{ marginTop: sc(10) }} onPress={() => connect().then(load)} />
      </Card>
    );
  }
  const r = readiness(b);
  const h = Math.floor(b.sleepMin / 60);
  const m = String(b.sleepMin % 60).padStart(2, '0');
  const cell = (value: string, label: string, sub?: string) => (
    <View style={{ flex: 1 }}>
      <Txt v="num" latin size={20}>
        {value}
      </Txt>
      <Txt size={10.5} muted>
        {label}
      </Txt>
      {sub ? (
        <Txt size={9.5} muted style={{ opacity: 0.8 }}>
          {sub}
        </Txt>
      ) : null}
    </View>
  );
  return (
    <Card onPress={() => router.push('/body' as never)}>
      <Row between>
        <Row gap={6}>
          <Icon name="heart" size={sc(15)} color={c.limeText} />
          <Label>{L('body')}</Label>
        </Row>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(14)} color={c.muted} />
        </View>
      </Row>
      {r === 'unknown' ? (
        // nothing read yet: Apple never says if sleep or heart was refused, so explain instead of asking again
        <Txt size={12} muted style={{ marginTop: sc(8), lineHeight: sc(17) }}>
          {L('noBody')} {Platform.OS === 'ios' ? L('settings') : ''}
        </Txt>
      ) : (
        <>
          <Txt w={700} size={14} style={{ marginTop: sc(8) }} color={r === 'easy' ? c.orange : c.fg}>
            {L(r)}
          </Txt>
          <Txt size={11} muted style={{ marginTop: sc(2) }}>
            {L('notMed')}
          </Txt>
          <Row gap={10} style={{ marginTop: sc(10) }} align="flex-start">
            {cell(b.sleepMin ? `${h}:${m}` : '–', L('sleep'))}
            {cell(b.restingHr ? String(b.restingHr) : '–', L('rhr'), b.restingHrAvg ? L('vsAvg', { x: n(b.restingHrAvg) }) : undefined)}
            {cell(b.hrv ? String(b.hrv) : '–', L('hrv'), b.hrvAvg ? L('vsAvg', { x: n(b.hrvAvg) }) : undefined)}
            {cell(String(b.exerciseMin), L('exMin'))}
          </Row>
        </>
      )}
      <Txt size={10} muted style={{ marginTop: sc(10) }}>
        {L(Platform.OS === 'android' ? 'fromAndroid' : 'from')}
      </Txt>
    </Card>
  );
}
