import React, { useCallback, useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow, Stepper } from '../../components/Build';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row, success } from '../../components/ui';
import { CURRENCIES, Currency, currenciesOf, Method, PICK_METHODS } from '../../data/money';
import { goBack } from '../../data/nav';
import { METHOD_KEY, useK } from '../../i18n/coach';
import { latinDigits } from '../../lib/digits';
import { supabase } from '../../lib/supabase';
import { useApp, useDir } from '../../state/app';
import { useCoach } from '../../state/coach';
import { sc } from '../../theme/scale';

type Invite = { email: string; package_weeks: number; amount: number; currency: string; created_at: string; kind?: 'hima' | 'self' };

// Coach · activate a client by email, with no payment in the app (he paid outside, or it is free).
// Has an account already: the package starts now. No account yet: it waits for his sign-up with that email.
export default function CoachActivate() {
  const { c, n, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const coach = useCoach();
  const [email, setEmail] = useState('');
  const [kind, setKind] = useState<'hima' | 'self'>('hima');
  const [weeks, setWeeks] = useState(12);
  const [amount, setAmount] = useState('0');
  const [currency, setCurrency] = useState<Currency>(currenciesOf(coach.payments)[0] ?? 'EGP');
  const [method, setMethod] = useState<Method>('instapay');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<Invite[]>([]);

  const load = useCallback(
    () =>
      supabase
        .from('client_invites')
        .select('*')
        .is('used_at', null)
        .order('created_at', { ascending: false })
        .then(({ data }) => setWaiting((data ?? []) as Invite[])),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const e = email.trim().toLowerCase();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const value = Number(latinDigits(amount.replace(/[,٬\s]/g, '')).replace(/[^\d.]/g, ''));
  const amountOk = /\d/.test(latinDigits(amount)) && value >= 0;
  const ok = emailOk && amountOk && !busy;

  const save = async () => {
    if (!emailOk) return showToast(k('badEmail'));
    if (!amountOk) return showToast(k('enterAmount'));
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('coach_activate_client', {
      p_email: e,
      p_package: 'Coaching',
      p_weeks: weeks,
      p_amount: value,
      p_currency: currency,
      p_method: method,
      p_kind: kind,
    });
    setBusy(false);
    const r = (data ?? {}) as { status?: string; name?: string };
    if (error || !r.status) return showToast(k('failed'));
    if (r.status === 'bad_email') return showToast(k('badEmail'));
    if (r.status === 'is_coach') return showToast(k('isCoachEmail'));
    success();
    if (r.status === 'activated') {
      showToast(k('activatedNow', { name: r.name || e }));
      coach.refresh();
      return goBack();
    }
    showToast(k('invitedNow'));
    setEmail('');
    load();
  };

  const remove = async (x: string) => {
    const { error } = await supabase.from('client_invites').delete().eq('email', x);
    if (error) return showToast(k('failed'));
    setWaiting((w) => w.filter((i) => i.email !== x));
  };

  const input = (v: string, set: (s: string) => void, ph: string, label: string, numeric?: boolean) => (
    <TextInput
      value={v}
      onChangeText={set}
      placeholder={ph}
      placeholderTextColor={c.muted}
      keyboardType={numeric ? 'decimal-pad' : 'email-address'}
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={label}
      style={{ color: c.fg, fontFamily: 'Inter_600SemiBold', fontSize: sc(numeric ? 22 : 15), paddingVertical: sc(11), paddingHorizontal: sc(14), borderRadius: sc(14), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: 'left', writingDirection: 'ltr' }}
    />
  );

  return (
    <Screen gap={14} footer={<Btn title={busy ? '…' : k('activate')} onPress={save} ghost={!ok} />}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <Txt w={800} size={16} style={{ flex: 1 }} numberOfLines={1}>
            {k('addByEmail')}
          </Txt>
        </Row>
      </Rise>

      <Rise i={1} style={{ gap: sc(8) }}>
        <Label>{k('clientEmail')}</Label>
        {input(email, setEmail, 'name@gmail.com', k('clientEmail'))}
        <Txt size={11.5} muted style={{ lineHeight: sc(17) }}>
          {k('addByEmailD')}
        </Txt>
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{k('activateKind')}</Label>
        <ChipRow>
          <Chip label={k('kindHima')} on={kind === 'hima'} onPress={() => setKind('hima')} />
          <Chip label={k('kindSelf')} on={kind === 'self'} onPress={() => setKind('self')} />
        </ChipRow>
        <Txt size={11} muted style={{ lineHeight: sc(16) }}>
          {k(kind === 'hima' ? 'kindHimaD' : 'kindSelfD')}
        </Txt>
        <Row between>
          <Txt size={12.5}>{k('pkgWeeks')}</Txt>
          <Stepper wide label={k('pkgWeeks')} text={k('nWeeks', { n: n(weeks) })} onMinus={() => setWeeks(Math.max(1, weeks - 1))} onPlus={() => setWeeks(Math.min(104, weeks + 1))} />
        </Row>
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{k('amountFree')}</Label>
        {input(amount, setAmount, '0', k('amount'), true)}
        <ChipRow>
          {CURRENCIES.map((x) => (
            <Chip key={x} label={x} on={currency === x} onPress={() => setCurrency(x)} />
          ))}
        </ChipRow>
        <ChipRow>
          {PICK_METHODS.map((m) => (
            <Chip key={m} label={k(METHOD_KEY[m])} on={method === m} onPress={() => setMethod(m)} />
          ))}
        </ChipRow>
        <Txt size={11} muted style={{ lineHeight: sc(16) }}>
          {k('appleTip')}
        </Txt>
      </Rise>

      {waiting.length ? (
        <Rise i={4} style={{ gap: sc(8) }}>
          <Label>{k('waitingSignup')}</Label>
          {waiting.map((w) => (
            <Card key={w.email} pad={12}>
              <Row gap={10}>
                <View style={{ flex: 1 }}>
                  <Txt w={700} size={13} style={{ writingDirection: 'ltr', textAlign: d.start }} numberOfLines={1}>
                    {w.email}
                  </Txt>
                  <Txt size={11} muted>
                    {k(w.kind === 'self' ? 'kindSelf' : 'kindHima')} · {k('nWeeks', { n: n(w.package_weeks) })}
                  </Txt>
                </View>
                <Press onPress={() => remove(w.email)} style={{ minHeight: 40, justifyContent: 'center' }}>
                  <Txt size={12} w={700} color={c.orange}>
                    {k('remove')}
                  </Txt>
                </Press>
              </Row>
            </Card>
          ))}
        </Rise>
      ) : null}
    </Screen>
  );
}
