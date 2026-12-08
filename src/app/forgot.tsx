import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { latinDigits } from '../lib/digits';

// Forgot password: 1) type the email, we send a 6-digit code  2) type the code and a new password.
export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const app = useApp();
  const { c, t } = app;
  const d = useDir();
  const data = useData();
  const [email, setEmail] = useState(String(params.email ?? ''));
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  const e = email.trim().toLowerCase();

  const send = async () => {
    if (busy || wait > 0) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr('bad_email');
    setErr(null);
    setBusy(true);
    const error = await data.resetSend(e);
    setBusy(false);
    // 'wait' = a code went out less than a minute ago: it is still good
    if (error && error !== 'wait') return setErr(error);
    if (!error) setWait(60);
    if (sent) app.showToast(t('auth.codeSent'));
    setSent(true);
  };

  const save = async () => {
    if (busy) return;
    if (code.length !== 6) return setErr('wrong_code');
    if (password.length < 8) return setErr('weak_password');
    if (password !== password2) return setErr('pw_mismatch');
    setErr(null);
    setBusy(true);
    const error = await data.resetConfirm(e, code, password);
    setBusy(false);
    if (error) return setErr(error);
    success();
    app.showToast(t('auth.forgotDone'));
    router.dismissAll();
    router.replace('/');
  };

  const box = { color: c.fg, fontFamily: 'Inter_600SemiBold', fontSize: sc(15), paddingHorizontal: sc(12), paddingVertical: sc(13) } as const;
  const clear = () => {
    if (err) setErr(null);
  };

  return (
    <Screen
      gap={14}
      footer={
        busy ? (
          <View style={{ paddingVertical: sc(14), alignItems: 'center' }}>
            <ActivityIndicator color={c.limeText} />
          </View>
        ) : (
          <Btn title={t(sent ? 'auth.forgotSave' : 'auth.forgotSend')} onPress={sent ? save : send} />
        )
      }
    >
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn
          name="back"
          mirror
          onPress={() => {
            if (sent) {
              setSent(false);
              setErr(null);
            } else goBack();
          }}
          label={t('common.back')}
        />
        <View />
      </Row>
      <Rise key={`t${sent}`}>
        <Txt v="display" size={30} style={{ marginTop: sc(4) }}>
          {t('auth.forgotTitle')}
        </Txt>
        <Txt size={13} muted style={{ marginTop: sc(8), lineHeight: sc(19) }}>
          {sent ? t('auth.forgotSub2').replace('{email}', e) : t('auth.forgotSub')}
        </Txt>
      </Rise>

      {sent ? (
        <Rise i={1} style={{ gap: sc(10) }}>
          <Label>{t('auth.code')}</Label>
          <Card pad={4}>
            <TextInput
              value={code}
              onChangeText={(v) => {
                setCode(latinDigits(v).replace(/\D/g, '').slice(0, 6));
                clear();
              }}
              placeholder="000000"
              placeholderTextColor={c.muted}
              accessibilityLabel={t('auth.code')}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              style={{ color: c.fg, fontFamily: 'Inter_700Bold', fontSize: sc(26), letterSpacing: sc(8), textAlign: 'center', paddingVertical: sc(12) }}
            />
          </Card>
          <Label style={{ marginTop: sc(4) }}>{t('auth.newPassword')}</Label>
          <Card pad={4}>
            <TextInput
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                clear();
              }}
              placeholder={t('auth.newPassword')}
              placeholderTextColor={c.muted}
              accessibilityLabel={t('auth.newPassword')}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              textContentType="newPassword"
              autoComplete="new-password"
              returnKeyType="next"
              style={[box, { textAlign: password ? 'left' : d.start, writingDirection: 'ltr' }]}
            />
          </Card>
          <Txt size={11} muted>
            {t('auth.pwHint')}
          </Txt>
          <Label style={{ marginTop: sc(4) }}>{t('auth.password2')}</Label>
          <Card pad={4}>
            <TextInput
              value={password2}
              onChangeText={(v) => {
                setPassword2(v);
                clear();
              }}
              placeholder={t('auth.password2')}
              placeholderTextColor={c.muted}
              accessibilityLabel={t('auth.password2')}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              textContentType="newPassword"
              autoComplete="new-password"
              returnKeyType="go"
              onSubmitEditing={save}
              style={[box, { textAlign: password2 ? 'left' : d.start, writingDirection: 'ltr' }]}
            />
          </Card>
          {err ? (
            <Txt size={12.5} w={700} color={c.orange} accessibilityLiveRegion="polite">
              {t(`auth.err.${err}` as StringKey)}
            </Txt>
          ) : (
            <Txt size={11.5} muted>
              {t('auth.codeSpam')}
            </Txt>
          )}
          <Press onPress={send}>
            <Txt size={12.5} w={700} align="center" color={wait > 0 ? c.muted : c.limeText} style={{ paddingVertical: sc(8) }}>
              {wait > 0 ? t('auth.codeResendIn').replace('{s}', app.n(wait)) : t('auth.codeResend')}
            </Txt>
          </Press>
        </Rise>
      ) : (
        <Rise i={1} style={{ gap: sc(10) }}>
          <Label>{t('auth.email')}</Label>
          <Card pad={4}>
            <TextInput
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clear();
              }}
              placeholder={t('auth.email')}
              placeholderTextColor={c.muted}
              accessibilityLabel={t('auth.email')}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="send"
              onSubmitEditing={send}
              style={[box, { textAlign: email ? 'left' : d.start, writingDirection: 'ltr' }]}
            />
          </Card>
          {err ? (
            <Txt size={12.5} w={700} color={c.orange} accessibilityLiveRegion="polite">
              {t(`auth.err.${err}` as StringKey)}
            </Txt>
          ) : null}
        </Rise>
      )}
    </Screen>
  );
}
