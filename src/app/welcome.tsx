import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { live3d, Live3D } from '../components/Live3D';
import { Logo } from '../components/Logo';
import { Txt } from '../components/Txt';
import { Btn, Press, Rise, Row } from '../components/ui';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// 01 · Welcome. Calm and simple: small logo, the real 3D character holding Arnold's back double biceps (seen from behind)
// (3D shaded in light mode, clean lines in dark mode), one line, one button.
export const WELCOME_MODEL = live3d['lunge'];

export default function Welcome() {
  const { t, set, lang, rtl, isDark, c } = useApp();
  const insets = useSafeAreaInsets();
  const [stageH, setStageH] = useState(0);
  const bg = isDark ? '#030A0D' : '#D9DCD6'; // light: a soft grey so the white character stands out
  const fg = isDark ? '#F3F4EF' : '#0E1012';
  const soft = isDark ? 'rgba(243,244,239,0.6)' : 'rgba(14,16,18,0.6)';
  const headSize = rtl ? 30 : 34;
  const headLine = sc(headSize) * (rtl ? 1.5 : 1.2);

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top + sc(12), paddingBottom: insets.bottom + sc(18) }}>
      <Row between style={{ paddingHorizontal: sc(24) }}>
        <Logo kind="wordmark" height={15} />
        {/* language: a small quiet icon button */}
        <Press onPress={() => set({ lang: lang === 'ar' ? 'en' : 'ar' })} accessibilityLabel={t('welcome.lang')}>
          <View style={{ width: sc(34), height: sc(34), borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(243,244,239,0.08)' : 'rgba(14,16,18,0.06)' }}>
            <Icon name="globe" size={sc(16)} color={soft} />
          </View>
        </Press>
      </Row>

      {/* the character, with plenty of room around it */}
      <View style={{ flex: 1, marginTop: sc(8), marginBottom: sc(8) }} onLayout={(e) => setStageH(e.nativeEvent.layout.height)} pointerEvents="none">
        {stageH > 0 ? <Live3D model={WELCOME_MODEL} height={stageH} hero pose="backflex" bg={bg} /> : null}
      </View>

      <View style={{ paddingHorizontal: sc(24), gap: sc(10) }}>
        <Rise i={0}>
          <Txt v="display" size={headSize} color={fg} style={{ lineHeight: headLine, paddingTop: sc(4) }}>
            {t('welcome.h1')} <Txt v="display" size={headSize} color={c.limeText} style={{ lineHeight: headLine }}>{t('welcome.h2')}</Txt>
          </Txt>
        </Rise>
        <Rise i={1}>
          <Txt size={14} color={soft} style={{ lineHeight: sc(21) }}>
            {t('welcome.sub')}
          </Txt>
        </Rise>
        <Rise i={2} style={{ gap: sc(14), marginTop: sc(14) }}>
          <Btn title={t('welcome.start')} onPress={() => router.push('/onboarding')} />
          <Press onPress={() => router.push('/auth?mode=login')}>
            <Txt size={12} color={soft} align="center">
              {t('welcome.have')}{' '}
              <Txt size={12} w={700} color={fg}>
                {t('welcome.login')}
              </Txt>
            </Txt>
          </Press>
        </Rise>
      </View>
    </View>
  );
}
