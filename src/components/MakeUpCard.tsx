import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useActivity } from './Activity';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Bar, Btn, Card, Press, Row, success } from './ui';
import { PICKS, stepsTarget, ymdOf } from '../data/makeup';
import { supabase } from '../lib/supabase';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

const T = {
  label: { en: 'Make it up', ar: 'رجّعها' },
  done: { en: 'I did it ✓', ar: 'أنجزته ✓' },
  made: { en: 'Made it up ✓', ar: 'رجّعتها ✓' },
  madeD: { en: 'Yesterday is fixed. Back to the normal plan.', ar: 'أمس انتهى. عودة إلى الخطة المعتادة.' },
  start: { en: 'Start it', ar: 'ابدأه' },
  steps: { en: 'steps', ar: 'خطوة' },
  entry: { en: 'Slipped today? Make it up', ar: 'قصّرت اليوم؟ رجّعها' },
  entryD: { en: 'Pick a make-up for tomorrow', ar: 'اختر تعويضًا للغد' },
  tomorrow: { en: 'Tomorrow', ar: 'غدًا' },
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
        .insert({ client_id: uid, body: lang === 'ar' ? `✓ رجّعتها: ${p.title.ar}` : `✓ Made it up: ${p.title.en}` })
        .then(() => {});
  };

  if (makeUp.done)
    return (
      <Card pad={12}>
        <Row gap={10}>
          <Txt size={22}>{p.emoji}</Txt>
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
        <Txt size={30}>{p.emoji}</Txt>
        <View style={{ flex: 1 }}>
          <Txt size={11} w={800} lime>
            {L('label')}
            {makeUp.spun ? ' 🎲' : ''}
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
        <Btn small ghost={!!redoDay} glow={!redoDay} title={L('done')} onPress={markDone} />
      </Row>
    </Card>
  );
}

/** The slim "Slipped today?" row on Home (or what is already set for tomorrow). */
export function MakeUpEntry() {
  const { c, lang, makeups } = useApp();
  const d = useDir();
  const L = (k: keyof typeof T) => T[k][lang];
  const set = (makeups ?? []).find((m) => m.made === ymdOf(new Date()));
  return (
    <Press onPress={() => router.push('/makeup' as never)} accessibilityLabel={L('entry')}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), borderRadius: sc(16), borderWidth: 1, borderColor: c.cardBorder, backgroundColor: c.panel, paddingVertical: sc(10), paddingHorizontal: sc(12) }}>
        <Txt size={18}>{set ? PICKS[set.pick].emoji : '😅'}</Txt>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={13}>
            {set ? `${L('tomorrow')}: ${PICKS[set.pick].title[lang]}` : L('entry')}
          </Txt>
          {set ? null : (
            <Txt size={11} muted>
              {L('entryD')}
            </Txt>
          )}
        </View>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(14)} color={c.muted} />
        </View>
      </View>
    </Press>
  );
}
