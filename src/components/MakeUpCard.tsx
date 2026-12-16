import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useActivity } from './Activity';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Bar, Btn, Card, Press, Row, success } from './ui';
import { PICKS, stepsTarget, validMakeUps, ymdOf } from '../data/makeup';
import { supabase } from '../lib/supabase';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

const T = {
  label: { en: 'Make it up', ar: 'رجّعها' },
  done: { en: 'I did it', ar: 'أنجزته' },
  made: { en: 'Made it up', ar: 'رجّعتها' },
  madeD: { en: 'Yesterday is fixed. Back to the normal plan.', ar: 'أمس انتهى. عودة إلى الخطة المعتادة.' },
  start: { en: 'Start it', ar: 'ابدأه' },
  steps: { en: 'steps', ar: 'خطوة' },
  entry: { en: 'Slipped today? Make it up', ar: 'قصّرت اليوم؟ رجّعها' },
  chip: { en: 'Make it up', ar: 'رجّعها' },
};

/** Today's make-up from yesterday's slip, on Home: what to do, and "I did it". */
export function MakeUpToday() {
  const { c, n, lang, set, makeups } = useApp();
  const { makeUp, week, session, access } = useData();
  const { real, days } = useActivity();
  if (!makeUp) return null;
  const L = (k: keyof typeof T) => T[k][lang];
  const p = PICKS[makeUp.pick];

  const markDone = () => {
    set({ makeups: (makeups ?? []).map((m) => (m.id === makeUp.id ? { ...m, done: true } : m)) });
    success();
    const uid = session?.user.id;
    if (uid && access === 'hima')
      supabase
        .from('messages')
        .insert({ client_id: uid, body: lang === 'ar' ? `رجّعتها: ${p.title.ar}، تم.` : `Made it up: ${p.title.en}, done.` })
        .then(() => {});
    if (uid && access === 'hima')
      supabase
        .from('makeups')
        .update({ done: true })
        .eq('client_id', uid)
        .eq('made', makeUp.made)
        .then(
          () => {},
          () => {},
        );
  };

  if (makeUp.done)
    return (
      <Card pad={12}>
        <Row gap={10}>
          <View style={{ width: sc(30), height: sc(30), borderRadius: sc(15), backgroundColor: c.limeSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={sc(14)} color={c.limeText} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt w={800} size={13} lime>
              {L('made')}
            </Txt>
            <Txt size={11} muted>
              {L('madeD')}
            </Txt>
          </View>
        </Row>
      </Card>
    );

  // steps: today's count against the target, ticked by itself when reached
  const today = real ? days[days.length - 1] : null;
  const before = real ? days.slice(0, -1) : [];
  const avg = before.length ? before.reduce((s, x) => s + x.steps, 0) / before.length : 0;
  const goal = stepsTarget(avg);
  const stepsPct = today ? Math.min(1, today.steps / goal) : 0;
  // the missed workout (short): it is still in the plan, so open its first exercise
  const redoDay = makeUp.pick === 'redo' && makeUp.redo ? week.find((d) => d.id === makeUp.redo!.id) : null;

  return (
    <Card highlight>
      <Row gap={10}>
        <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={p.icon} size={sc(19)} color={c.onLime} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={11} w={800} lime>
            {L('label')}
          </Txt>
          <Txt w={800} size={15}>
            {p.today[lang]}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(2), lineHeight: sc(16) }}>
            {makeUp.pick === 'redo' && makeUp.redo ? `${makeUp.redo[lang]} · ${p.todayD[lang]}` : p.todayD[lang]}
          </Txt>
        </View>
      </Row>
      {makeUp.pick === 'steps' && today ? (
        <View style={{ marginTop: sc(10), gap: sc(5) }}>
          <Row between>
            <Txt size={11} muted>
              {`⁦${n(today.steps.toLocaleString('en-US'))} / ${n(goal.toLocaleString('en-US'))}⁩ ${L('steps')}`}
            </Txt>
          </Row>
          <Bar value={stepsPct} color={c.orange} />
        </View>
      ) : null}
      <Row gap={8} style={{ marginTop: sc(10) }}>
        {redoDay && redoDay.exercises[0] ? (
          <Btn small glow title={L('start')} onPress={() => router.push(`/exercise/${redoDay.exercises[0].id}?day=${redoDay.id}` as never)} />
        ) : null}
        <Btn small icon="check" ghost={!!redoDay} glow={!redoDay} title={L('done')} onPress={markDone} />
      </Row>
    </Card>
  );
}

/** The small "Make it up" button in the Home header; a lime dot when tomorrow's make-up is set. */
export function MakeUpButton() {
  const { c, lang, makeups } = useApp();
  const isSet = validMakeUps(makeups).some((m) => m.made === ymdOf(new Date()));
  // owner (Dec 14): the bare arrows icon was not clear; a small dial icon with its name says what it is
  return (
    <Press onPress={() => router.push('/makeup' as never)} accessibilityLabel={T.entry[lang]} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(5), height: sc(34), paddingHorizontal: sc(10), borderRadius: sc(17), borderWidth: 1, borderColor: isSet ? c.lime : c.line, backgroundColor: c.panel }}>
        <Icon name="dial" size={sc(16)} color={c.limeText} />
        <Txt w={800} size={11.5}>
          {T.chip[lang]}
        </Txt>
        {isSet ? <View style={{ width: sc(7), height: sc(7), borderRadius: sc(4), backgroundColor: c.lime }} /> : null}
      </View>
    </Press>
  );
}
