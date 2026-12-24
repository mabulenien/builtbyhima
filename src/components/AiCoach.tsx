import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useIsFocused } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAi, type AiKey } from '../i18n/ai';
import { callFunction, supabase } from '../lib/supabase';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { openPlans } from '../state/preview';
import { sc } from '../theme/scale';
import { textDir } from './Chat';
import { Icon, type IconName } from './Icon';
import { TAB_SPACE } from './Screen';
import { Txt } from './Txt';
import { Btn, Press, thud } from './ui';

// Coach yourself's AI coach (Dec 24, owner: "a smart chat that answers any gym question, built on how people
// really behave when they diet"). The answers come from the server (supabase/functions/ai-coach), which knows
// Hima's way of coaching; the phone sends the question with a small picture of the person's day so the answer
// fits their own plan. Under an answer: up to 2 buttons into the app and 2-3 follow-up questions to tap.

type Msg = {
  id: string;
  role: 'user' | 'ai';
  body: string;
  actions?: string[];
  state?: 'sending' | 'failed';
};

/** Where each button the coach can offer goes. */
const ACTION_GO: Record<string, { href: string; icon: IconName }> = {
  makeup: { href: '/makeup', icon: 'refresh' },
  quick_add: { href: '/quick-add', icon: 'plus' },
  water: { href: '/water', icon: 'drop' },
  today_workout: { href: '/(tabs)/train', icon: 'train' },
  cardio: { href: '/cardio-run', icon: 'steps' },
  build_workout: { href: '/build/workout', icon: 'train' },
  build_meals: { href: '/build/nutrition', icon: 'food' },
  swap_food: { href: '/(tabs)/food', icon: 'swap' },
  checkin: { href: '/checkin', icon: 'scale' },
  progress: { href: '/(tabs)/progress', icon: 'trend' },
  supplements: { href: '/supplements', icon: 'pill' },
  hima: { href: '/pro?tab=hima', icon: 'coach' },
};

/** The person's day, as the coach needs it: their plan and what they did today. Small and plain. */
function useToday() {
  const app = useApp();
  const data = useData();
  return useCallback(() => {
    const ar = app.lang === 'ar';
    const name = (x: { en: string; ar: string }) => (ar ? x.ar : x.en);
    const meals = data.meals.meals;
    const eaten = meals.filter((m) => app.mealsDone[m.id]);
    const w = data.todayWorkout;
    const sets = w ? [...w.exercises, ...w.abs].reduce((n, e) => n + data.todaySets(e.id).length, 0) : 0;
    const allSets = w ? [...w.exercises, ...w.abs].reduce((n, e) => n + e.sets, 0) : 0;
    const last = data.checkins[0];
    const first = data.checkins[data.checkins.length - 1];
    return {
      name: data.profile?.full_name?.split(' ')[0] || undefined,
      sex: data.profile?.sex ?? undefined,
      age: app.age || undefined,
      heightCm: app.height || undefined,
      weightKg: last?.weight_kg ?? (app.weight || undefined),
      startWeightKg: first?.weight_kg,
      goalWeightKg: app.goalWeight || undefined,
      goal: data.profile?.goal ?? undefined,
      plan: {
        kcal: data.meals.kcal,
        proteinG: data.meals.protein,
        carbsG: data.meals.carbs,
        fatG: data.meals.fat,
        waterMl: app.waterGoal,
        meals: meals.map((m) => ({ name: name(m), kcal: m.kcal, proteinG: m.protein, items: ar ? m.itemsAr : m.itemsEn, eaten: !!app.mealsDone[m.id] })),
      },
      eatenSoFar: {
        meals: `${eaten.length} of ${meals.length}`,
        kcal: eaten.reduce((s, m) => s + m.kcal, 0),
        proteinG: eaten.reduce((s, m) => s + m.protein, 0),
      },
      waterSoFarMl: app.waterMl,
      workoutToday: w
        ? w.rest
          ? { rest: true, cardio: `${w.cardio.minutes} min ${name(w.cardio)}` }
          : {
              name: name(w),
              minutes: w.minutes,
              exercises: w.exercises.map((e) => `${name(e)} ${e.sets}x${e.reps}`),
              abs: w.abs.length ? w.abs.map((e) => name(e)) : undefined,
              cardio: w.cardio.minutes ? `${w.cardio.minutes} min ${name(w.cardio)}` : undefined,
              setsDone: `${sets} of ${allSets}`,
              finished: app.workoutDone,
            }
        : undefined,
      cardioDoneToday: app.cardioDone,
      trainingDaysInARow: data.streak,
      missedDaysNow: data.missedNow ?? 0,
      daysSinceLastWorkout: data.daysAway ?? undefined,
      dayOfProgram: data.dayNumber,
      programWeek: `${data.program.week} of ${data.program.total}`,
      workoutsDone: data.workoutsDone,
      lastCheckin: last ? { date: last.checkin_date, weightKg: last.weight_kg, waistCm: last.waist_cm ?? undefined, bodyFatPct: last.body_fat_pct ?? undefined } : undefined,
      fastingMode: app.ramadan || undefined,
      makeUpPlannedToday: data.makeUp ? `${data.makeUp.pick} (after ${data.makeUp.slip})` : undefined,
      appLanguage: app.lang,
    };
  }, [app, data]);
}

/** Starter questions, picked for the time of day and what is going on (missed days, workout not done…). */
function useStarters(): { group: AiKey; qs: AiKey[] }[] {
  const { mealsDone, workoutDone } = useApp();
  const { missedNow, todayWorkout, meals } = useData();
  const h = new Date().getHours();
  const now: AiKey[] = [];
  if ((missedNow ?? 0) >= 2) now.push('q_fellOff');
  if (!todayWorkout?.rest && !workoutDone) now.push(h >= 21 ? 'q_lateWorkout' : 'q_tired');
  if (h < 11) now.push('q_morning');
  else if (h >= 14 && meals.meals.some((m) => !mealsDone[m.id])) now.push('q_missedMeal');
  if (h >= 19) now.push('q_hungryNight');
  now.push('q_short');
  return [
    { group: 'g_now', qs: [...new Set(now)].slice(0, 3) },
    { group: 'g_food', qs: (['q_left', 'q_ateMuch', 'q_eatingOut', 'q_hungryNight', 'q_missedMeal'] as AiKey[]).filter((q) => !now.includes(q)).slice(0, 3) },
    { group: 'g_train', qs: ['q_sore', 'q_swapEx', 'q_form'] },
    { group: 'g_more', qs: ['q_scale', 'q_plateau', 'q_creatine', 'q_whey'] },
  ];
}

export function AiCoach({ tabs = true }: { tabs?: boolean }) {
  const { c, rtl, lang } = useApp();
  const d = useDir();
  const a = useAi();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { session, profile, preview } = useData();
  const today = useToday();
  const starters = useStarters();
  const uid = session?.user.id ?? null;

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [suggest, setSuggest] = useState<string[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [kb, setKb] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // the person's yes to sending their question and day to the AI provider (asked once per account)
  const consentKey = `bbh:aiConsent:${uid ?? 'none'}`;
  const [consent, setConsent] = useState<boolean | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(consentKey).then(
      (v) => setConsent(v === 'yes'),
      () => setConsent(false),
    );
  }, [consentKey]);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKb(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // the conversation so far (the newest 60)
  useEffect(() => {
    if (!uid) {
      setReady(true);
      return;
    }
    let live = true;
    supabase
      .from('ai_messages')
      .select('id, role, body, actions')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(60)
      .then(
        ({ data }) => {
          if (!live) return;
          setMsgs(((data ?? []) as Msg[]).reverse());
          setReady(true);
        },
        () => live && setReady(true),
      );
    return () => {
      live = false;
    };
  }, [uid]);

  const ask = useCallback(
    async (q: string, retryId?: string) => {
      const body = q.trim();
      if (!body || busy) return;
      if (preview || !session) {
        openPlans();
        return;
      }
      if (!consent) {
        Keyboard.dismiss();
        setAsking(body);
        return;
      }
      thud();
      Keyboard.dismiss();
      setSuggest([]);
      const id = retryId ?? `local-${Date.now()}`;
      setMsgs((m) => (retryId ? m.map((x) => (x.id === id ? { ...x, state: 'sending' } : x)) : [...m, { id, role: 'user', body, state: 'sending' }]));
      setBusy(true);
      const local = new Date();
      const res = await callFunction(
        'ai-coach',
        {
          message: body,
          today: today(),
          localTime: `${local.toLocaleDateString('en-GB', { weekday: 'long' })} ${local.toTimeString().slice(0, 5)}`,
        },
        session.access_token,
      );
      setBusy(false);
      const r = res.data as { reply?: string; actions?: string[]; suggestions?: string[]; left?: number; failed?: boolean } | undefined;
      if (res.ok && r?.reply) {
        setMsgs((m) => [
          ...m.map((x) => (x.id === id ? { ...x, state: undefined } : x)),
          { id: `${id}-ai`, role: 'ai', body: r.reply!, actions: r.actions ?? [] },
        ]);
        setSuggest(r.suggestions ?? []);
        if (typeof r.left === 'number') setLeft(r.left);
        return;
      }
      const note = res.error === 'limit' ? a('limit') : res.error === 'not_ready' ? a('notReady') : res.error === 'offline' ? a('offline') : null;
      setMsgs((m) => {
        const kept = m.map((x) => (x.id === id ? { ...x, state: 'failed' as const } : x));
        return note ? [...kept, { id: `${id}-note`, role: 'ai', body: note }] : kept;
      });
      if (res.error === 'limit') setLeft(0);
    },
    [busy, preview, session, consent, today, a],
  );

  const agree = async () => {
    await AsyncStorage.setItem(consentKey, 'yes').catch(() => {});
    setConsent(true);
    const q = asking;
    setAsking(null);
    if (q) setTimeout(() => askRef.current(q), 0);
  };
  const askRef = useRef(ask);
  askRef.current = ask;

  const submit = () => {
    if (!text.trim()) return;
    const q = text;
    setText('');
    ask(q);
  };

  const clear = () =>
    Alert.alert(a('clearQ'), undefined, [
      { text: a('cancel'), style: 'cancel' },
      {
        text: a('clearYes'),
        style: 'destructive',
        onPress: async () => {
          if (!uid) return;
          await Promise.all([supabase.from('ai_messages').delete().eq('user_id', uid), supabase.from('ai_memory').delete().eq('user_id', uid)]);
          setMsgs([]);
          setSuggest([]);
        },
      },
    ]);

  const first = profile?.full_name?.split(' ')[0];
  const empty = ready && msgs.length === 0;
  const lastAi = useMemo(() => [...msgs].reverse().find((m) => m.role === 'ai')?.id, [msgs]);

  const chip = (label: string, onPress: () => void, key: string) => (
    <Press key={key} onPress={onPress} haptic={false}>
      <View
        style={{
          paddingVertical: sc(8),
          paddingHorizontal: sc(12),
          borderRadius: 999,
          backgroundColor: c.panel,
          borderWidth: 1,
          borderColor: c.cardBorder,
        }}
      >
        <Txt size={12.5} w={600}>
          {label}
        </Txt>
      </View>
    </Press>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* header: the coach, and the way to the plan builders that used to fill this tab */}
      <View style={{ paddingHorizontal: sc(16), paddingTop: sc(6), paddingBottom: sc(10), borderBottomWidth: 1, borderBottomColor: c.line }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
          <View style={{ width: sc(38), height: sc(38), borderRadius: sc(19), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="spark" size={sc(18)} color={c.onLime} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13}>
              {a('title')}
            </Txt>
            <Txt size={11} muted numberOfLines={1}>
              {a('sub')}
            </Txt>
          </View>
          {msgs.length ? (
            <Press onPress={clear} accessibilityLabel={a('clear')} hitSlop={8}>
              <View style={{ padding: sc(6) }}>
                <Icon name="trash" size={sc(16)} color={c.muted} />
              </View>
            </Press>
          ) : null}
          <Press onPress={() => router.push('/plans' as never)} accessibilityLabel={a('myPlans')}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(5), paddingVertical: sc(7), paddingHorizontal: sc(11), borderRadius: 999, backgroundColor: c.panel2 }}>
              <Icon name="chart" size={sc(13)} color={c.fg} />
              <Txt size={11.5} w={700}>
                {a('myPlans')}
              </Txt>
            </View>
          </Press>
        </View>
      </View>

      <ScrollView
        ref={scroll}
        scrollsToTop={focused}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: sc(16), paddingTop: sc(12), paddingBottom: sc(12), gap: sc(8) }}
        onContentSizeChange={() => !empty && scroll.current?.scrollToEnd({ animated: true })}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {!ready ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={c.muted} />
          </View>
        ) : empty ? (
          <View style={{ gap: sc(14), paddingTop: sc(6) }}>
            <View style={{ gap: sc(6) }}>
              <Txt v="display" size={20}>
                {first ? a('hello', { name: first }) : a('helloNoName')}
              </Txt>
              <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
                {a('helloD')}
              </Txt>
            </View>
            {starters.map((g) => (
              <View key={g.group} style={{ gap: sc(8) }}>
                <Txt size={11} w={700} muted>
                  {a(g.group)}
                </Txt>
                <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8) }}>{g.qs.map((q) => chip(a(q), () => ask(a(q)), q))}</View>
              </View>
            ))}
            {preview || !session ? (
              <Press onPress={openPlans}>
                <Txt size={12} color={c.limeText} w={700}>
                  {a('locked')} {a('lockedBtn')}
                </Txt>
              </Press>
            ) : null}
          </View>
        ) : (
          msgs.map((m) => {
            const mine = m.role === 'user';
            const dir = textDir(m.body) ?? (rtl ? 'rtl' : 'ltr');
            const r = sc(17);
            const tailLeft = mine === rtl;
            const bubble = (
              <View
                style={{
                  alignSelf: mine ? d.alignEnd : d.alignStart,
                  maxWidth: mine ? '82%' : '92%',
                  backgroundColor: mine ? c.lime : c.panel2,
                  opacity: m.state === 'sending' ? 0.6 : 1,
                  paddingVertical: sc(9),
                  paddingHorizontal: sc(12),
                  borderTopLeftRadius: r,
                  borderTopRightRadius: r,
                  borderBottomLeftRadius: tailLeft ? 5 : r,
                  borderBottomRightRadius: tailLeft ? r : 5,
                  borderWidth: m.state === 'failed' ? 1.5 : 0,
                  borderColor: c.red,
                }}
              >
                <Txt
                  size={13.5}
                  color={mine ? c.onLime : c.fg}
                  arabic={dir === 'rtl'}
                  latin={dir === 'ltr'}
                  selectable
                  style={{ lineHeight: sc(21), writingDirection: dir, textAlign: dir === 'rtl' ? 'right' : 'left' }}
                >
                  {m.body}
                </Txt>
              </View>
            );
            return (
              <View key={m.id} style={{ gap: sc(6) }}>
                {m.state === 'failed' ? (
                  <Press onPress={() => ask(m.body, m.id)} haptic={false}>
                    {bubble}
                  </Press>
                ) : (
                  bubble
                )}
                {m.state === 'failed' ? (
                  <Txt size={10.5} color={c.red} align="end">
                    {a('failed')}
                  </Txt>
                ) : null}
                {!mine && m.actions?.length ? (
                  <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8) }}>
                    {m.actions
                      .filter((x) => ACTION_GO[x])
                      .map((x) => (
                        <Press key={x} onPress={() => router.push(ACTION_GO[x].href as never)}>
                          <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), paddingVertical: sc(8), paddingHorizontal: sc(12), borderRadius: 999, backgroundColor: c.limeSoft }}>
                            <Icon name={ACTION_GO[x].icon} size={sc(14)} color={c.limeText} />
                            <Txt size={12} w={700} color={c.limeText}>
                              {a(`a_${x}` as AiKey)}
                            </Txt>
                          </View>
                        </Press>
                      ))}
                  </View>
                ) : null}
                {m.id === lastAi && !busy && suggest.length ? (
                  <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8), marginTop: sc(2) }}>{suggest.map((s, i) => chip(s, () => ask(s), `s${i}`))}</View>
                ) : null}
              </View>
            );
          })
        )}
        {busy ? (
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), alignSelf: d.alignStart, paddingVertical: sc(4) }}>
            <ActivityIndicator size="small" color={c.muted} />
            <Txt size={12} muted>
              {a('thinking')}
            </Txt>
          </View>
        ) : null}
        {!empty && ready ? (
          <Txt size={10} muted align="center" style={{ marginTop: sc(6) }}>
            {left !== null && left <= 10 ? a('left', { n: left }) + ' · ' : ''}
            {a('aiNote')}
          </Txt>
        ) : null}
      </ScrollView>

      <View
        style={{
          flexDirection: d.row,
          alignItems: 'flex-end',
          gap: sc(8),
          paddingHorizontal: sc(14),
          paddingTop: sc(6),
          paddingBottom: kb ? sc(8) : tabs ? sc(TAB_SPACE) + insets.bottom - sc(8) : insets.bottom + sc(10),
        }}
      >
        <View style={{ flex: 1, borderRadius: sc(22), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={a('typeMsg')}
            placeholderTextColor={c.muted}
            multiline
            maxLength={1000}
            accessibilityLabel={a('typeMsg')}
            style={{
              color: c.fg,
              fontFamily: rtl ? 'Cairo_400Regular' : 'Inter_400Regular',
              fontSize: sc(14),
              paddingHorizontal: sc(14),
              paddingTop: sc(10),
              paddingBottom: sc(10),
              maxHeight: sc(110),
              textAlign: d.start,
            }}
          />
        </View>
        <Press onPress={submit} haptic={false} accessibilityLabel={lang === 'ar' ? 'إرسال' : 'Send'}>
          <View
            style={{
              width: sc(42),
              height: sc(42),
              borderRadius: sc(21),
              backgroundColor: text.trim() && !busy ? c.lime : c.panel2,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="send" size={sc(18)} color={text.trim() && !busy ? c.onLime : c.muted} />
          </View>
        </Press>
      </View>

      <Modal visible={!!asking} transparent animationType="fade" onRequestClose={() => setAsking(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable onPress={() => setAsking(null)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' }} />
          <View
            style={{
              margin: sc(12),
              marginBottom: insets.bottom + sc(12),
              borderRadius: sc(24),
              backgroundColor: c.panel,
              borderWidth: 1,
              borderColor: c.cardBorder,
              padding: sc(18),
              gap: sc(10),
            }}
          >
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
              <View style={{ width: sc(34), height: sc(34), borderRadius: sc(17), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="lock" size={sc(16)} color={c.onLime} />
              </View>
              <Txt w={800} size={16}>
                {a('consentT')}
              </Txt>
            </View>
            <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
              {a('consentD')}
            </Txt>
            <Btn title={a('consentYes')} onPress={agree} />
            <Press onPress={() => setAsking(null)} haptic={false}>
              <Txt size={13} w={700} muted align="center" style={{ paddingVertical: sc(8) }}>
                {a('consentNo')}
              </Txt>
            </Press>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

