import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { useL } from '../i18n/local';
import { connectHealth, DayActivity, readActivity, sampleWeek, syncActivity } from '../lib/health';
import { useApp, useDir } from '../state/app';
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
} as const;

const KEY = 'bbh:health-on';

/** Steps + active calories: real numbers once connected, a labelled sample before that. */
export function useActivity() {
  const { session } = useData();
  const uid = session?.user.id ?? null;
  const [on, setOn] = useState(false);
  const [days, setDays] = useState<DayActivity[] | null>(null);

  const load = useCallback(async () => {
    const r = await readActivity(7);
    if (r) {
      setDays(r);
      if (uid) syncActivity(uid, r);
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
  return { real, days: real ? days! : sampleWeek(), connect };
}

export function ActivityCard() {
  const { c, n, showToast, lang } = useApp();
  const d = useDir();
  const L = useL(W);
  const { real, days, connect } = useActivity();
  const today = days[days.length - 1];
  const avg = Math.round(days.reduce((s, x) => s + x.steps, 0) / days.length);
  const max = Math.max(...days.map((x) => x.steps), 1);
  const goal = 10000;
  const wd = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'narrow' });

  return (
    <Card>
      <Row between>
        <Row gap={6}>
          <Icon name="watch" size={sc(15)} color={c.limeText} />
          <Label>{L('title')}</Label>
        </Row>
        {real ? null : <Pill>{L('sample')}</Pill>}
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
