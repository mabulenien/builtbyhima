import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FIGURE_BG } from '../components/Figure';
import { Glow } from '../components/Glow';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Mannequin } from '../components/Mannequin';
import { Txt } from '../components/Txt';
import { Btn, Press, Rise, Row } from '../components/ui';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// 01 · Welcome. Always dark (the brand's ink background) in both themes:
// small logo, the two BuiltByHima characters standing in a soft light, one line, one button.
// Kept calm on purpose: the only motion is the light behind the characters breathing slowly.
const INK = FIGURE_BG;
const OFFWHITE = '#F3F4EF';
const SOFT = 'rgba(243,244,239,0.62)';
const LIME = '#D4FF3F';

export default function Welcome() {
  const { t, set, lang, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const headSize = rtl ? 32 : 36;
  const headLine = sc(headSize) * (rtl ? 1.5 : 1.15);
  // a double tap must open the next page once, not twice
  const busy = useRef(false);
  // signed out because the account was opened on another phone: say so here until they tap OK
  const [outWhy, setOutWhy] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('bbh:outWhy')
      .then((v) => setOutWhy(v === 'other'))
      .catch(() => {});
  }, []);
  const okOut = () => {
    setOutWhy(false);
    AsyncStorage.removeItem('bbh:outWhy').catch(() => {});
  };
  const go = (href: string) => {
    if (busy.current) return;
    busy.current = true;
    setTimeout(() => (busy.current = false), 900);
    router.push(href as never);
  };

  return (
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: insets.top + sc(12), paddingBottom: insets.bottom + sc(18) }}>
      <Row between style={{ paddingHorizontal: sc(24) }}>
        <Logo kind="wordmark" height={16} onDark />
        {/* language: a small quiet icon button */}
        <Press onPress={() => set({ lang: lang === 'ar' ? 'en' : 'ar' })} accessibilityLabel={t('welcome.lang')}>
          <View style={{ width: sc(36), height: sc(36), borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(243,244,239,0.08)' }}>
            <Icon name="globe" size={sc(16)} color={SOFT} />
          </View>
        </Press>
      </Row>

      {/* Hero: both characters, fully visible at any screen size */}
      <View style={{ flex: 1, marginTop: sc(10) }} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {stage.h > 0 ? <Hero w={stage.w} h={stage.h} /> : null}
      </View>

      <View style={{ paddingHorizontal: sc(24), gap: sc(10), marginTop: sc(6) }}>
        {outWhy ? (
          <View accessibilityLiveRegion="polite" style={{ borderRadius: sc(16), padding: sc(14), backgroundColor: 'rgba(243,244,239,0.08)', borderWidth: 1, borderColor: 'rgba(252,147,31,0.55)', gap: sc(8) }}>
            <Txt size={13} color={OFFWHITE} style={{ lineHeight: sc(19) }}>
              {t('misc.otherDevice')}
            </Txt>
            <Press onPress={okOut} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}>
              <Txt size={13} w={800} color={LIME}>
                {t('common.done')}
              </Txt>
            </Press>
          </View>
        ) : null}
        <Rise i={0}>
          <Txt v="display" size={headSize} color={OFFWHITE} style={{ lineHeight: headLine, paddingTop: sc(4) }}>
            {t('welcome.h1')}{' '}
            <Txt v="display" size={headSize} color={LIME} style={{ lineHeight: headLine }}>
              {t('welcome.h2')}
            </Txt>
          </Txt>
        </Rise>
        <Rise i={1}>
          <Txt size={14} color={SOFT} style={{ lineHeight: sc(21) }}>
            {t('welcome.sub')}
          </Txt>
        </Rise>
        <Rise i={2} style={{ gap: sc(14), marginTop: sc(14) }}>
          <Btn title={t('welcome.start')} onPress={() => go('/onboarding')} />
          {/* look-first: the guided tour, then the whole app to look at, no account needed (Apple 5.1.1) */}
          <Press onPress={() => go('/tour')} accessibilityLabel={t('welcome.look')} style={{ minHeight: 44, justifyContent: 'center', marginTop: -sc(6) }}>
            <Txt size={13} w={700} color={OFFWHITE} align="center">
              {t('welcome.look')}
            </Txt>
          </Press>
          {/* Hima activated this email from his dashboard: no "With Hima / On my own" question */}
          <Press onPress={() => go('/onboarding?invited=1')} accessibilityLabel={t('welcome.invited')} style={{ minHeight: 40, justifyContent: 'center' }}>
            <Txt size={12} w={700} color={LIME} align="center">
              {t('welcome.invited')}
            </Txt>
          </Press>
          <Press onPress={() => go('/auth?mode=login')} accessibilityLabel={t('welcome.login')} style={{ minHeight: 44, justifyContent: 'center' }}>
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

function Hero({ w, h }: { w: number; h: number }) {
  // size both figures so they always fit the space, head to shoes, with air above and below
  const GAP = 0.04;
  const perH = 0.4263 + 0.3684 * 0.94 - GAP; // combined width for 1 unit of height
  const H = Math.min(h * 0.9, (w * 0.8) / perH);
  const hf = H * 0.94;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breathe]);

  const row = H * perH;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: h * 0.05 }}>
      {/* a soft lime light behind the characters, breathing very slowly */}
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }} pointerEvents="none">
        <Glow color={LIME} opacity={0.2} style={{ position: 'absolute', left: -w * 0.1, right: -w * 0.1, top: -h * 0.05, bottom: 0 }} />
      </Animated.View>
      {/* the floor: a soft shadow so the characters stand on something */}
      <Svg width={row * 1.5} height={H * 0.12} style={{ position: 'absolute', bottom: h * 0.05 - H * 0.05 }} pointerEvents="none">
        <Defs>
          <RadialGradient id="floor" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#000" stopOpacity={0.75} />
            <Stop offset="0.6" stopColor="#000" stopOpacity={0.35} />
            <Stop offset="1" stopColor="#000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={row * 0.75} cy={H * 0.06} rx={row * 0.75} ry={H * 0.06} fill="url(#floor)" />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <Mannequin bare sex="male" view="front" height={H} />
        <View style={{ marginLeft: -H * GAP }}>
          <Mannequin bare sex="female" view="front" height={hf} />
        </View>
      </View>
      <LinearGradient colors={['rgba(3,10,13,0)', INK]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '9%' }} pointerEvents="none" />
    </View>
  );
}
