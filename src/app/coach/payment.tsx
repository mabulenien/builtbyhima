import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow, Stepper } from '../../components/Build';
import { Initials, shortDate } from '../../components/CoachUI';
import { ask } from '../../components/Dash';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Press, Rise, Row, Toggle, success } from '../../components/ui';
import { addDays, matchesClient, parseDay, pkg, renewStart, ymd } from '../../data/coach';
import { byClient, CURRENCIES, Currency, currenciesOf, lastPaid, Method, PICK_METHODS, money, PayStatus } from '../../data/money';
import { goBack } from '../../data/nav';
import { METHOD_KEY, useK } from '../../i18n/coach';
import { useApp, useDir } from '../../state/app';
import { useCoach } from '../../state/coach';
import { sc } from '../../theme/scale';
import { latinDigits } from '../../lib/digits';

// Coach · record a payment (who paid, how much, how, and whether their package starts again),
// or change / delete one already recorded (?edit=<payment id>).
export default function CoachPayment() {
  const params = useLocalSearchParams<{ client?: string; renew?: string; edit?: string }>();
  const { c, n, lang, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const coach = useCoach();
  const pays = useMemo(() => byClient(coach.payments), [coach.payments]);
  const editing = params.edit ? coach.payments.find((x) => x.id === params.edit) : undefined;
  const isEdit = !!params.edit;
  const mainCur = currenciesOf(coach.payments)[0] ?? 'EGP';

  const [clientId, setClientId] = useState<string | null>(editing?.client_id || params.client || null);
  const row = clientId ? coach.client(clientId) : undefined;
  const prev = clientId ? lastPaid(pays[clientId]) : null;
  const p = row ? pkg(row) : null;
  const waiting = !isEdit && clientId ? (pays[clientId] ?? []).find((x) => x.status === 'pending') : undefined;

  const today = ymd(new Date());
  const [q, setQ] = useState('');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : prev ? String(prev.amount) : '');
  const [currency, setCurrency] = useState<Currency>(editing?.currency ?? prev?.currency ?? mainCur);
  const [method, setMethod] = useState<Method>(editing?.method ?? prev?.method ?? 'instapay');
  const [status, setStatus] = useState<PayStatus>(editing?.status ?? 'paid');
  const [day, setDay] = useState<'today' | 'yesterday' | 'other'>(editing ? 'other' : 'today');
  const [other, setOther] = useState(editing?.paid_on ?? today);
  // the package length the client had last time
  const [weeks, setWeeks] = useState<number>(prev?.package_weeks ?? row?.package_weeks ?? 12);
  // a renewal (or no package yet) starts the package again on the payment day
  const [renew, setRenew] = useState<boolean>(editing ? coach.renewOnPaid(editing.id) : params.renew === '1' || !p || p.state === 'none' || p.state === 'ended' || p.state === 'ending');
  const [note, setNote] = useState(editing?.note ?? '');
  const [busy, setBusy] = useState(false);

  const pickClient = (id: string) => {
    setClientId(id);
    const last = lastPaid(pays[id]);
    const r = coach.client(id);
    // start from this client's last payment, or from an empty form (never the previous client's amount)
    setAmount(last ? String(last.amount) : '');
    setCurrency(last?.currency ?? mainCur);
    setMethod(last?.method ?? 'instapay');
    setWeeks(last?.package_weeks ?? r?.package_weeks ?? 12);
    const st = r ? pkg(r).state : 'none';
    setRenew(st !== 'active');
  };

  const paidOn = day === 'today' ? today : day === 'yesterday' ? addDays(today, -1) : parseDay(other) ?? '';
  const validDate = !!paidOn;
  const future = validDate && paidOn > today;
  // money is typed like "2,500" or "٢٬٥٠٠": , and ٬ group thousands; only . or ٫ is a decimal point
  // (latinDigits alone would read "2,500" as 2.5)
  const value = Number(latinDigits(amount.replace(/[,٬\s]/g, '')).replace(/[^\d.]/g, ''));
  // 0 = free coaching (a package the coach gives for free): still starts the package, adds nothing to Money
  const typed = /\d/.test(latinDigits(amount));
  const amountOk = typed && value >= 0;
  const ok = !!row && amountOk && validDate && !future;
  const okEdit = !!editing && amountOk && validDate && !future;

  const save = async () => {
    if (isEdit) {
      if (!okEdit || busy || !editing) return;
      setBusy(true);
      const done = await coach.updatePayment(editing.id, { amount: value, currency, method, status, paid_on: paidOn, note: note.trim() || null }, editing.status === 'pending' && row ? renew : undefined);
      setBusy(false);
      if (!done) return showToast(k('failed'));
      success();
      showToast(k('saved'));
      return goBack();
    }
    if (!ok || busy || !row) return;
    setBusy(true);
    const done = await coach.addPayment(
      { client_id: row.id, amount: value, currency, method, status, paid_on: paidOn, package_name: row.package_name || k('defaultPackage', { n: Math.max(1, Math.round(weeks / 4)) }), package_weeks: weeks, note: note.trim() || null },
      renew,
    );
    setBusy(false);
    if (!done) return showToast(k('failed'));
    success();
    showToast(k('paymentSaved'));
    goBack();
  };

  const remove = async () => {
    if (!editing || busy) return;
    if (!(await ask(k('deletePaymentQ'), k('deleteYes'), k('cancel')))) return;
    setBusy(true);
    const done = await coach.deletePayment(editing.id);
    setBusy(false);
    if (!done) return showToast(k('failed'));
    showToast(k('paymentDeleted'));
    goBack();
  };

  const dateError = day === 'other' && other.trim() ? (!validDate ? k('dateFormat') : future ? k('futureDate') : null) : null;
  const footerTitle = busy
    ? '…'
    : isEdit
      ? okEdit
        ? k('saveChanges')
        : amountOk
          ? k('badDateShort')
          : k('enterAmount')
      : ok
        ? k('savePayment')
        : row
          ? k(amountOk ? 'badDateShort' : 'enterAmount')
          : k('pickClient');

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

  const list = coach.rows.filter((r) => matchesClient(r, q));

  return (
    <Screen gap={14} footer={<Btn title={footerTitle} onPress={save} ghost={!(isEdit ? okEdit : ok)} />}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={16} numberOfLines={1}>
              {isEdit ? k('editPayment') : k('recordPayment')}
            </Txt>
            <Txt size={11.5} muted numberOfLines={1}>
              {row ? row.full_name : isEdit ? k('formerClient') : k('pickClient')}
            </Txt>
          </View>
          {editing ? <IconBtn name="trash" onPress={remove} label={k('deletePayment')} /> : null}
        </Row>
      </Rise>

      {isEdit && !editing ? (
        <Card>
          <Txt size={12.5} muted>
            {coach.loaded ? k('paymentNotFound') : ''}
          </Txt>
        </Card>
      ) : null}

      <Rise i={1} style={{ gap: sc(8) }}>
        <Label>{k('colClient')}</Label>
        {row ? (
          <Card pad={12}>
            <Row gap={10}>
              <Initials uid={row.id} name={row.full_name} size={36} />
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13.5}>
                  {row.full_name}
                </Txt>
                <Txt size={11} muted>
                  {prev ? k('lastPaidWas', { v: money(prev.amount, prev.currency, n) }) : k('firstPayment')}
                </Txt>
              </View>
              {params.client || isEdit ? null : (
                <Press onPress={() => setClientId(null)}>
                  <Txt size={12} w={700} lime>
                    {k('change')}
                  </Txt>
                </Press>
              )}
            </Row>
          </Card>
        ) : isEdit ? null : (
          <Card pad={8}>
            {input(q, setQ, k('search'), { label: k('search') })}
            <View style={{ marginTop: sc(6) }}>
              {list.slice(0, 8).map((r) => (
                <Press key={r.id} onPress={() => pickClient(r.id)} accessibilityLabel={r.full_name}>
                  <Row gap={10} style={{ paddingVertical: sc(8), paddingHorizontal: sc(6) }}>
                    <Initials uid={r.id} name={r.full_name} size={30} />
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
              <Press onPress={() => router.push('/coach/activate' as never)} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
                <Txt size={12.5} w={700} lime>
                  {k('notInList')}
                </Txt>
              </Press>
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
              if (!(await coach.setPaymentStatus(waiting.id, 'paid', renew))) return showToast(k('failed'));
              success();
              showToast(k('markedPaid'));
              goBack();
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
          {PICK_METHODS.map((m) => (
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
        {dateError ? (
          <Txt size={11.5} color={c.orange}>
            {dateError}
          </Txt>
        ) : null}
      </Rise>

      <Rise i={5} style={{ gap: sc(8) }}>
        <Label>{k('payStatus')}</Label>
        <ChipRow>
          <Chip label={k('paid')} on={status === 'paid'} onPress={() => setStatus('paid')} />
          <Chip label={k('pending')} on={status === 'pending'} onPress={() => setStatus('pending')} />
          {isEdit ? <Chip label={k('refunded')} on={status === 'refunded'} onPress={() => setStatus('refunded')} /> : null}
        </ChipRow>
      </Rise>

      {!isEdit || (editing?.status === 'pending' && row && editing.package_weeks) ? (
        <Rise i={6} style={{ gap: sc(8) }}>
          <Label>{k('package')}</Label>
          {isEdit ? null : (
            <Row between>
              <Txt size={12.5}>{k('pkgWeeks')}</Txt>
              <Stepper wide label={k('pkgWeeks')} text={k('nWeeks', { n: n(weeks) })} onMinus={() => setWeeks(Math.max(1, weeks - 1))} onPlus={() => setWeeks(Math.min(104, weeks + 1))} />
            </Row>
          )}
          <Card pad={12}>
            <Row gap={10}>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {k('startPackage')}
                </Txt>
                <Txt size={11} muted>
                  {renew
                    ? status === 'pending'
                      ? k('renewWhenPaid')
                      : k('startPackageOn', { n: n(isEdit ? editing?.package_weeks ?? weeks : weeks), d: validDate && row ? n(shortDate(renewStart(row, paidOn), lang)) : '–' })
                    : k('keepPackage')}
                </Txt>
              </View>
              <Toggle on={renew} onChange={setRenew} />
            </Row>
          </Card>
        </Rise>
      ) : null}

      <Rise i={7} style={{ gap: sc(8) }}>
        <Label>{k('noteOptional')}</Label>
        {input(note, setNote, k('notePh'), { multiline: true, label: k('noteOptional') })}
      </Rise>
    </Screen>
  );
}
