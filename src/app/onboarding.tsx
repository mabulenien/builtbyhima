import { router, useLocalSearchParams } from 'expo-router';
import { Visual } from '../components/Visual';
import type { VisualName } from '../data/visuals';
import { goBack } from '../data/nav';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Bar, Btn, Card, IconBtn, Press, Rise, Row, success } from '../components/ui';
import { StringKey } from '../i18n/strings';
import { Goal, useApp, useDir, useUI } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { latinDigits } from '../lib/digits';

const TOTAL = 5;

// 02 · Onboarding: name, goal, coaching type, check-in day, body numbers
export default function Onboarding() {
  const app = useApp();
  const { c, t, n, set } = app;
  const d = useDir();
  const [step, setStep] = useState(1);
  // opened from Profile > My details: everything is already answered, and Finish saves and goes back
  const params = useLocalSearchParams<{ edit?: string; invited?: string }>();
  const edit = params.edit === '1';
  // Hima activated this person's email (owner, Dec 15): what they get was picked by Hima, so the
  // "With Hima / On my own" question is skipped (the server applies the activation at sign-up)
  const invited = !edit && params.invited === '1';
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
  const ar = app.lang === 'ar';
  // My details of a Hima client (a package bought or set by the coach): the coaching type is not theirs to
  // switch off here - "On my own" would drop them out of their package onto the paywall
  const prof = data.profile;
  // signed in before finishing (a new account): the account already says how they are coached
  const skipHow = invited || (!edit && !!data.session && !!prof && prof.role !== 'coach');
  const himaLocked = edit && !!prof && prof.role !== 'coach' && (data.access === 'hima' || (prof.coached && !!prof.package_start));
  const lockedMsg = () =>
    app.showToast(ar ? 'أنت مشترك في باقة التدريب مع هيما. لتغيير نوع التدريب، تواصل مع مدربك.' : "You're on a coaching package with Hima. To change how you're coached, message your coach.");
  // a typed number outside the allowed range is pulled back in: say so, never change it silently
  const clamped = (label: string, v: number, min: number, max: number) =>
    app.showToast(ar ? `${label}: يُقبل من ${min} إلى ${max}، فضُبط على ${v}.` : `${label} must be ${min}–${max}, so it was set to ${v}.`);

  // the name is known already (Sign in with Apple shared it, or the profile has one): never asked again
  const knownName = !edit && !!data.session ? (prof?.full_name?.trim() ?? '') : '';
  const next = async () => {
    // the name is optional (Apple: never require it; Hima can ask in the chat)
    if (step === 1 && !picked.sex) return app.showToast(t('ob.pick'));
    if (step === 2 && !picked.goal) return app.showToast(t('ob.pick'));
    if (step === 3 && !picked.how && !skipHow) return app.showToast(t('ob.pick'));
    if (step === 4 && !picked.day) return app.showToast(t('ob.pick'));
    if (step === 5 && !(picked.weight && picked.height)) return app.showToast(t('ob.body.need'));
    // the goal weight must go the way the goal does
    if (step === 5 && v.goal === 'fat' && !(v.goalWeight < v.weight))
      return app.showToast(ar ? 'لخسارة الدهون، اجعل الوزن المستهدف أقل من وزنك الحالي.' : 'To lose fat, set a goal weight below your current weight.');
    if (step === 5 && v.goal === 'muscle' && v.goalWeight < v.weight)
      return app.showToast(ar ? 'لبناء العضل، اجعل الوزن المستهدف مساويًا لوزنك الحالي أو أعلى منه.' : 'To build muscle, set a goal weight at or above your current weight.');
    if (step < TOTAL) return setStep(step + 1 === 3 && skipHow ? 4 : step + 1);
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
      router.push((invited ? '/auth?mode=signup&invited=1' : '/auth?mode=signup') as never);
      return;
    }
    // signed in (a new account, or editing My details): save the answers now
    if (saving) return;
    setSaving(true);
    const err = await data.saveProfile({
      full_name: knownName || v.name.trim(),
      sex: v.sex,
      goal: v.goal,
      // only sent when it really changes (never switched off for a Hima client)
      ...((edit && (himaLocked || v.coached === prof?.coached)) || skipHow ? {} : { coached: v.coached }),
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
      set(himaLocked ? { ...rest, coached: true } : rest);
      app.showToast(t('me.detailsSaved'));
      return goBack();
    }
    set({ onboarded: true });
    router.replace('/(tabs)');
  };
  const back = () => (step > 1 ? setStep(step - 1 === 3 && skipHow ? 2 : step - 1) : goBack());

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
          {step === 1 && knownName ? t('ob.about.title') : t(titles[step])}
        </Txt>
      </Rise>

      <Rise key={`s${step}`} i={1} style={{ gap: sc(10) }}>
        {step === 1 && (
          <>
            {knownName ? null : (
            <Card pad={4}>
              <TextInput
                value={v.name}
                onChangeText={(x) => put({ name: x })}
                maxLength={40}
                placeholder={t('ob.name.ph')}
                placeholderTextColor={c.muted}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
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
            )}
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
              img={`goal-${g}` as VisualName}
              sex={v.sex}
            />
          ))}

        {step === 3 && (
          <>
            <Choice on={!!picked.how && v.coached} onPress={() => (pick('how'), put({ coached: true }))} title={t('ob.how.hima')} sub={t('ob.how.hima.d')} check img="how-hima" sex={v.sex} imgW={120} />
            <Choice
              on={!!picked.how && !v.coached}
              onPress={() => (himaLocked ? lockedMsg() : (pick('how'), put({ coached: false })))}
              title={t('ob.how.own')}
              sub={t('ob.how.own.d')}
              check
              dim={himaLocked}
              img="how-own"
              sex={v.sex}
              imgW={120}
            />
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
              <Stepper label={t('ob.body.weight')} unit={t('common.kg')} value={v.weight} set={!!picked.weight} ph={v.sex === 'female' ? 65 : 80} onClamp={clamped} step={0.5} min={30} max={300} onChange={(w) => (pick('weight'), put({ weight: w, ...(picked.goalW ? {} : { goalWeight: Math.round((v.goal === 'fat' ? w * 0.92 : v.goal === 'muscle' ? w + 4 : w) * 2) / 2 }) }))} />
            )}
            <Stepper label={t('ob.body.height')} unit={t('common.cm')} value={v.height} set={!!picked.height} ph={v.sex === 'female' ? 163 : 175} onClamp={clamped} step={1} min={120} max={230} onChange={(h) => (pick('height'), put({ height: h }))} />
            <Stepper label={t('ob.body.goal')} unit={t('common.kg')} value={v.goalWeight} set={!!(picked.goalW || picked.weight)} ph={v.sex === 'female' ? 60 : 75} onClamp={clamped} step={0.5} min={30} max={300} onChange={(g) => (pick('goalW'), put({ goalWeight: g }))} />
          </>
        )}
      </Rise>
    </Screen>
  );
}

function Choice({ on, onPress, title, sub, check, dim, img, sex, imgW }: { on: boolean; onPress: () => void; title: string; sub?: string; check?: boolean; dim?: boolean; img?: VisualName; sex?: 'male' | 'female'; imgW?: number }) {
  const { c } = useUI();
  return (
    <Press onPress={onPress} style={{ flex: check ? undefined : 1, opacity: dim ? 0.45 : 1 }}>
      <Card border={on ? c.limeText : undefined} bg={on ? (c.mode === 'dark' ? 'rgba(212,255,63,0.07)' : 'rgba(201,243,29,0.16)') : undefined}>
        <Row between gap={12}>
          {img ? <Visual name={img} sex={sex} ratio={1} radius={14} style={{ width: sc(imgW ?? 72) }} /> : null}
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

/** A body number that starts EMPTY (a grey example in it) until the person types or taps it:
 * a filled-in sample value that is then refused is confusing. Out-of-range numbers are pulled in with a message. */
function Stepper(p: { label: string; unit: string; value: number; set: boolean; ph: number; step: number; min: number; max: number; onChange: (v: number) => void; onClamp: (label: string, v: number, min: number, max: number) => void }) {
  const { label, unit, value, set, ph, step, min, max, onChange, onClamp } = p;
  const { c } = useUI();
  const show = (v: number) => String(Math.round(v * 10) / 10);
  const [text, setText] = useState(set ? show(value) : '');
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(set ? show(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, set, focused]);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
  const commit = () => {
    setFocused(false);
    if (!text) return;
    const parsed = parseFloat(text);
    if (!Number.isFinite(parsed)) return setText(set ? show(value) : '');
    const v = clamp(parsed);
    if (parsed < min || parsed > max) onClamp(label, v, min, max);
    onChange(v);
    setText(show(v));
  };
  const nudge = (delta: number) => {
    const v = clamp((set ? value : ph) + (set ? delta : 0));
    onChange(v);
    setText(show(v));
  };
  const btn = (delta: number, sign: string) => (
    <Press onPress={() => nudge(delta)} accessibilityLabel={`${label} ${sign}`}>
      <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" latin size={15} align="center">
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
          <Txt size={11} muted>
            {unit}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(8) }}>
          {btn(-step, '−')}
          <TextInput
            value={text}
            placeholder={show(ph)}
            placeholderTextColor={c.muted}
            onChangeText={(x) => {
              // digits and (for weights) one decimal place only
              let cleaned = latinDigits(x).replace(/[,٫]/g, '.').replace(/[^0-9.]/g, '');
              const dot = cleaned.indexOf('.');
              if (dot >= 0) cleaned = step < 1 ? cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 1) : cleaned.slice(0, dot);
              setText(cleaned);
              const parsed = parseFloat(cleaned);
              if (Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(Math.round(parsed * 10) / 10);
            }}
            onFocus={() => setFocused(true)}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType={step < 1 ? 'decimal-pad' : 'number-pad'}
            returnKeyType="done"
            selectTextOnFocus
            maxLength={5}
            accessibilityLabel={label}
            style={{
              fontFamily: 'Oswald_600SemiBold',
              fontSize: sc(24),
              color: c.fg,
              width: sc(74),
              textAlign: 'center',
              paddingVertical: sc(4),
              paddingHorizontal: sc(6),
              borderRadius: sc(10),
              borderWidth: 1,
              borderColor: focused ? c.limeText : c.line,
              backgroundColor: c.panel2,
            }}
          />
          {btn(step, '+')}
        </View>
      </Row>
    </Card>
  );
}
