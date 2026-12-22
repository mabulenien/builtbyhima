import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { latinDigits } from '../lib/digits';
import { lastLogin, type LastLogin } from '../lib/lastLogin';
import { emailTypo } from '../lib/emailTypo';
import { supabase } from '../lib/supabase';

// Sign in with Apple needs build 16; an older build without the native part simply hides the button
let AppleAuthentication: typeof import('expo-apple-authentication') | null = null;
try {
  AppleAuthentication = require('expo-apple-authentication');
} catch {
  AppleAuthentication = null;
}

// Account: create one at the end of onboarding, or log in on a new phone.
export default function Auth() {
  const { mode, invited } = useLocalSearchParams<{ mode?: string; invited?: string }>();
  const app = useApp();
  const { c, t, coached } = app;
  const d = useDir();
  const data = useData();
  const [signup, setSignup] = useState(mode !== 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // after "Create account": the 6-digit code that was emailed
  const [codeStep, setCodeStep] = useState(false);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  // how this phone signed in last time: said on the page, and its email filled in on Log in
  const [last, setLast] = useState<LastLogin | null>(null);
  useEffect(() => {
    lastLogin().then((v) => {
      setLast(v);
      if (v?.how === 'email' && v.email && mode === 'login') setEmail((e) => e || v.email!);
    });
  }, [mode]);
  // the account was made but the onboarding answers could not be saved to it
  const [saveFail, setSaveFail] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // the answers from onboarding become the profile, then into the app
  const finish = async () => {
    const profile = {
      // a name from the Apple account is kept when onboarding had none
      ...(app.name.trim() ? { full_name: app.name.trim() } : {}),
      sex: app.sex,
      goal: app.goal,
      // activated by Hima: the account already has what Hima picked (the server set it at sign-up)
      ...(invited === '1' ? {} : { coached: app.coached }),
      checkin_day: app.checkinDay,
      height_cm: app.height,
      // the starting weight is set once: an account that already has one keeps it
      ...(data.profile?.start_weight_kg ? {} : { start_weight_kg: app.weight }),
      goal_weight_kg: app.goalWeight,
      lang: app.lang,
      onboarded: true,
    };
    // the account is made at this point: the answers must reach it. Two tries; if both fail he sees why and
    // a Try again button, and the answers stay on the phone until a save works (never into the app half-saved)
    setBusy(true);
    let failed: string | null = 'failed';
    try {
      failed = await data.saveProfile(profile);
      if (failed) failed = await data.saveProfile(profile);
    } catch {
      failed = 'failed';
    }
    setBusy(false);
    if (failed) {
      setSaveFail(true);
      return;
    }
    setSaveFail(false);
    success();
    app.set({ onboarded: true });
    try {
      router.dismissAll();
    } catch {}
    router.replace('/(tabs)');
  };

  // the code must be sent once only: the last digit sends it by itself, and a tap on Confirm
  // (or the keyboard filling the code in twice) must not send it again while it is being checked
  const checking = useRef(false);
  const confirmCode = async (value = code) => {
    if (checking.current) return;
    if (value.length !== 6) return setErr('wrong_code');
    checking.current = true;
    setErr(null);
    setBusy(true);
    const error = await data.verifyEmail(email.trim().toLowerCase(), password, value);
    if (error) {
      checking.current = false;
      setBusy(false);
      return setErr(error);
    }
    await finish();
    checking.current = false;
  };

  const resend = async () => {
    if (busy || wait > 0) return;
    setErr(null);
    setBusy(true);
    const r = await data.signUp(email.trim().toLowerCase(), password);
    setBusy(false);
    if (r === 'code') {
      setCode('');
      setWait(60);
      return app.showToast(t('auth.codeSent'));
    }
    // the account was already made by an earlier code: log him in instead of sending him away
    if (r === 'email_taken' && !(await data.signIn(email.trim().toLowerCase(), password))) return finish();
    setErr(r ?? 'failed');
  };

  // Sign in with Apple: shown on iPhone only
  const [appleOk, setAppleOk] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios' || !AppleAuthentication) return;
    AppleAuthentication.isAvailableAsync().then(setAppleOk, () => setAppleOk(false));
  }, []);
  const apple = async () => {
    if (busy) return;
    setErr(null);
    setBusy(true);
    const error = await data.signInApple();
    if (error) {
      setBusy(false);
      return error === 'cancel' ? undefined : setErr(error === 'offline' ? 'offline' : 'apple_failed');
    }
    if (signup) {
      // "Sign up with Apple" on an Apple ID that already has a set-up account: open it as it is. Writing the
      // new answers over it switched a paying Hima client to "On my own" (Dec 22).
      const { data: s } = await supabase.auth.getSession();
      const id = s.session?.user.id;
      const { data: p } = id ? await supabase.from('profiles').select('onboarded').eq('id', id).maybeSingle() : { data: null };
      if (!p?.onboarded) return finish();
      app.showToast(app.lang === 'ar' ? 'لديك حساب بالفعل. أهلًا بعودتك.' : 'You already have an account. Welcome back.');
      app.set({ onboarded: true });
    }
    setBusy(false);
    success();
    router.dismissAll();
    router.replace('/');
  };

  // "gmail.con": asked once before the code goes out; "Keep mine" sends it as typed
  const [typo, setTypo] = useState<string | null>(null);
  const [typoOk, setTypoOk] = useState('');
  const submit = async () => {
    if (busy) return;
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr('bad_email');
    const fix = emailTypo(e);
    if (fix && typoOk !== e) {
      setErr(null);
      return setTypo(fix);
    }
    setTypo(null);
    if (signup && password.length < 8) return setErr('weak_password');
    if (signup && password !== password2) return setErr('pw_mismatch');
    setErr(null);
    setBusy(true);
    if (signup) {
      const error = await data.signUp(e, password);
      // 'wait' = a code went out less than a minute ago (he came back to this page): it is still good
      if (error === 'code' || error === 'wait') {
        setBusy(false);
        setCode('');
        if (error === 'code') setWait(60);
        return setCodeStep(true);
      }
      if (error) {
        setBusy(false);
        return setErr(error);
      }
      await finish();
    } else {
      const error = await data.signIn(e, password);
      setBusy(false);
      if (error) return setErr(error);
      success();
      // the profile loads in the background; the start screen sends them on
      router.dismissAll();
      router.replace('/');
    }
  };

  const field = (value: string, onChange: (v: string) => void, label: string, secure?: boolean) => (
    <Card pad={4}>
      <Row>
        <TextInput
          value={value}
          onChangeText={(v) => {
            onChange(v);
            if (err) setErr(null);
          }}
          placeholder={label}
          placeholderTextColor={c.muted}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={secure ? 'default' : 'email-address'}
          textContentType={secure ? (signup ? 'newPassword' : 'password') : 'emailAddress'}
          autoComplete={secure ? (signup ? 'new-password' : 'current-password') : 'email'}
          secureTextEntry={secure && !show}
          returnKeyType={secure ? 'go' : 'next'}
          onSubmitEditing={secure && !(signup && value === password && label === t('auth.password')) ? submit : undefined}
          style={{
            flex: 1,
            color: c.fg,
            fontFamily: 'Inter_600SemiBold',
            fontSize: sc(15),
            paddingHorizontal: sc(12),
            paddingVertical: sc(13),
            // emails and passwords are always typed left to right
            textAlign: value ? 'left' : d.start,
            writingDirection: 'ltr',
          }}
        />
        {secure ? (
          <Press onPress={() => setShow(!show)} accessibilityLabel={label}>
            <View style={{ paddingHorizontal: sc(12), paddingVertical: sc(10) }}>
              <Icon name={show ? 'eye' : 'eyeOff'} size={sc(16)} color={c.muted} />
            </View>
          </Press>
        ) : null}
      </Row>
    </Card>
  );

  if (saveFail)
    return (
      <Screen
        gap={14}
        footer={
          busy ? (
            <View style={{ paddingVertical: sc(14), alignItems: 'center' }}>
              <ActivityIndicator color={c.limeText} />
            </View>
          ) : (
            <Btn title={app.lang === 'ar' ? 'حاول مرة أخرى' : 'Try again'} onPress={() => finish()} />
          )
        }
      >
        <Rise>
          <Txt v="display" size={28} style={{ marginTop: sc(40) }}>
            {app.lang === 'ar' ? 'لم نتمكن من حفظ إجاباتك' : "We couldn't save your answers"}
          </Txt>
          <Txt size={13} w={700} color={c.orange} style={{ marginTop: sc(10), lineHeight: sc(19) }} accessibilityLiveRegion="polite">
            {app.lang === 'ar'
              ? 'تم إنشاء حسابك، لكن حفظ بياناتك لم يكتمل. تحقّق من اتصالك بالإنترنت ثم حاول مرة أخرى؛ إجاباتك محفوظة على هاتفك.'
              : 'Your account is made, but your details did not save. Check your internet and try again. Your answers are kept on this phone.'}
          </Txt>
        </Rise>
      </Screen>
    );

  if (codeStep)
    return (
      <Screen
        gap={14}
        footer={
          busy ? (
            <View style={{ paddingVertical: sc(14), alignItems: 'center' }}>
              <ActivityIndicator color={c.limeText} />
            </View>
          ) : (
            <Btn title={t('auth.codeConfirm')} onPress={() => confirmCode()} />
          )
        }
      >
        <Row between style={{ marginTop: sc(2) }}>
          <IconBtn
            name="back"
            mirror
            onPress={() => {
              setCodeStep(false);
              setErr(null);
            }}
            label={t('common.back')}
          />
          <View />
        </Row>
        <Rise>
          <Txt v="display" size={30} style={{ marginTop: sc(4) }}>
            {t('auth.codeTitle')}
          </Txt>
          <Txt size={13} muted style={{ marginTop: sc(8), lineHeight: sc(19) }}>
            {t('auth.codeSub').replace('{email}', email.trim().toLowerCase())}
          </Txt>
        </Rise>
        <Rise i={1} style={{ gap: sc(10) }}>
          <Label>{t('auth.code')}</Label>
          <Card pad={4}>
            <TextInput
              value={code}
              onChangeText={(v) => {
                const digits = latinDigits(v).replace(/\D/g, '').slice(0, 6);
                setCode(digits);
                if (err) setErr(null);
                // the last digit sends it, no extra tap needed
                if (digits.length === 6 && digits !== code) confirmCode(digits);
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
          {err ? (
            <Txt size={12.5} w={700} color={c.orange} accessibilityLiveRegion="polite">
              {t(`auth.err.${err}` as StringKey)}
            </Txt>
          ) : (
            <Txt size={11.5} muted>
              {t('auth.codeSpam')}
            </Txt>
          )}
        </Rise>
        <Press onPress={resend}>
          <Txt size={12.5} w={700} align="center" color={wait > 0 ? c.muted : c.limeText} style={{ paddingVertical: sc(8) }}>
            {wait > 0 ? t('auth.codeResendIn').replace('{s}', app.n(wait)) : t('auth.codeResend')}
          </Txt>
        </Press>
        <Press
          onPress={() => {
            setCodeStep(false);
            setErr(null);
          }}
        >
          <Txt size={12.5} muted align="center" style={{ paddingVertical: sc(4) }}>
            {t('auth.codeChange')}
          </Txt>
        </Press>
      </Screen>
    );

  return (
    <Screen
      gap={14}
      typingFooter={busy ? undefined : <Btn title={t(signup ? 'auth.create' : 'auth.login')} onPress={submit} />}
      footer={
        busy ? (
          <View style={{ paddingVertical: sc(14), alignItems: 'center' }}>
            <ActivityIndicator color={c.limeText} />
          </View>
        ) : (
          <View style={{ gap: sc(10) }}>
            {/* Apple first: one tap, nothing to type (Dec 22 review) */}
            {appleOk && AppleAuthentication ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={signup ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={app.isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={sc(16)}
                style={{ height: sc(50), width: '100%' }}
                onPress={apple}
              />
            ) : null}
            <Btn title={t(signup ? 'auth.create' : 'auth.login')} onPress={submit} />
          </View>
        )
      }
    >
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <View />
      </Row>
      <Rise key={`t${signup}`}>
        <Txt v="display" size={30} style={{ marginTop: sc(4) }}>
          {t(signup ? 'auth.signupTitle' : 'auth.loginTitle')}
        </Txt>
        <Txt size={13} muted style={{ marginTop: sc(8), lineHeight: sc(19) }}>
          {t(signup ? 'auth.signupSub' : 'auth.loginSub')}
        </Txt>
      </Rise>

      <Rise i={1} style={{ gap: sc(10) }}>
        <Label>{t('auth.email')}</Label>
        {field(email, setEmail, t('auth.email'))}
        <Label style={{ marginTop: sc(4) }}>{t('auth.password')}</Label>
        {field(password, setPassword, t('auth.password'), true)}
        {signup ? (
          <Txt size={11} muted>
            {t('auth.pwHint')}
          </Txt>
        ) : null}
        {signup ? (
          <>
            <Label style={{ marginTop: sc(4) }}>{t('auth.password2')}</Label>
            {field(password2, setPassword2, t('auth.password2'), true)}
          </>
        ) : null}
        {last && !err ? (
          <Card padV={10} padH={12}>
            <Txt size={12} muted style={{ lineHeight: sc(18) }}>
              {signup
                ? t('auth.haveAccount')
                : last.how === 'apple'
                  ? t('auth.lastApple')
                  : t('auth.lastEmail').replace('{e}', '\u2066' + (last.email ?? '') + '\u2069')}
            </Txt>
            {signup ? (
              <Press
                onPress={() => {
                  setSignup(false);
                  setErr(null);
                  if (last.how === 'email' && last.email) setEmail((e) => e || last.email!);
                }}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <Txt size={12.5} w={700} lime>
                  {t('auth.goLogin')}
                </Txt>
              </Press>
            ) : null}
          </Card>
        ) : null}
        {typo ? (
          <Card padV={10} padH={12} border={c.orange}>
            <Txt size={13} w={700} accessibilityLiveRegion="polite">
              {t('auth.typo').replace('{e}', '\u2066' + typo + '\u2069')}
            </Txt>
            <Row gap={16} style={{ marginTop: sc(4) }}>
              <Press
                onPress={() => {
                  setEmail(typo);
                  setTypo(null);
                }}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <Txt size={13} w={800} lime>
                  {t('auth.typoUse')}
                </Txt>
              </Press>
              <Press
                onPress={() => {
                  setTypoOk(email.trim().toLowerCase());
                  setTypo(null);
                }}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <Txt size={13} w={700} muted>
                  {t('auth.typoKeep')}
                </Txt>
              </Press>
            </Row>
          </Card>
        ) : null}
        {err ? (
          <Txt size={12.5} w={700} color={c.orange} accessibilityLiveRegion="polite">
            {t(`auth.err.${err}` as StringKey)}
          </Txt>
        ) : null}
        {signup ? null : (
          <Press onPress={() => router.push(`/forgot?email=${encodeURIComponent(email.trim())}` as never)}>
            <Txt size={12.5} w={700} lime style={{ paddingVertical: sc(4) }}>
              {t('auth.forgot')}
            </Txt>
          </Press>
        )}
      </Rise>

      {signup ? (
        <Rise i={2}>
          <Row gap={8} align="flex-start">
            <Icon name="lock" size={sc(14)} color={c.limeText} />
            <Txt size={11.5} muted style={{ flex: 1, lineHeight: sc(17) }}>
              {t(coached ? 'auth.privacyCoached' : 'auth.privacySelf')}
            </Txt>
          </Row>
          {/* Apple review: the terms and privacy policy are one tap away before the account is made */}
          <Txt size={11.5} muted style={{ marginTop: sc(10), lineHeight: sc(17) }}>
            {t('auth.agree')}{' '}
            <Txt size={11.5} w={700} lime onPress={() => router.push('/legal?tab=terms' as never)} accessibilityRole="link">
              {t('auth.terms')}
            </Txt>{' '}
            {t('auth.and')}{' '}
            <Txt size={11.5} w={700} lime onPress={() => router.push('/legal' as never)} accessibilityRole="link">
              {t('auth.privacy')}
            </Txt>
            .
          </Txt>
        </Rise>
      ) : null}

      <Press
        onPress={() => {
          if (signup) {
            setSignup(false);
            setErr(null);
          } else if (app.onboarded || mode === 'login') {
            // new here: answer the onboarding questions first
            router.replace('/onboarding');
          } else {
            setSignup(true);
          }
        }}
      >
        <Txt size={12.5} muted align="center" style={{ paddingVertical: sc(8) }}>
          {t(signup ? 'auth.toLogin' : 'auth.toSignup')}{' '}
          <Txt size={12.5} w={700} lime>
            {t(signup ? 'auth.login' : 'auth.start')}
          </Txt>
        </Txt>
      </Press>
    </Screen>
  );
}
