import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow } from '../../components/Build';
import { Initials, shortDate } from '../../components/CoachUI';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Press, Rise, Row, Toggle, success } from '../../components/ui';
import { DAY_MS, pkg, renewStart, ymd } from '../../data/coach';
import { byClient, CURRENCIES, Currency, lastPaid, METHODS, Method, money, PayStatus } from '../../data/money';
import { goBack } from '../../data/nav';
import { METHOD_KEY, useK } from '../../i18n/coach';
import { useApp, useDir } from '../../state/app';
import { useCoach } from '../../state/coach';
import { sc } from '../../theme/scale';
import { latinDigits } from '../../lib/digits';

const WEEKS = [4, 8, 12, 24];

// Coach · record a payment: who paid, how much, how, and whether their package starts again.
export default function CoachPayment() {
  const params = useLocalSearchParams<{ client?: string; renew?: string }>();
  const { c, n, lang, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const coach = useCoach();
  const pays = useMemo(() => byClient(coach.payments), [coach.payments]);

  const [clientId, setClientId] = useState<string | null>(params.client ?? null);
  const row = clientId ? coach.client(clientId) : undefined;
  const prev = clientId ? lastPaid(pays[clientId]) : null;
  const p = row ? pkg(row) : null;
  const waiting = clientId ? (pays[clientId] ?? []).find((x) => x.status === 'pending') : undefined;

  const [q, setQ] = useState('');
  const [amount, setAmount] = useState(prev ? String(prev.amount) : '');
  const [currency, setCurrency] = useState<Currency>(prev?.currency ?? 'EGP');
  const [method, setMethod] = useState<Method>(prev?.method ?? 'instapay');
  const [status, setStatus] = useState<PayStatus>('paid');
  const [day, setDay] = useState<'today' | 'yesterday' | 'other'>('today');
  const [other, setOther] = useState(ymd(new Date()));
  const [weeks, setWeeks] = useState<number>(prev?.package_weeks ?? row?.package_weeks ?? 12);
  // a renewal (or no package yet) starts the package again on the payment day
  const [renew, setRenew] = useState<boolean>(params.renew === '1' || !p || p.state === 'none' || p.state === 'ended' || p.state === 'ending');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const pickClient = (id: string) => {
    setClientId(id);
    const last = lastPaid(pays[id]);
    const r = coach.client(id);
    if (last) {
      setAmount(String(last.amount));
      setCurrency(last.currency);
      setMethod(last.method);
      setWeeks(last.package_weeks ?? 12);
    }
    const st = r ? pkg(r).state : 'none';
    setRenew(st !== 'active');
  };

  const paidOn = day === 'today' ? ymd(new Date()) : day === 'yesterday' ? ymd(new Date(Date.now() - DAY_MS)) : other;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paidOn) && !isNaN(new Date(paidOn).getTime());
  // money is typed like "2,500" or "٢٬٥٠٠": , and ٬ group thousands; only . or ٫ is a decimal point
  // (latinDigits alone would read "2,500" as 2.5)
  const value = Number(latinDigits(amount.replace(/[,٬\s]/g, '')).replace(/[^\d.]/g, ''));
  const ok = !!row && value > 0 && validDate;

  const save = async () => {
    if (!ok || busy || !row) return;
    setBusy(true);
    const done = await coach.addPayment(
      { client_id: row.id, amount: value, currency, method, status, paid_on: paidOn, package_name: row.package_name || k('defaultPackage', { n: weeks / 4 }), package_weeks: weeks, note: note.trim() || null },
      renew,
    );
    setBusy(false);
    if (!done) return showToast(k('failed'));
    success();
    showToast(k('paymentSaved'));
    goBack();
  };

  const input = (v: string, set: (s: string) => void, ph: string, opts: { numeric?: boolean; multiline?: boolean; label: string }) => (
    <TextInput
      value={v}
      onChangeText={set}
      placeholder={ph}
      placeholderTextColor={c.muted}
      keyboardType={opts.numeric ? 'decimal-pad' : 'default'}
      multiline={opts.multiline}
      accessibilityLabel={opts.label}
      style={{ color: c.fg, fontFamily: lang === 'ar' && !opts.numeric ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(opts.numeric ? 22 : 14), paddingVertical: sc(11), paddingHorizontal: sc(14), borderRadius: sc(14), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: opts.numeric ? 'left' : d.start, minHeight: opts.multiline ? sc(70) : undefined }}
    />
  );

  const list = coach.rows.filter((r) => !q.trim() || r.full_name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Screen gap={14} footer={<Btn title={busy ? '…' : ok ? k('savePayment') : row ? k(value > 0 ? 'badDateShort' : 'enterAmount') : k('pickClient')} onPress={save} ghost={!ok} />}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={16} numberOfLines={1}>
              {k('recordPayment')}
            </Txt>
            <Txt size={11.5} muted numberOfLines={1}>
              {row ? row.full_name : k('pickClient')}
            </Txt>
          </View>
        </Row>
      </Rise>

      <Rise i={1} style={{ gap: sc(8) }}>
        <Label>{k('colClient')}</Label>
        {row ? (
          <Card pad={12}>
            <Row gap={10}>
              <Initials name={row.full_name} size={36} />
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13.5}>
                  {row.full_name}
                </Txt>
                <Txt size={11} muted>
                  {prev ? k('lastPaidWas', { v: money(prev.amount, prev.currency, n) }) : k('firstPayment')}
                </Txt>
              </View>
              {params.client ? null : (
                <Press onPress={() => setClientId(null)}>
                  <Txt size={12} w={700} lime>
                    {k('change')}
                  </Txt>
                </Press>
              )}
            </Row>
          </Card>
        ) : (
          <Card pad={8}>
            {input(q, setQ, k('search'), { label: k('search') })}
            <View style={{ marginTop: sc(6) }}>
              {list.slice(0, 8).map((r) => (
                <Press key={r.id} onPress={() => pickClient(r.id)} accessibilityLabel={r.full_name}>
                  <Row gap={10} style={{ paddingVertical: sc(8), paddingHorizontal: sc(6) }}>
                    <Initials name={r.full_name} size={30} />
                    <Txt w={600} size={13} style={{ flex: 1 }}>
                      {r.full_name}
                    </Txt>
                  </Row>
                </Press>
              ))}
              {!list.length ? (
                <Txt size={12} muted align="center" style={{ padding: sc(10) }}>
                  {k('noMatch')}
                </Txt>
              ) : null}
            </View>
          </Card>
        )}
      </Rise>

      {waiting ? (
        <Card pad={12} border={c.orange}>
          <Row gap={10}>
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {k('hasPending', { v: money(waiting.amount, waiting.currency, n), d: n(shortDate(waiting.paid_on, lang)) })}
              </Txt>
              <Txt size={11} muted>
                {k('hasPendingD')}
              </Txt>
            </View>
            <Pill lime onPress={async () => {
              if (await coach.setPaymentStatus(waiting.id, 'paid', renew)) {
                success();
                showToast(k('markedPaid'));
                goBack();
              }
            }}>
              {k('markPaid')}
            </Pill>
          </Row>
        </Card>
      ) : null}

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{k('amount')}</Label>
        {input(amount, setAmount, '3000', { numeric: true, label: k('amount') })}
        <ChipRow>
          {CURRENCIES.map((x) => (
            <Chip key={x} label={x} on={currency === x} onPress={() => setCurrency(x)} />
          ))}
        </ChipRow>
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{k('method')}</Label>
        <ChipRow>
          {METHODS.map((m) => (
            <Chip key={m} label={k(METHOD_KEY[m])} on={method === m} onPress={() => setMethod(m)} />
          ))}
        </ChipRow>
      </Rise>

      <Rise i={4} style={{ gap: sc(8) }}>
        <Label>{k('paidOn')}</Label>
        <ChipRow>
          <Chip label={k('dayToday')} on={day === 'today'} onPress={() => setDay('today')} />
          <Chip label={k('dayYesterday')} on={day === 'yesterday'} onPress={() => setDay('yesterday')} />
          <Chip label={k('otherDay')} on={day === 'other'} onPress={() => setDay('other')} />
        </ChipRow>
        {day === 'other' ? input(other, setOther, 'YYYY-MM-DD', { label: k('paidOn') }) : null}
        <ChipRow>
          <Chip label={k('paid')} on={status === 'paid'} onPress={() => setStatus('paid')} />
          <Chip label={k('pending')} on={status === 'pending'} onPress={() => setStatus('pending')} />
        </ChipRow>
      </Rise>

      <Rise i={5} style={{ gap: sc(8) }}>
        <Label>{k('package')}</Label>
        <ChipRow>
          {WEEKS.map((w) => (
            <Chip key={w} label={k('nWeeks', { n: n(w) })} on={weeks === w} onPress={() => setWeeks(w)} />
          ))}
        </ChipRow>
        <Card pad={12}>
          <Row gap={10}>
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {k('startPackage')}
              </Txt>
              <Txt size={11} muted>
                {renew ? k('startPackageOn', { n: n(weeks), d: validDate && row ? n(shortDate(renewStart(row, paidOn), lang)) : '–' }) : k('keepPackage')}
              </Txt>
            </View>
            <Toggle on={renew} onChange={setRenew} />
          </Row>
        </Card>
      </Rise>

      <Rise i={6} style={{ gap: sc(8) }}>
        <Label>{k('noteOptional')}</Label>
        {input(note, setNote, k('notePh'), { multiline: true, label: k('noteOptional') })}
      </Rise>
    </Screen>
  );
}
