import { router } from 'expo-router';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Bar, Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { StringKey } from '../i18n/strings';
import { Goal, useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

const TOTAL = 5;

// 02 · Onboarding: name, goal, coaching type, check-in day, body numbers
export default function Onboarding() {
  const app = useApp();
  const { c, t, n, set } = app;
  const d = useDir();
  const [step, setStep] = useState(1);

  const next = () => {
    if (step < TOTAL) return setStep(step + 1);
    success();
    set({ onboarded: true });
    router.replace('/(tabs)');
  };
  const back = () => (step > 1 ? setStep(step - 1) : router.back());

  const titles: Record<number, StringKey> = {
    1: 'ob.name.title',
    2: 'ob.goal.title',
    3: 'ob.how.title',
    4: 'ob.day.title',
    5: 'ob.body.title',
  };

  return (
    <Screen gap={14} footer={<Btn title={step === TOTAL ? t('ob.finish') : t('common.continue')} onPress={next} />}>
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
                <Choice key={s} on={app.sex === s} onPress={() => set({ sex: s })} title={t(s === 'male' ? 'ob.male' : 'ob.female')} />
              ))}
            </Row>
          </>
        )}

        {step === 2 &&
          (['fat', 'muscle', 'fit'] as Goal[]).map((g) => (
            <Choice
              key={g}
              on={app.goal === g}
              onPress={() => set({ goal: g })}
              title={t(`ob.goal.${g}` as StringKey)}
              sub={t(`ob.goal.${g}.d` as StringKey)}
              check
            />
          ))}

        {step === 3 && (
          <>
            <Choice on={app.coached} onPress={() => set({ coached: true })} title={t('ob.how.hima')} sub={t('ob.how.hima.d')} check />
            <Choice on={!app.coached} onPress={() => set({ coached: false })} title={t('ob.how.own')} sub={t('ob.how.own.d')} check />
          </>
        )}

        {step === 4 && (
          <>
            <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
              {t('ob.day.d')}
            </Txt>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const on = app.checkinDay === i;
                return (
                  <Press key={i} onPress={() => set({ checkinDay: i })}>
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
            <Stepper label={t('ob.body.weight')} unit={t('common.kg')} value={app.weight} step={0.5} onChange={(v) => set({ weight: v })} n={n} />
            <Stepper label={t('ob.body.height')} unit={t('common.cm')} value={app.height} step={1} onChange={(v) => set({ height: v })} n={n} />
            <Stepper label={t('ob.body.goal')} unit={t('common.kg')} value={app.goalWeight} step={0.5} onChange={(v) => set({ goalWeight: v })} n={n} />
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

function Stepper({
  label,
  unit,
  value,
  step,
  onChange,
  n,
}: {
  label: string;
  unit: string;
  value: number;
  step: number;
  onChange: (v: number) => void;
  n: (v: string | number) => string;
}) {
  const { c } = useApp();
  const btn = (delta: number, sign: string) => (
    <Press onPress={() => onChange(Math.round((value + delta) * 10) / 10)} accessibilityLabel={sign}>
      <View style={{ width: sc(38), height: sc(38), borderRadius: sc(19), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" size={18} align="center">
          {sign}
        </Txt>
      </View>
    </Press>
  );
  return (
    <Card>
      <Row between>
        <View>
          <Label>{label}</Label>
          <Txt v="num" size={24}>
            {n(value.toFixed(step < 1 ? 1 : 0))}{' '}
            <Txt size={11} muted>
              {unit}
            </Txt>
          </Txt>
        </View>
        <Row gap={8}>
          {btn(-step, '−')}
          {btn(step, '+')}
        </Row>
      </Row>
    </Card>
  );
}
