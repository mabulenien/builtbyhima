import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Row, success } from '../components/ui';
import { goBack } from '../data/nav';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { getLive, publishLive, subscribeLive } from '../state/live';
import { sc } from '../theme/scale';

/** When the cardio was paused (0 = running). Kept outside the screen, so leaving and coming back keeps the pause. */
let pausedAt = 0;

// The cardio at the end of the workout: same live state as the watch (start time, heart rate),
// then Finish workout opens the report.
export default function CardioRun() {
  const { day, ex, date } = useLocalSearchParams<{ day?: string; ex?: string; date?: string }>();
  const { c, t, n, lang, set } = useApp();
  const { findDay } = useData();
  const planDay = ex ? findDay(ex, day) : undefined;
  const minutes = planDay?.cardio?.minutes ?? 0;
  const [, tick] = useState(0);
  const [live, setLive] = useState(getLive());
  // the clock counts from the moment the cardio started, kept for this screen: a re-render, a trip back
  // and forth, or the live state being cleared never starts it over
  const [start0] = useState(() => getLive().cardioStart || Date.now());

  useEffect(() => {
    // opened without the cardio started (e.g. from the watch): start it now
    if (!getLive().cardioStart) publishLive({ active: true, current: 'cardio', cardioStart: start0 });
    // finished on the watch: WatchSync opens the report
    const off = subscribeLive((s) => setLive({ ...s }));
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => {
      off();
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = live.cardioStart || getLive().cardioStart || start0;
  const [paused, setPaused] = useState(pausedAt > 0);
  // paused: the clock stands still; on Start again the start time moves on by the pause, so the watch's
  // clock (counted from the same start) carries on from the same second
  const secs = Math.max(0, Math.floor(((paused && pausedAt ? pausedAt : Date.now()) - start) / 1000));
  const togglePause = () => {
    if (paused) {
      const shift = pausedAt ? Date.now() - pausedAt : 0;
      pausedAt = 0;
      publishLive({ active: true, current: 'cardio', cardioStart: start + shift });
      setPaused(false);
    } else {
      pausedAt = Date.now();
      setPaused(true);
    }
  };
  const goal = minutes * 60;
  const p = goal > 0 ? Math.min(1, secs / goal) : 0;
  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, '0');
  const R = 96;
  const L = 2 * Math.PI * R;

  // starts blocked: the exercise screen's Finish sits on the same spot, so a double tap there must not end the cardio
  const leaving = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (leaving.current = false), 800);
    return () => clearTimeout(t);
  }, []);
  const finish = () => {
    // a double tap must not open the report twice
    if (leaving.current) return;
    leaving.current = true;
    setTimeout(() => (leaving.current = false), 900);
    const startedAt = getLive().startedAt;
    // the day the workout started, read before the live state is ended
    const day0 = date && /^\d{4}-\d\d-\d\d$/.test(date) ? date : getLive().date;
    // under a minute is a tap through, not cardio: the workout still ends, the cardio is not logged
    const today = new Date();
    const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (secs >= 60) set({ cardioDone: true, cardioMin: Math.round(secs / 60), workoutFinished: ymd });
    else set({ workoutFinished: ymd });
    pausedAt = 0;
    publishLive({ active: false, current: '', restEnd: 0, restTotal: 0, cardioStart: 0 });
    success();
    if (router.canDismiss()) router.dismissAll();
    router.push(`/report?day=${day ?? ''}&ex=${ex ?? ''}&start=${startedAt ?? ''}&date=${day0}` as never);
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
        <Press onPress={togglePause} accessibilityLabel={t(paused ? 'run.resume' : 'run.pause')} style={{ marginTop: sc(14) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(8), paddingHorizontal: sc(22), height: sc(46), borderRadius: sc(23), backgroundColor: paused ? c.lime : c.panel, borderWidth: 1, borderColor: paused ? c.lime : c.line }}>
            <Icon name={paused ? 'play' : 'pause'} size={sc(16)} color={paused ? c.onLime : c.fg} />
            <Txt w={700} size={14} color={paused ? c.onLime : c.fg}>
              {t(paused ? 'run.resume' : 'run.pause')}
            </Txt>
          </View>
        </Press>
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

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
