import React, { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row } from '../components/ui';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

// 10 · BBH Pro paywall (for self-coached users). Payments are wired in the subscriptions part.
export default function Pro() {
  const { c, t, n, showToast, rtl } = useApp();
  const d = useDir();
  const [plan, setPlan] = useState<'yearly' | 'monthly'>('yearly');

  const option = (id: 'yearly' | 'monthly', title: StringKey, sub: StringKey, price: string, per: StringKey, note?: StringKey) => {
    const on = plan === id;
    return (
      <Press onPress={() => setPlan(id)}>
        <View>
          <Card padV={12} padH={14} style={{ borderWidth: 2 }} border={on ? c.limeText : 'transparent'}>
            <Row between>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {t(title)}
                </Txt>
                <Txt size={11} muted>
                  {t(sub)}
                </Txt>
                {note ? (
                  <Txt size={11} lime>
                    {t(note)}
                  </Txt>
                ) : null}
              </View>
              <View>
                <Txt v="num" size={18} align="end">
                  {n(price)}
                </Txt>
                <Txt size={11} muted align="end">
                  {t(per)}
                </Txt>
              </View>
            </Row>
          </Card>
          {id === 'yearly' ? (
            <View
              style={{
                position: 'absolute',
                top: -sc(9),
                [d.end]: sc(12),
                backgroundColor: c.lime,
                borderRadius: 999,
                paddingVertical: sc(3),
                paddingHorizontal: sc(9),
              }}
            >
              <Txt w={700} size={10} color={c.onLime}>
                {t('pro.save')}
              </Txt>
            </View>
          ) : null}
        </View>
      </Press>
    );
  };

  return (
    <Screen
      gap={12}
      footer={
        <View style={{ gap: sc(10) }}>
          <Btn title={t(plan === 'yearly' ? 'pro.cta' : 'pro.subscribe')} onPress={() => showToast(t('pro.soon'))} />
          <Txt size={9.5} muted align="center" style={{ lineHeight: sc(14) }}>
            {t('pro.fine')}
          </Txt>
          <Press onPress={() => showToast(t('common.soon'))}>
            <Txt size={10.5} w={600} muted align="center" style={{ textDecorationLine: 'underline' }}>
              {t('pro.terms')}
            </Txt>
          </Press>
        </View>
      }
    >
      <Row between style={{ marginTop: sc(8) }}>
        <IconBtn name="close" onPress={goBack} label="close" />
        <Press onPress={() => showToast(t('pro.soon'))}>
          <Txt size={11} muted>
            {t('pro.restore')}
          </Txt>
        </Press>
      </Row>

      <Rise i={0} style={{ alignItems: 'center', gap: sc(6), marginTop: sc(2) }}>
        <Logo kind="mark" height={30} />
        <Txt v="display" latin size={30} align="center">
          BBH{' '}
          <Txt v="display" latin size={30} lime>
            Pro
          </Txt>
        </Txt>
        <Txt size={11} muted align="center">
          {t('pro.sub')}
        </Txt>
      </Rise>

      <Rise i={1} style={{ gap: sc(8) }}>
        {(['pro.f1', 'pro.f2', 'pro.f3', 'pro.f4'] as StringKey[]).map((k) => (
          <Row key={k}>
            <Icon name="check" size={sc(16)} color={c.limeText} />
            <Txt w={700} size={13} style={{ flex: 1 }}>
              {t(k)}
            </Txt>
          </Row>
        ))}
      </Rise>

      <Rise i={2} style={{ gap: sc(12), marginTop: sc(6) }}>
        {option('yearly', 'pro.yearly', 'pro.yearlyD', '$39.99', 'pro.perYear', 'pro.yearlyEq')}
        {option('monthly', 'pro.monthly', 'pro.monthlyD', '$6.99', 'pro.perMonth')}
      </Rise>
    </Screen>
  );
}
