import { router } from 'expo-router';
import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glow } from '../components/Glow';
import { Logo } from '../components/Logo';
import { Mannequin } from '../components/Mannequin';
import { Txt } from '../components/Txt';
import { Btn, Pill, Press, Rise, Row } from '../components/ui';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// 01 · Welcome
export default function Welcome() {
  const { c, t, set, lang, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // keep the figure above the headline on shorter phones
  const figure = Math.min(sc(312), height * 0.4);

  const login = () => {
    set({ onboarded: true });
    router.replace('/(tabs)');
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + sc(6), paddingBottom: insets.bottom + sc(16), paddingHorizontal: sc(22) }}>
      <Glow color={c.lime} style={{ position: 'absolute', left: 0, right: 0, top: insets.top + sc(30), height: sc(420) }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + sc(56), alignItems: 'center' }}>
        <Mannequin height={figure} colors={{ chest: c.lime, quads: '#C2E838', abs: '#9DBE2C', delts: '#B5E01E' }} />
      </View>

      <Row between>
        <Row gap={8}>
          <Logo size={30} />
          <Txt v="num" latin size={15} style={{ letterSpacing: sc(2.1) }}>
            BUILTBYHIMA
          </Txt>
        </Row>
        <Pill big icon="globe" onPress={() => set({ lang: lang === 'ar' ? 'en' : 'ar' })}>
          {t('welcome.lang')}
        </Pill>
      </Row>

      <View style={{ marginTop: 'auto', gap: sc(12) }}>
        <Rise i={0}>
          <Txt v="display" size={rtl ? 38 : 40} style={{ lineHeight: sc(rtl ? 46 : 38) }}>
            {t('welcome.l1')}
            {'\n'}
            {t('welcome.l2')} <Txt v="display" size={rtl ? 38 : 40} lime style={{ lineHeight: sc(rtl ? 46 : 38) }}>{t('welcome.l2b')}</Txt>
            {t('welcome.l3') ? `\n${t('welcome.l3')}` : ''}
          </Txt>
        </Rise>
        <Rise i={1}>
          <Txt w={800} size={rtl ? 15 : 18} arabic={!rtl} latin={rtl} muted={rtl}>
            {t('welcome.sub')}
          </Txt>
        </Rise>
        <Rise i={2} style={{ gap: sc(12), marginTop: sc(6) }}>
          <Btn title={t('welcome.start')} onPress={() => router.push('/onboarding')} />
          <Btn ghost title={t('welcome.apple')} onPress={() => router.push('/onboarding')} />
          <Press onPress={login}>
            <Txt size={11} muted align="center">
              {t('welcome.have')}{' '}
              <Txt size={11} w={700}>
                {t('welcome.login')}
              </Txt>
            </Txt>
          </Press>
        </Rise>
      </View>
    </View>
  );
}
