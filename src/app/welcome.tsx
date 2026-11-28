import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Figure, FIGURE_BG } from '../components/Figure';
import { Glow } from '../components/Glow';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Txt } from '../components/Txt';
import { Btn, Press, Rise, Row } from '../components/ui';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// 01 · Welcome. Always dark (the brand's ink background) in both themes:
// the real logo, the BuiltByHima character, one strong line and the buttons.
const INK = FIGURE_BG;
const OFFWHITE = '#F3F4EF';
const SOFT = 'rgba(243,244,239,0.62)';
const LIME = '#D4FF3F';

export default function Welcome() {
  const { t, set, lang, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState(0);

  const login = () => {
    set({ onboarded: true });
    router.replace('/(tabs)');
  };

  return (
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: insets.top + sc(10), paddingBottom: insets.bottom + sc(16), paddingHorizontal: sc(22) }}>
      <Row between>
        <Logo kind="wordmark" height={20} onDark />
        <Press onPress={() => set({ lang: lang === 'ar' ? 'en' : 'ar' })} accessibilityLabel={t('welcome.lang')}>
          <Row gap={6} style={{ backgroundColor: 'rgba(243,244,239,0.1)', borderRadius: 999, paddingHorizontal: sc(13), paddingVertical: sc(8) }}>
            <Icon name="globe" size={sc(14)} color={SOFT} />
            <Txt size={12} w={700} color={OFFWHITE}>
              {t('welcome.lang')}
            </Txt>
          </Row>
        </Press>
      </Row>

      {/* The character fills whatever space is left, so it can never run into the headline */}
      <View
        style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', marginTop: sc(8) }}
        onLayout={(e) => setStage(e.nativeEvent.layout.height)}
      >
        <Glow color={LIME} style={{ position: 'absolute', left: -sc(22), right: -sc(22), top: 0, bottom: 0 }} />
        {stage > 0 ? <Figure view="front" height={stage * 1.06} /> : null}
        <LinearGradient colors={['rgba(3,10,13,0)', INK]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%' }} />
      </View>

      <View style={{ gap: sc(12) }}>
        <Rise i={0}>
          <Txt v="display" size={rtl ? 40 : 54} color={OFFWHITE} style={{ lineHeight: sc(rtl ? 54 : 54) }}>
            {t('welcome.h1')}
            {'\n'}
            <Txt v="display" size={rtl ? 40 : 54} color={LIME} style={{ lineHeight: sc(rtl ? 54 : 54) }}>
              {t('welcome.h2')}
            </Txt>
          </Txt>
        </Rise>
        <Rise i={1}>
          <Txt size={14} color={SOFT} style={{ lineHeight: sc(21) }}>
            {t('welcome.sub')}
          </Txt>
        </Rise>
        <Rise i={2} style={{ gap: sc(12), marginTop: sc(6) }}>
          <Btn title={t('welcome.start')} onPress={() => router.push('/onboarding')} />
          <Press onPress={() => router.push('/onboarding')} accessibilityLabel={t('welcome.apple')}>
            <View style={{ borderRadius: 999, borderWidth: 1, borderColor: 'rgba(243,244,239,0.22)', paddingVertical: sc(14), alignItems: 'center' }}>
              <Txt w={800} size={14} color={OFFWHITE}>
                {t('welcome.apple')}
              </Txt>
            </View>
          </Press>
          <Press onPress={login}>
            <Txt size={12} color={SOFT} align="center">
              {t('welcome.have')}{' '}
              <Txt size={12} w={700} color={OFFWHITE}>
                {t('welcome.login')}
              </Txt>
            </Txt>
          </Press>
        </Rise>
      </View>
    </View>
  );
}
