import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FIGURE_BG } from '../components/Figure';
import { Glow } from '../components/Glow';
import { Mannequin, type Muscle } from '../components/Mannequin';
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
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const headSize = rtl ? 38 : 52;
  const headLine = sc(headSize) * (rtl ? 1.45 : 1.2);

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

      {/* Hero: both characters, fully visible at any screen size, with the muscles lighting up in turn */}
      <View style={{ flex: 1, marginTop: sc(14), marginBottom: sc(6) }} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {stage.h > 0 ? <Hero w={stage.w} h={stage.h} /> : null}
      </View>

      <View style={{ gap: sc(12) }}>
        <Rise i={0}>
          {/* two separate lines with generous line height, so tall letters are never clipped */}
          <Txt v="display" size={headSize} color={OFFWHITE} style={{ lineHeight: headLine, paddingTop: sc(4) }}>
            {t('welcome.h1')}
          </Txt>
          <Txt v="display" size={headSize} color={LIME} style={{ lineHeight: headLine, paddingTop: sc(4) }}>
            {t('welcome.h2')}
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

// Muscle groups that light up one after another, like the app does for the day's workout.
const SETS: Partial<Record<Muscle, string>>[] = [
  { chest: LIME, delts: '#A9CC32' },
  { abs: LIME, arms: '#A9CC32' },
  { quads: LIME, calves: '#A9CC32' },
];

function Hero({ w, h }: { w: number; h: number }) {
  // size both figures so they always fit the space, head to shoes
  const GAP = 0.04;
  const perH = 0.4263 + 0.3684 * 0.94 - GAP; // combined width for 1 unit of height
  const H = Math.min(h * 0.98, (w * 0.9) / perH);
  const hf = H * 0.94;
  const anims = useRef(SETS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const step = (v: Animated.Value) =>
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(900),
        Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]);
    const loop = Animated.loop(Animated.sequence(anims.map(step)));
    loop.start();
    return () => loop.stop();
  }, [anims]);

  const R = Math.min(w, h) * 0.62;
  const figure = (sex: 'male' | 'female', height: number) => (
    <View>
      <Mannequin bare sex={sex} view="front" height={height} />
      {SETS.map((colors, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: 0, top: 0, opacity: anims[i] }}>
          <Mannequin sex={sex} view="front" height={height} colors={colors} maskOnly />
        </Animated.View>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Glow color={LIME} style={{ position: 'absolute', left: -sc(22), right: -sc(22), top: 0, bottom: 0 }} />
      {/* fine rings behind the figures */}
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
        {[1, 0.76, 0.52].map((k, i) => (
          <Circle key={k} cx={w / 2} cy={h * 0.48} r={R * k} stroke={OFFWHITE} strokeOpacity={0.05 + i * 0.03} strokeWidth={1} fill="none" />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {figure('male', H)}
        <View style={{ marginLeft: -H * GAP }}>{figure('female', hf)}</View>
      </View>
      <LinearGradient colors={['rgba(3,10,13,0)', 'rgba(3,10,13,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '12%' }} pointerEvents="none" />
    </View>
  );
}
