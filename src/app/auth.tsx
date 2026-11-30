import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

// Account: create one at the end of onboarding, or log in on a new phone.
export default function Auth() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const app = useApp();
  const { c, t, coached } = app;
  const d = useDir();
  const data = useData();
  const [signup, setSignup] = useState(mode !== 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr('bad_email');
    if (signup && password.length < 8) return setErr('weak_password');
    setErr(null);
    setBusy(true);
    if (signup) {
      const error = await data.signUp(e, password);
      if (error) {
        setBusy(false);
        return setErr(error);
      }
      // the answers from onboarding become the profile
      await data.saveProfile({
        full_name: app.name.trim(),
        sex: app.sex,
        goal: app.goal,
        coached: app.coached,
        checkin_day: app.checkinDay,
        height_cm: app.height,
        start_weight_kg: app.weight,
        goal_weight_kg: app.goalWeight,
        lang: app.lang,
        onboarded: true,
      });
      setBusy(false);
      success();
      app.set({ onboarded: true });
      router.dismissAll();
      router.replace('/(tabs)');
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
          onSubmitEditing={secure ? submit : undefined}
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

  return (
    <Screen
      gap={14}
      footer={
        busy ? (
          <View style={{ paddingVertical: sc(14), alignItems: 'center' }}>
            <ActivityIndicator color={c.limeText} />
          </View>
        ) : (
          <Btn title={t(signup ? 'auth.create' : 'auth.login')} onPress={submit} />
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
        {err ? (
          <Txt size={12.5} w={700} color={c.orange} accessibilityLiveRegion="polite">
            {t(`auth.err.${err}` as StringKey)}
          </Txt>
        ) : null}
      </Rise>

      {signup ? (
        <Rise i={2}>
          <Row gap={8} align="flex-start">
            <Icon name="lock" size={sc(14)} color={c.limeText} />
            <Txt size={11.5} muted style={{ flex: 1, lineHeight: sc(17) }}>
              {t(coached ? 'auth.privacyCoached' : 'auth.privacySelf')}
            </Txt>
          </Row>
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
