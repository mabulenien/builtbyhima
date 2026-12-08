import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Row, success } from '../components/ui';
import { goBack } from '../data/nav';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { getLive, publishLive, subscribeLive } from '../state/live';
import { sc } from '../theme/scale';

// The cardio at the end of the workout: same live state as the watch (start time, heart rate),
// then Finish workout opens the report.
export default function CardioRun() {
  const { day, ex } = useLocalSearchParams<{ day?: string; ex?: string }>();
  const { c, t, n, lang, set } = useApp();
  const { findDay } = useData();
  const planDay = ex ? findDay(ex, day) : undefined;
  const minutes = planDay?.cardio?.minutes ?? 0;
  const [, tick] = useState(0);
  const [live, setLive] = useState(getLive());

  useEffect(() => {
    // opened without the cardio started (e.g. from the watch): start it now
    if (!getLive().cardioStart) publishLive({ active: true, current: 'cardio', cardioStart: Date.now() });
    // finished on the watch: WatchSync opens the report
    const off = subscribeLive((s) => setLive({ ...s }));
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => {
      off();
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = live.cardioStart || getLive().cardioStart || Date.now();
  const secs = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const goal = minutes * 60;
  const p = goal > 0 ? Math.min(1, secs / goal) : 0;
  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, '0');
  const R = 96;
  const L = 2 * Math.PI * R;

  const finish = () => {
    const startedAt = getLive().startedAt;
    // under a minute is a tap through, not cardio: the workout still ends, the cardio is not logged
    if (secs >= 60) set({ cardioDone: true, cardioMin: Math.round(secs / 60) });
    publishLive({ active: false, current: '', restEnd: 0, restTotal: 0, cardioStart: 0 });
    success();
    if (router.canDismiss()) router.dismissAll();
    router.push(`/report?day=${day ?? ''}&ex=${ex ?? ''}&start=${startedAt ?? ''}` as never);
  };

  return (
    <Screen gap={16} footer={<Btn title={t('ex.finish')} onPress={finish} />}>
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <View />
      </Row>
      <Txt v="display" size={30}>
        {t('cardio.title')}
      </Txt>
      {planDay?.cardio ? (
        <Txt size={13} muted>
          {planDay.cardio[lang]}
        </Txt>
      ) : null}
      <View style={{ alignItems: 'center', marginTop: sc(10) }}>
        <View style={{ width: sc(230), height: sc(230), alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={sc(230)} height={sc(230)} viewBox="0 0 230 230" style={{ position: 'absolute' }}>
            <Circle cx={115} cy={115} r={R} stroke={c.lime} strokeOpacity={0.22} strokeWidth={10} fill="none" />
            <Circle
              cx={115}
              cy={115}
              r={R}
              stroke={c.lime}
              strokeWidth={10}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${L} ${L}`}
              strokeDashoffset={L * (1 - p)}
              transform="rotate(-90 115 115)"
            />
          </Svg>
          <Txt v="num" latin size={56}>
            {`${mm}:${ss}`}
          </Txt>
          {minutes > 0 ? (
            <Txt size={12} muted>
              {t('run.of', { n: n(minutes) })}
            </Txt>
          ) : null}
        </View>
      </View>
      {live.hr ? (
        <Card>
          <Row gap={8}>
            <Icon name="heart" size={sc(16)} color="#FF4D5E" />
            <Txt v="num" latin size={22}>
              {String(live.hr)}
            </Txt>
            <Txt size={12} muted>
              {t('run.bpm')}
            </Txt>
          </Row>
        </Card>
      ) : null}
    </Screen>
  );
}
