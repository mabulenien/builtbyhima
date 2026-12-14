import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Chip, HScroll } from '../../components/Build';
import { Initials, shortDate } from '../../components/CoachUI';
import { Tag } from '../../components/Dash';
import { Icon } from '../../components/Icon';
import { Screen } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { Card, Divider, IconBtn, Press, Rise, Row } from '../../components/ui';
import { Currency, money, monthKey, MONTHS_AR, MONTHS_EN, totals } from '../../data/money';
import { goBack } from '../../data/nav';
import { METHOD_KEY, useK } from '../../i18n/coach';
import { useApp, useDir } from '../../state/app';
import { useCoach } from '../../state/coach';
import { sc } from '../../theme/scale';

// Coach · every payment (or one client's), by month. Tap one to change, refund or delete it.
export default function CoachPayments() {
  const { client: clientId } = useLocalSearchParams<{ client?: string }>();
  const { c, n, lang } = useApp();
  const d = useDir();
  const k = useK();
  const coach = useCoach();
  const months = lang === 'ar' ? MONTHS_AR : MONTHS_EN;
  const mine = useMemo(() => (clientId ? coach.payments.filter((p) => p.client_id === clientId) : coach.payments), [coach.payments, clientId]);
  const keys = useMemo(() => [...new Set(mine.map((p) => monthKey(p.paid_on)))].sort().reverse(), [mine]);
  const [month, setMonth] = useState<string | null>(null);
  const shown = month ? mine.filter((p) => monthKey(p.paid_on) === month) : mine;
  const sum = Object.entries(totals(shown))
    .map(([cur, v]) => money(v ?? 0, cur as Currency, n))
    .join(' + ');
  const who = clientId ? coach.client(clientId) : undefined;
  const label = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    return n(`${months[m - 1]} ${y}`);
  };

  return (
    <Screen gap={12}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={16} numberOfLines={1}>
              {k('allPayments')}
            </Txt>
            <Txt size={11.5} muted numberOfLines={1}>
              {who ? who.full_name : k('tapToEdit')}
            </Txt>
          </View>
          <IconBtn name="plus" label={k('recordPayment')} onPress={() => router.push((clientId ? `/coach/payment?client=${clientId}` : '/coach/payment') as never)} />
        </Row>
      </Rise>

      {keys.length > 1 ? (
        <HScroll>
          <Chip label={k('allMonths')} on={month == null} onPress={() => setMonth(null)} />
          {keys.map((key) => (
            <Chip key={key} label={label(key)} on={month === key} onPress={() => setMonth(key)} />
          ))}
        </HScroll>
      ) : null}

      <Txt size={11.5} muted>
        {k('monthTotalLine', { v: sum || '0' })}
      </Txt>

      <Card padV={2} padH={12}>
        {shown.length ? (
          shown.map((p, i) => {
            const person = coach.client(p.client_id);
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Press onPress={() => router.push(`/coach/payment?edit=${p.id}` as never)} accessibilityLabel={`${person?.full_name ?? k('formerClient')} ${money(p.amount, p.currency, n)}`}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10) }}>
                    {clientId ? null : <Initials name={person?.full_name ?? '?'} size={30} />}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Txt w={700} size={12.5} numberOfLines={1}>
                        {clientId ? money(p.amount, p.currency, n) : person?.full_name ?? k('formerClient')}
                      </Txt>
                      <Txt size={11} muted numberOfLines={1}>
                        {`${n(shortDate(p.paid_on, lang))} ${n(p.paid_on.slice(0, 4))} · ${k(METHOD_KEY[p.method])}${p.package_weeks ? ` · ${k('nWeeks', { n: n(p.package_weeks) })}` : ''}`}
                      </Txt>
                    </View>
                    <View style={{ alignItems: d.end === 'right' ? 'flex-end' : 'flex-start', gap: 3 }}>
                      {clientId ? null : (
                        <Txt w={800} size={12.5} latin color={p.status === 'refunded' ? c.muted : c.fg} style={p.status === 'refunded' ? { textDecorationLine: 'line-through' } : undefined}>
                          {money(p.amount, p.currency, n)}
                        </Txt>
                      )}
                      <Tag text={k(p.status === 'paid' ? 'paid' : p.status === 'pending' ? 'pending' : p.status === 'test' ? 'testPay' : 'refunded')} tone={p.status === 'paid' ? 'lime' : p.status === 'pending' ? 'orange' : 'soft'} />
                    </View>
                    <View style={{ transform: d.mirror }}>
                      <Icon name="chev" size={sc(14)} color={c.muted} />
                    </View>
                  </View>
                </Press>
              </View>
            );
          })
        ) : (
          <Txt size={12} muted style={{ paddingVertical: sc(12) }}>
            {mine.length ? k('noPaymentsMonth') : k('noPaymentsClient')}
          </Txt>
        )}
      </Card>
    </Screen>
  );
}
