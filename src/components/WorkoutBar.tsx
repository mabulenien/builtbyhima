// A workout that is still running while you look at another page: a bar above the tab bar
// shows it (with the rest timer) and one tap goes back to the exercise you were on.
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { getLive, publishLive, subscribeLive } from '../state/live';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Press } from './ui';

const TEXT = {
  running: ['Workout running', 'التمرين مستمر'],
  rest: ['Rest {x}', 'راحة {x}'],
  back: ['Back to it', 'عُد إليه'],
  end: ['End workout', 'إنهاء التمرين'],
} as const;

export function WorkoutBar({ bottom }: { bottom: number }) {
  const { c, lang, n } = useApp();
  const d = useDir();
  const { planDays, preview } = useData();
  const L = (k: keyof typeof TEXT, x = '') => TEXT[k][lang === 'ar' ? 1 : 0].replace('{x}', x);
  const [lv, setLv] = useState(getLive());
  const [, tick] = useState(0);
  useEffect(() => subscribeLive((s) => setLv({ ...s })), []);
  const left = lv.restEnd ? Math.max(0, Math.ceil((lv.restEnd - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (!left) return;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = getLive();
  // looking around before paying: nothing is running (the preview bar sits here)
  if (preview || !live.active || !live.current) return null;
  const day = planDays.find((x) => x.id === live.dayId);
  const ex = day ? [...day.exercises, ...day.abs].find((e) => e.id === live.current) : undefined;
  const title = ex ? ex[lang] : live.current === 'cardio' ? (lang === 'ar' ? 'الكارديو' : 'Cardio') : day ? day[lang] : L('running');
  const base = left ? L('rest', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`) : L('running');
  // live heart rate from the watch
  const sub = live.hr ? `${base}  ♥ ${live.hr}` : base;
  const cardio = live.current === 'cardio';
  const open = () =>
    cardio
      ? router.push(`/cardio-run?day=${live.dayId}&ex=${day?.exercises[0]?.id ?? ''}` as never)
      : router.push(`/exercise/${live.current}${live.dayId ? `?day=${live.dayId}` : ''}` as never);

  return (
    <View style={{ position: 'absolute', left: sc(12), right: sc(12), bottom, flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
      <Press onPress={open} style={{ flex: 1 }} accessibilityLabel={L('back')}>
        <View
          style={{
            flexDirection: d.row,
            alignItems: 'center',
            gap: sc(10),
            paddingVertical: sc(10),
            paddingHorizontal: sc(14),
            borderRadius: 999,
            backgroundColor: '#D4FF3F',
          }}
        >
          <Icon name="play" size={sc(16)} color="#030A0D" />
          <View style={{ flex: 1 }}>
            <Txt size={12.5} w={800} color="#030A0D" numberOfLines={1}>
              {title}
            </Txt>
            <Txt size={10.5} w={600} color="#030A0D" style={{ opacity: 0.7 }}>
              {n(sub)}
            </Txt>
          </View>
          <Txt size={12} w={800} color="#030A0D">
            {L('back')}
          </Txt>
        </View>
      </Press>
      <Press onPress={() => publishLive({ active: false, current: '', restEnd: 0, restTotal: 0 })} accessibilityLabel={L('end')}>
        <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={sc(16)} color={c.fg} />
        </View>
      </Press>
    </View>
  );
}
