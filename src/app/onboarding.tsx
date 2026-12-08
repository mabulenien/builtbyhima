import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '../data/nav';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { NumField } from '../components/NumField';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Bar, Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { StringKey } from '../i18n/strings';
import { Goal, useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

const TOTAL = 5;

// 02 · Onboarding: name, goal, coaching type, check-in day, body numbers
export default function Onboarding() {
  const app = useApp();
  const { c, t, n, set } = app;
  const d = useDir();
  const [step, setStep] = useState(1);
  // opened from Profile > My details: everything is already answered, and Finish saves and goes back
  const edit = useLocalSearchParams<{ edit?: string }>().edit === '1';
  // nothing is chosen for the person: each answer is empty until they tap it
  const [picked, setPicked] = useState<Record<string, boolean>>(() =>
    edit ? { sex: true, goal: true, how: true, day: true, weight: true, height: true } : ({} as Record<string, boolean>),
  );
  const pick = (k: string) => setPicked((p) => (p[k] ? p : { ...p, [k]: true }));

  const data = useData();
  const [saving, setSaving] = useState(false);

  const next = async () => {
    if (step === 1 && !app.name.trim()) return app.showToast(t('ob.name.ph'));
    if (step === 1 && !picked.sex) return app.showToast(t('ob.pick'));
    if (step === 2 && !picked.goal) return app.showToast(t('ob.pick'));
    if (step === 3 && !picked.how) return app.showToast(t('ob.pick'));
    if (step === 4 && !picked.day) return app.showToast(t('ob.pick'));
    if (step === 5 && !(picked.weight && picked.height)) return app.showToast(t('ob.body.need'));
    if (step < TOTAL) return setStep(step + 1);
    if (edit && !data.session) {
      success();
      return goBack();
    }
    if (!data.session) {
      // last step: make the account, which saves these answers
      router.push('/auth?mode=signup');
      return;
    }
    // signed in (a new account, or editing My details): save the answers now
    if (saving) return;
    setSaving(true);
    const err = await data.saveProfile({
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
    // edits also reach the app at once (the profile copy follows after a refresh)
    setSaving(false);
    if (err) return app.showToast(t('auth.err.failed'));
    success();
    if (edit) {
      app.showToast(t('me.detailsSaved'));
      return goBack();
    }
    set({ onboarded: true });
    router.replace('/(tabs)');
  };
  const back = () => (step > 1 ? setStep(step - 1) : goBack());

  const titles: Record<number, StringKey> = {
    1: 'ob.name.title',
    2: 'ob.goal.title',
    3: 'ob.how.title',
    4: 'ob.day.title',
    5: 'ob.body.title',
  };

  return (
    <Screen gap={14} footer={<Btn title={step === TOTAL ? t(edit ? 'common.save' : 'ob.finish') : t('common.continue')} onPress={next} />}>
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn name="back" mirror onPress={back} label={t('common.back')} />
        <Txt size={11} muted>
          {t('ob.step', { n: step, total: TOTAL })}
        </Txt>
        <View style={{ width: sc(38) }} />
      </Row>
      <Bar value={step / TOTAL} delay={0} />
      <Rise key={`t${step}`}>
        <Txt v="display" size={28} style={{ marginTop: sc(4) }}>
          {t(titles[step])}
        </Txt>
      </Rise>

      <Rise key={`s${step}`} i={1} style={{ gap: sc(10) }}>
        {step === 1 && (
          <>
            <Card pad={4}>
              <TextInput
                value={app.name}
                onChangeText={(v) => set({ name: v })}
                placeholder={t('ob.name.ph')}
                placeholderTextColor={c.muted}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={next}
                style={{
                  color: c.fg,
                  fontFamily: app.rtl ? 'Cairo_700Bold' : 'Inter_700Bold',
                  fontSize: sc(16),
                  paddingHorizontal: sc(12),
                  paddingVertical: sc(12),
                  textAlign: d.start,
                }}
              />
            </Card>
            <Label style={{ marginTop: sc(6) }}>{t('ob.sex')}</Label>
            <Row gap={8}>
              {(['male', 'female'] as const).map((s) => (
                <Choice key={s} on={!!picked.sex && app.sex === s} onPress={() => (pick('sex'), set({ sex: s }))} title={t(s === 'male' ? 'ob.male' : 'ob.female')} />
              ))}
            </Row>
          </>
        )}

        {step === 2 &&
          (['fat', 'muscle', 'fit'] as Goal[]).map((g) => (
            <Choice
              key={g}
              on={!!picked.goal && app.goal === g}
              onPress={() => (pick('goal'), set({ goal: g }))}
              title={t(`ob.goal.${g}` as StringKey)}
              sub={t(`ob.goal.${g}.d` as StringKey)}
              check
            />
          ))}

        {step === 3 && (
          <>
            <Choice on={!!picked.how && app.coached} onPress={() => (pick('how'), set({ coached: true }))} title={t('ob.how.hima')} sub={t('ob.how.hima.d')} check />
            <Choice on={!!picked.how && !app.coached} onPress={() => (pick('how'), set({ coached: false }))} title={t('ob.how.own')} sub={t('ob.how.own.d')} check />
          </>
        )}

        {step === 4 && (
          <>
            <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
              {t('ob.day.d')}
            </Txt>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const on = !!picked.day && app.checkinDay === i;
                return (
                  <Press key={i} onPress={() => (pick('day'), set({ checkinDay: i }))}>
                    <View
                      style={{
                        paddingVertical: sc(9),
                        paddingHorizontal: sc(13),
                        borderRadius: 999,
                        backgroundColor: on ? c.lime : c.panel2,
                      }}
                    >
                      <Txt w={700} size={12} color={on ? c.onLime : c.muted}>
                        {t(`day.${i}` as StringKey)}
                      </Txt>
                    </View>
                  </Press>
                );
              })}
            </Row>
          </>
        )}

        {step === 5 && (
          <>
            <Txt size={12} muted>
              {t('ob.body.tap')}
            </Txt>
            <Stepper label={t('ob.body.weight')} unit={t('common.kg')} value={app.weight} step={0.5} min={30} max={300} onChange={(v) => (pick('weight'), set({ weight: v, ...(picked.goalW ? {} : { goalWeight: Math.round((app.goal === 'fat' ? v * 0.92 : app.goal === 'muscle' ? v + 4 : v) * 2) / 2 }) }))} />
            <Stepper label={t('ob.body.height')} unit={t('common.cm')} value={app.height} step={1} min={120} max={230} onChange={(v) => (pick('height'), set({ height: v }))} />
            <Stepper label={t('ob.body.goal')} unit={t('common.kg')} value={app.goalWeight} step={0.5} min={30} max={300} onChange={(v) => (pick('goalW'), set({ goalWeight: v }))} />
          </>
        )}
      </Rise>
    </Screen>
  );
}

function Choice({ on, onPress, title, sub, check }: { on: boolean; onPress: () => void; title: string; sub?: string; check?: boolean }) {
  const { c } = useApp();
  return (
    <Press onPress={onPress} style={{ flex: check ? undefined : 1 }}>
      <Card border={on ? c.limeText : undefined} bg={on ? (c.mode === 'dark' ? 'rgba(212,255,63,0.07)' : 'rgba(201,243,29,0.16)') : undefined}>
        <Row between>
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13} lime={on && !check}>
              {title}
            </Txt>
            {sub ? (
              <Txt size={11} muted>
                {sub}
              </Txt>
            ) : null}
          </View>
          {check && on ? (
            <View style={{ width: sc(22), height: sc(22), borderRadius: sc(11), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={sc(14)} color={c.onLime} />
            </View>
          ) : null}
        </Row>
      </Card>
    </Press>
  );
}

function Stepper({ label, unit, value, step, min, max, onChange }: { label: string; unit: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Card>
      <Row between>
        <View>
          <Label>{label}</Label>
          <Txt size={11} muted>
            {unit}
          </Txt>
        </View>
        <NumField label={label} value={value} step={step} min={min} max={max} onChange={onChange} />
      </Row>
    </Card>
  );
}
