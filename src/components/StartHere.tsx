// "Start here" (owner, Dec 15): the three first steps from the tour, on Home, for Coach yourself until
// they are all done: build the workout, build the meals, first check-in (the "Before"). The next step to do
// has its button; done steps are ticked. While looking around before paying it shows too (nothing ticked),
// and its buttons open the plans page, like every other feature.
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';

import { supabase } from '../lib/supabase';
import { useApp, useDir, useUI } from '../state/app';
import { useData } from '../state/data';
import { previewBlocked } from '../state/preview';
import { startTour } from '../state/tour';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Card, Pill } from './ui';

const T = {
  title: ['Start here', 'ابدأ من هنا'],
  sub: ['{n} of 3 done. About 8 minutes in all.', 'أنجزت {n} من 3. تستغرق كلها نحو 8 دقائق.'],
  w: ['Build your workout', 'ابنِ تمرينك'],
  m: ['Build your meals', 'ابنِ وجباتك'],
  c: ['First check-in: your “Before”', 'المتابعة الأولى: نقطة «قبل»'],
  go: ['Start', 'ابدأ'],
  // Coach with Hima (owner, Dec 16): what Hima's welcome asks for, then the plan
  hSub: ['{n} of 3 done. Hima starts as soon as he has your answers.', 'أنجزت {n} من 3. يبدأ هيما فور وصول إجاباتك.'],
  ha: ['Answer Hima’s questions', 'أجب عن أسئلة هيما'],
  hp: ['Send your photos', 'أرسل صورك'],
  hw: ['Hima builds your plan', 'هيما يبني خطتك'],
  open: ['Open chat', 'افتح المحادثة'],
  wait: ['On it', 'جارٍ'],
  tour: ['Show me how', 'أرني كيف'],
} as const;

/** Coach with Hima: has the client answered (any message of their own) and sent a photo yet? */
function useMyChat(on: boolean, me?: string) {
  const [st, setSt] = useState({ answered: false, photo: false });
  const doneRef = useRef(false);
  doneRef.current = st.answered && st.photo;
  useEffect(() => {
    if (!on || !me) return;
    let live = true;
    const look = () =>
      supabase
        .from('messages')
        .select('kind')
        .eq('client_id', me)
        .eq('sender_id', me)
        .limit(200)
        .then(({ data }) => {
          if (!live || !data) return;
          setSt({ answered: data.some((m: { kind?: string }) => m.kind !== 'photo'), photo: data.some((m: { kind?: string }) => m.kind === 'photo') });
        });
    look();
    // only while the app is on screen, and no more once both steps are done (Dec 22 smoothness)
    const id = setInterval(() => {
      if (AppState.currentState === 'active' && !doneRef.current) look();
    }, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [on, me]);
  return st;
}

export function StartHere() {
  const { c, lang, n, coached, isCoach } = useApp();
  const d = useDir();
  const { workoutWaiting, mealsWaiting, checkins, preview, profile, access, session } = useData();
  const L = (k: keyof typeof T) => T[k][lang === 'ar' ? 1 : 0];
  const hima = !isCoach && profile?.role !== 'coach' && !!profile?.coached && access === 'hima';
  const chat = useMyChat(hima, session?.user.id);
  if (hima) return <HimaStart d={d} L={L} n={n} answered={chat.answered} photo={chat.photo} planIn={!workoutWaiting && !mealsWaiting} />;
  // Coach yourself only (Hima builds a coached client's plan)
  if (isCoach || profile?.role === 'coach' || (profile ? profile.coached : !preview && coached)) return null;
  const steps = [
    { k: 'w' as const, done: !preview && !workoutWaiting, to: '/build/workout' },
    { k: 'm' as const, done: !preview && !mealsWaiting, to: '/build/nutrition' },
    { k: 'c' as const, done: !preview && checkins.length > 0, to: '/checkin' },
  ];
  const doneN = steps.filter((s) => s.done).length;
  if (doneN === 3) return null;
  const next = steps.findIndex((s) => !s.done);
  const open = (to: string) => {
    if (previewBlocked()) return;
    router.push(to as never);
  };
  return (
    <Card highlight>
      <Txt w={800} size={15}>
        {L('title')}
      </Txt>
      <Txt size={11.5} muted style={{ marginTop: sc(2) }}>
        {L('sub').replace('{n}', n(doneN))}
      </Txt>
      <View style={{ marginTop: sc(10), gap: sc(8) }}>
        {steps.map((s, i) => (
          <View key={s.k} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), minHeight: 40 }}>
              <View
                style={{
                  width: sc(26),
                  height: sc(26),
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: s.done ? c.lime : i === next ? c.limeSoft : c.panel2,
                }}
              >
                {s.done ? (
                  <Icon name="check" size={sc(14)} color={c.onLime} strokeWidth={2.6} />
                ) : (
                  <Txt size={12} w={800} color={i === next ? c.limeText : c.muted}>
                    {n(i + 1)}
                  </Txt>
                )}
              </View>
              <Txt
                size={13.5}
                w={i === next ? 800 : 600}
                muted={s.done || i !== next}
                style={{ flex: 1, textDecorationLine: s.done ? 'line-through' : 'none' }}
              >
                {L(s.k)}
              </Txt>
              {i === next ? (
                <Pill solid onPress={() => open(s.to)}>
                  {L('go')}
                </Pill>
              ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

function HimaStart({ d, L, n, answered, photo, planIn }: { d: ReturnType<typeof useDir>; L: (k: keyof typeof T) => string; n: (v: number) => string; answered: boolean; photo: boolean; planIn: boolean }) {
  const { c } = useUI();
  const steps = [
    { k: 'ha' as const, done: answered || planIn },
    { k: 'hp' as const, done: photo || planIn },
    { k: 'hw' as const, done: planIn },
  ];
  const doneN = steps.filter((s) => s.done).length;
  if (doneN === 3) return null;
  const next = steps.findIndex((s) => !s.done);
  return (
    <Card highlight>
      <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', gap: sc(8) }}>
        <Txt w={800} size={15}>
          {L('title')}
        </Txt>
        <Pill onPress={() => startTour('hima')}>{L('tour')}</Pill>
      </View>
      <Txt size={11.5} muted style={{ marginTop: sc(2) }}>
        {L('hSub').replace('{n}', n(doneN))}
      </Txt>
      <View style={{ marginTop: sc(10), gap: sc(8) }}>
        {steps.map((s, i) => (
          <View key={s.k} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), minHeight: 40 }}>
            <View
              style={{
                width: sc(26),
                height: sc(26),
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: s.done ? c.lime : i === next ? c.limeSoft : c.panel2,
              }}
            >
              {s.done ? (
                <Icon name="check" size={sc(14)} color={c.onLime} strokeWidth={2.6} />
              ) : (
                <Txt size={12} w={800} color={i === next ? c.limeText : c.muted}>
                  {n(i + 1)}
                </Txt>
              )}
            </View>
            <Txt size={13.5} w={i === next ? 800 : 600} muted={s.done || i !== next} style={{ flex: 1, textDecorationLine: s.done ? 'line-through' : 'none' }}>
              {L(s.k)}
            </Txt>
            {i === next ? (
              s.k === 'hw' ? (
                <Txt size={11.5} w={700} color={c.limeText}>
                  {L('wait')}
                </Txt>
              ) : (
                <Pill solid onPress={() => router.navigate('/(tabs)/coach' as never)}>
                  {L('open')}
                </Pill>
              )
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}
