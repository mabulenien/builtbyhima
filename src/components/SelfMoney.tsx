// Coach · Money: what "Coach yourself" brings in from the App Store. Kept apart from the coaching
// money on purpose: Apple pays it out, after its share.
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { View } from 'react-native';

import { selfPlan } from '../data/self';
import { useK } from '../i18n/coach';
import { useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Panel } from './Dash';
import { useSelfUsers } from './SelfUsers';
import { Txt } from './Txt';
import { Pill, Row } from './ui';

export function SelfMoney() {
  const { n } = useUI();
  const k = useK();
  const { people, load } = useSelfUsers();
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  if (!people?.length) return null;
  const all = people.map((p) => ({ p, s: selfPlan(p) })).filter((x) => x.s.state === 'paid' || x.s.state === 'trial');
  const real = all.filter((x) => x.p.environment === 'Production');
  const paid = real.filter((x) => x.s.state === 'paid');
  const month: Record<string, number> = {};
  for (const { p, s } of paid) if (p.price && p.currency) month[p.currency] = (month[p.currency] ?? 0) + (s.period === 'yearly' ? p.price / 12 : p.price);
  const sum = Object.entries(month)
    .sort((a, b) => b[1] - a[1])
    .map(([cur, v]) => `\u2066${n((Math.round(v * 100) / 100).toLocaleString('en-US'))} ${cur}\u2069`)
    .join(' + ');
  const line = (label: string, value: string) => (
    <Row between>
      <Txt size={12}>{label}</Txt>
      <Txt size={12} w={700}>
        {value}
      </Txt>
    </Row>
  );
  return (
    <Panel title={k('kpiSelf')} right={<Pill onPress={() => router.push('/coach/clients?view=self' as never)}>{k('seeAll')}</Pill>}>
      <View style={{ gap: sc(10) }}>
        {line(k('selfMoneyMonth'), sum || '0')}
        {line(k('selfPayingM'), n(paid.filter((x) => x.s.period === 'monthly').length))}
        {line(k('selfPayingY'), n(paid.filter((x) => x.s.period === 'yearly').length))}
        {line(k('selfOnTrial'), n(real.length - paid.length))}
        {line(k('selfLeaving'), n(real.filter((x) => x.p.auto_renew === false).length))}
        <Txt size={10.5} muted style={{ lineHeight: sc(16) }}>
          {k('selfMoneyD')}
          {all.length > real.length ? ` ${k('selfMoneyTests', { n: n(all.length - real.length) })}` : ''}
        </Txt>
      </View>
    </Panel>
  );
}
