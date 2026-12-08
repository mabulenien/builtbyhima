import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '../data/nav';
import React, { useRef, useState } from 'react';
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
    edit ? { sex: true, goal: true, how: true, day: true, weight: true, height: true, goalW: true } : ({} as Record<string, boolean>),
  );
  const pick = (k: string) => setPicked((p) => (p[k] ? p : { ...p, [k]: true }));
  // My details: the answers are a draft, and reach the app only once the save has worked
  type Draft = Pick<typeof app, 'name' | 'sex' | 'goal' | 'coached' | 'checkinDay' | 'height' | 'goalWeight' | 'weight'>;
  const [draft, setDraft] = useState<Draft>(() => ({
    name: app.name,
    sex: app.sex,
    goal: app.goal,
    coached: app.coached,
    checkinDay: app.checkinDay,
    height: app.height,
    goalWeight: app.goalWeight,
    weight: app.weight,
  }));
  const v: Draft = edit ? draft : app;
  const put = (patch: Partial<Draft>) => (edit ? setDraft((x) => ({ ...x, ...patch })) : set(patch));
  // a double tap on the last step must not open the account page twice
  const leaving = useRef(false);

  const data = useData();
  const [saving, setSaving] = useState(false);

  const next = async () => {
    if (step === 1 && !v.name.trim()) return app.showToast(t('ob.name.ph'));
    if (step === 1 && !picked.sex) return app.showToast(t('ob.pick'));
    if (step === 2 && !picked.goal) return app.showToast(t('ob.pick'));
    if (step === 3 && !picked.how) return app.showToast(t('ob.pick'));
    if (step === 4 && !picked.day) return app.showToast(t('ob.pick'));
    if (step === 5 && !(picked.weight && picked.height)) return app.showToast(t('ob.body.need'));
    if (step < TOTAL) return setStep(step + 1);
    if (edit && !data.session) {
      set(draft);
      success();
      return goBack();
    }
    if (!data.session) {
      // last step: make the account, which saves these answers
      if (leaving.current) return;
      leaving.current = true;
      setTimeout(() => (leaving.current = false), 800);
      router.push('/auth?mode=signup');
      return;
    }
    // signed in (a new account, or editing My details): save the answers now
    if (saving) return;
    setSaving(true);
    const err = await data.saveProfile({
      full_name: v.name.trim(),
      sex: v.sex,
      goal: v.goal,
      coached: v.coached,
      checkin_day: v.checkinDay,
      height_cm: v.height,
      // My details never changes the starting weight: the weight shown there is the latest check-in
      ...(edit ? {} : { start_weight_kg: v.weight }),
      goal_weight_kg: v.goalWeight,
      lang: app.lang,
      onboarded: true,
    });
    setSaving(false);
    if (err) return app.showToast(t(edit ? 'me.detailsFailed' : 'auth.err.failed'));
    success();
    if (edit) {
      // saved: now the app shows the new answers (the weight stays the latest check-in)
      const { weight: _w, ...rest } = draft;
      set(rest);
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
                value={v.name}
                onChangeText={(x) => put({ name: x })}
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
                <Choice key={s} on={!!picked.sex && v.sex === s} onPress={() => (pick('sex'), put({ sex: s }))} title={t(s === 'male' ? 'ob.male' : 'ob.female')} />
              ))}
            </Row>
          </>
        )}

        {step === 2 &&
          (['fat', 'muscle', 'fit'] as Goal[]).map((g) => (
            <Choice
              key={g}
              on={!!picked.goal && v.goal === g}
              onPress={() => (pick('goal'), put({ goal: g }))}
              title={t(`ob.goal.${g}` as StringKey)}
              sub={t(`ob.goal.${g}.d` as StringKey)}
              check
            />
          ))}

        {step === 3 && (
          <>
            <Choice on={!!picked.how && v.coached} onPress={() => (pick('how'), put({ coached: true }))} title={t('ob.how.hima')} sub={t('ob.how.hima.d')} check />
            <Choice on={!!picked.how && !v.coached} onPress={() => (pick('how'), put({ coached: false }))} title={t('ob.how.own')} sub={t('ob.how.own.d')} check />
          </>
        )}

        {step === 4 && (
          <>
            <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
              {t('ob.day.d')}
            </Txt>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const on = !!picked.day && v.checkinDay === i;
                return (
                  <Press key={i} onPress={() => (pick('day'), put({ checkinDay: i }))}>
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
            {/* My details: the weight comes from check-ins, so it is not edited here */}
            {edit ? null : (
              <Stepper label={t('ob.body.weight')} unit={t('common.kg')} value={v.weight} step={0.5} min={30} max={300} onChange={(w) => (pick('weight'), put({ weight: w, ...(picked.goalW ? {} : { goalWeight: Math.round((v.goal === 'fat' ? w * 0.92 : v.goal === 'muscle' ? w + 4 : w) * 2) / 2 }) }))} />
            )}
            <Stepper label={t('ob.body.height')} unit={t('common.cm')} value={v.height} step={1} min={120} max={230} onChange={(h) => (pick('height'), put({ height: h }))} />
            <Stepper label={t('ob.body.goal')} unit={t('common.kg')} value={v.goalWeight} step={0.5} min={30} max={300} onChange={(g) => (pick('goalW'), put({ goalWeight: g }))} />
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
