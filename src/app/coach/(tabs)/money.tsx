import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Chip, HScroll } from '../../../components/Build';
import { Initials, shortDate } from '../../../components/CoachUI';
import { ActionBtn, BarChart, Cols, DashHeader, DashPage, Empty, Kpi, Panel, SplitBar, Tag, TileGrid, useWide, LoadError } from '../../../components/Dash';
import { SelfMoney } from '../../../components/SelfMoney';
import { Txt } from '../../../components/Txt';
import { Divider, IconBtn, Pill, Press, Rise, Row, Seg } from '../../../components/ui';
import { byClient, byMonth, change, currenciesOf, MONTHS_AR, MONTHS_EN, Currency, expected, METHODS, money, monthlyRun, monthToDate, monthTotal, Payment, renewalRate, renewals, renewalsIn, totals, yearTotal } from '../../../data/money';
import { pkg } from '../../../data/coach';
import { METHOD_KEY, useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';


// Coach · Money: what came in, what is coming, who still has to pay.
export default function CoachMoney() {
  const { c, n, lang, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const wide = useWide();
  const { rows, payments, loaded, refresh, client, setPaymentStatus, renewOnPaid } = useCoach();
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  const curs = currenciesOf(payments);
  const [pick, setPick] = useState<Currency | null>(null);
  const cur: Currency = pick && curs.includes(pick) ? pick : curs[0] ?? 'EGP';
  const fmt = (v: number, compact = false) => money(v, cur, n, compact);
  const months = lang === 'ar' ? MONTHS_AR : MONTHS_EN;

  const pays = useMemo(() => byClient(payments), [payments]);
  const thisMonth = monthTotal(payments, cur, 0);
  const lastMonth = monthTotal(payments, cur, 1);
  const year = yearTotal(payments, cur);
  const run = monthlyRun(rows, pays)[cur] ?? 0;
  // renewals, pending money and package counts are all for the currency picked at the top
  const dueAll = useMemo(() => renewals(rows, pays, 30), [rows, pays]);
  const due = renewalsIn(dueAll, cur, curs[0] ?? 'EGP');
  const dueMoney = expected(due)[cur] ?? 0;
  const pending = payments.filter((p) => p.status === 'pending' && p.currency === cur);
  const pendingMoney = pending.filter((p) => p.currency === cur).reduce((a, p) => a + p.amount, 0);
  const rate = renewalRate(rows, pays);
  const chart = byMonth(payments, cur, 12);
  const methodTotals = METHODS.map((m) => ({ m, v: payments.filter((p) => p.status === 'paid' && p.currency === cur && p.method === m).reduce((a, p) => a + p.amount, 0) })).filter((x) => x.v > 0);
  const methodColors = [c.lime, c.blue, c.orange, '#B48CFF', c.muted, '#5CE0B8', '#FFC94D'];
  const ltv = useMemo(
    () =>
      rows
        .map((r) => ({ r, v: (pays[r.id] ?? []).filter((p) => p.status === 'paid' && p.currency === cur).reduce((a, p) => a + p.amount, 0), count: (pays[r.id] ?? []).filter((p) => p.status === 'paid' && p.currency === cur).length }))
        .filter((x) => x.v > 0)
        .sort((a, b) => b.v - a.v)
        .slice(0, 6),
    [rows, pays, cur],
  );
  const otherCurs = curs.filter((x) => x !== cur);
  const otherLine = otherCurs.length ? otherCurs.map((x) => money(totals(payments, (p) => p.paid_on.startsWith(String(new Date().getFullYear())))[x] ?? 0, x, n, true)).join(' · ') : null;

  const markPaid = async (p: Payment) => {
    // a payment for the next package: once it is confirmed, the next package is booked in
    const who = client(p.client_id);
    // (what was chosen when it was recorded, or, recorded elsewhere, when the package is ending)
    const renew = !!who && !!p.package_weeks && (renewOnPaid(p.id) || pkg(who).state === 'ending' || pkg(who).state === 'ended' || pkg(who).state === 'none');
    showToast((await setPaymentStatus(p.id, 'paid', renew)) ? k('markedPaid') : k('failed'));
  };

  const renewPanel = (
    <Panel title={k('renewSoon')} right={<Txt size={11} muted>{dueMoney ? k('kpiRenewSub', { v: fmt(dueMoney) }) : k('next30')}</Txt>} flush>
      {due.length ? (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(6) }}>
          {due.map((x, i) => (
            <View key={x.row.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10) }}>
                <Press onPress={() => router.push(`/coach/client/${x.row.id}` as never)} style={{ flex: 1 }}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
                    <Initials uid={x.row.id} name={x.row.full_name} size={32} tone={x.overdue ? 'red' : 'ok'} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Txt w={700} size={12.5} numberOfLines={1}>
                        {x.row.full_name}
                      </Txt>
                      <Txt size={11} color={x.overdue ? c.red : c.muted}>
                        {x.overdue ? k('endedOn', { d: n(shortDate(x.endsOn, lang)) }) : x.daysLeft === 0 ? k('fEndsToday') : wide ? k('endsOnIn', { d: n(shortDate(x.endsOn, lang)), n: n(x.daysLeft) }) : k('endsIn', { n: n(x.daysLeft) })}
                      </Txt>
                    </View>
                    {x.expect ? (
                      <Txt w={700} size={12} latin>
                        {money(x.expect.amount, x.expect.currency, n)}
                      </Txt>
                    ) : null}
                  </View>
                </Press>
                <Pill lime onPress={() => router.push(`/coach/payment?client=${x.row.id}&renew=1` as never)}>
                  {k('recordShort')}
                </Pill>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8) }}>
          <Empty icon="calendar" title={k('noRenewals')} body={k('noRenewalsD')} />
        </View>
      )}
    </Panel>
  );

  const history = (
    <Panel title={k('payments')} right={<Pill onPress={() => router.push('/coach/payments' as never)}>{`${k('seeAll')} · ${n(payments.length)}`}</Pill>} flush>
      {payments.length ? (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(6) }}>
          {payments.slice(0, wide ? 14 : 8).map((p, i) => {
            const who = client(p.client_id);
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9) }}>
                  <Press onPress={() => router.push(`/coach/payment?edit=${p.id}` as never)} style={{ flex: 1 }} accessibilityLabel={k('editPayment')}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
                  <Initials name={who?.full_name ?? '?'} size={30} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt w={700} size={12.5} numberOfLines={1}>
                      {who?.full_name ?? k('formerClient')}
                    </Txt>
                    <Txt size={11} muted numberOfLines={1}>
                      {`${n(shortDate(p.paid_on, lang))} · ${k(METHOD_KEY[p.method])}${p.package_weeks ? ` · ${k('nWeeks', { n: n(p.package_weeks) })}` : ''}`}
                    </Txt>
                  </View>
                  </View>
                  </Press>
                  <View style={{ alignItems: d.end === 'right' ? 'flex-end' : 'flex-start', gap: 3 }}>
                    <Txt w={800} size={12.5} latin color={p.status === 'refunded' ? c.muted : c.fg} style={p.status === 'refunded' ? { textDecorationLine: 'line-through' } : undefined}>
                      {money(p.amount, p.currency, n)}
                    </Txt>
                    {p.status === 'pending' ? (
                      <Press onPress={() => markPaid(p)}>
                        <Tag text={k('markPaid')} tone="orange" />
                      </Press>
                    ) : p.status === 'refunded' ? (
                      <Tag text={k('refunded')} tone="soft" />
                    ) : p.status === 'test' ? (
                      <Tag text={k('testPay')} tone="soft" />
                    ) : (
                      <Tag text={k('paid')} tone="lime" />
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8) }}>
          <Empty icon="wallet" title={k('noPayments')} body={k('noPaymentsD')} />
        </View>
      )}
    </Panel>
  );

  const methods = (
    <Panel title={k('byMethod')}>
      {methodTotals.length ? (
        <View style={{ gap: sc(12) }}>
          <SplitBar parts={methodTotals.map((x, i) => ({ value: x.v, color: methodColors[i % methodColors.length] }))} />
          {methodTotals.map((x, i) => (
            <Row key={x.m} between>
              <Row gap={8}>
                <View style={{ width: sc(9), height: sc(9), borderRadius: 3, backgroundColor: methodColors[i % methodColors.length] }} />
                <Txt size={12}>{k(METHOD_KEY[x.m])}</Txt>
              </Row>
              <Txt size={12} w={700} latin>
                {fmt(x.v)}
              </Txt>
            </Row>
          ))}
        </View>
      ) : (
        <Txt size={12} muted>
          –
        </Txt>
      )}
    </Panel>
  );

  const best = (
    <Panel title={k('topClientsMoney')} flush>
      <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8), gap: sc(10) }}>
        {ltv.length ? (
          ltv.map((x) => (
            <Press key={x.r.id} onPress={() => router.push(`/coach/client/${x.r.id}` as never)}>
              <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
                <Initials uid={x.r.id} name={x.r.full_name} size={28} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt w={700} size={12.5} numberOfLines={1}>
                    {x.r.full_name}
                  </Txt>
                  <Txt size={10.5} muted>
                    {x.count === 1 ? k('nPackage1') : k('nPackages', { n: n(x.count) })}
                  </Txt>
                </View>
                <Txt w={800} size={12.5} latin>
                  {fmt(x.v)}
                </Txt>
              </View>
            </Press>
          ))
        ) : (
          <Txt size={12} muted>
            –
          </Txt>
        )}
      </View>
    </Panel>
  );

  return (
    <DashPage gap={12}>
      <DashHeader
        title={k('tabMoney')}
        kicker={k('moneyKicker')}
        right={
          <>
            {curs.length > 1 && curs.length <= 3 ? <Seg options={curs.map((x) => ({ value: x, label: x }))} value={cur} onChange={setPick} /> : null}
            {wide ? <ActionBtn icon="plus" label={k('recordPayment')} onPress={() => router.push('/coach/payment' as never)} /> : <IconBtn name="plus" label={k('recordPayment')} onPress={() => router.push('/coach/payment' as never)} />}
          </>
        }
      />
      <LoadError />
      {/* clients pay in their own currency: past three they no longer fit beside the title */}
      {curs.length > 3 ? <HScroll>{curs.map((x) => <Chip key={x} label={x} on={x === cur} onPress={() => setPick(x)} />)}</HScroll> : null}

      {loaded || payments.length ? (
        <>
          <Rise i={1}>
            <TileGrid per={5} phone={2}>
              <Kpi icon="wallet" label={k('kpiMonth')} value={fmt(thisMonth, true)} delta={change(thisMonth, monthToDate(payments, cur, 1))} sub={k('vsLastMonth', { v: fmt(lastMonth, true) })} spark={chart.slice(-6).map((x) => x.total)} tone="lime" />
              <Kpi icon="chart" label={k('kpiYear')} value={fmt(year, true)} sub={otherLine ? `+ ${otherLine}` : k('sinceJan')} />
              <Kpi icon="refresh" label={k('kpiRun')} value={fmt(run, true)} sub={k('kpiRunSub')} />
              <Kpi icon="calendar" label={k('kpiExpected')} value={fmt(dueMoney, true)} sub={k('kpiExpectedSub', { n: n(due.length) })} tone={due.some((x) => x.overdue) ? 'orange' : undefined} />
              <Kpi icon="users" label={k('kpiRenewRate')} value={rate == null ? '–' : `⁦${n(Math.round(rate * 100))}%⁩`} sub={pending.length ? k('kpiPendingSub', { n: n(pending.length), v: fmt(pendingMoney, true) }) : k('kpiRenewRateSub')} tone={pending.length ? 'orange' : undefined} />
            </TileGrid>
          </Rise>

          <Rise i={2}>
            <Panel title={k('revenue12')} right={<Txt size={11} muted>{cur}</Txt>}>
              <BarChart values={chart.map((x) => x.total)} labels={chart.map((x) => (wide ? months[x.month] : lang === 'ar' ? String(x.month + 1) : months[x.month].slice(0, 1)))} fmt={(v) => fmt(v)} height={wide ? 210 : 170} />
            </Panel>
          </Rise>

          <Rise i={3}>
            <Cols cols={[1, 1]}>
              <View style={{ gap: sc(14) }}>
                {renewPanel}
                <SelfMoney />
                {best}
                {methods}
              </View>
              {history}
            </Cols>
          </Rise>
          <Txt size={11} muted align="center" style={{ paddingVertical: sc(6) }}>
            {k('moneyNote')}
          </Txt>
        </>
      ) : null}
    </DashPage>
  );
}
