import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row, success, tap } from '../components/ui';
import { addDays, allowedPicks, MakeUp, MakeUpPick, PICKS, SlipKind, SLIPS, ymdOf } from '../data/makeup';
import { goBack } from '../data/nav';
import { supabase } from '../lib/supabase';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

const T = {
  title: { en: 'Make it up', ar: 'رجّعها' },
  q: { en: 'Slipped today?', ar: 'قصّرت اليوم؟' },
  qD: { en: 'No guilt. Pick what happened and win it back tomorrow.', ar: 'بلا لوم. اختر ما حدث، واسترجعه غدًا.' },
  pickQ: { en: 'Pick your make-up', ar: 'اختر تعويضك' },
  pickD: { en: 'It is added to tomorrow’s plan by itself.', ar: 'يُضاف إلى خطة الغد تلقائيًا.' },
  spin: { en: 'Hima’s choice', ar: 'اختيار هيما' },
  spinD: { en: 'Spin the wheel and take what it gives you.', ar: 'أدِر العجلة وخذ ما تختاره لك.' },
  spinGo: { en: 'Spin', ar: 'أدِر' },
  set: { en: 'Set for tomorrow', ar: 'جاهز للغد' },
  setD: { en: 'It shows on Home tomorrow morning. One slip is not a pattern.', ar: 'يظهر في الرئيسية صباح الغد. غلطة واحدة ليست عادة.' },
  himaSees: { en: 'Hima can see it in your chat.', ar: 'سيراه هيما في محادثتك.' },
  home: { en: 'Back to Home', ar: 'العودة إلى الرئيسية' },
  change: { en: 'Change my pick', ar: 'غيّر اختياري' },
  wheelGave: { en: 'The wheel picked', ar: 'العجلة اختارت' },
};

export default function MakeItUp() {
  const { lang, set, makeups, goal, ramadan, workoutFinished } = useApp();
  const { todayWorkout, makeUp: todayMakeUp, session, access } = useData();
  const L = (k: keyof typeof T) => T[k][lang];
  const today = ymdOf(new Date());
  const existing = (makeups ?? []).find((m) => m.made === today) ?? null;
  const [slip, setSlip] = useState<SlipKind | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState<MakeUpPick | null>(null);

  const canRedo = !todayWorkout.rest && todayWorkout.exercises.length > 0 && workoutFinished !== today;
  const picks = useMemo(
    () => (slip ? allowedPicks(slip, { fasting: !!ramadan, goal, carbsToday: todayMakeUp?.pick === 'carbs', canRedo }) : []),
    [slip, ramadan, goal, todayMakeUp, canRedo],
  );

  const save = (pick: MakeUpPick, spun: boolean) => {
    if (!slip) return;
    const m: MakeUp = {
      id: `mu${Date.now()}`,
      made: today,
      day: addDays(today, 1),
      slip,
      pick,
      spun,
      ...(pick === 'redo' ? { redo: { id: todayWorkout.id, en: todayWorkout.en, ar: todayWorkout.ar } } : {}),
    };
    set({ makeups: [...(makeups ?? []).filter((x) => x.made !== today), m].slice(-30) });
    success();
    setSlip(null);
    setLanded(null);
    // a Hima client: Hima sees it in the chat (and in the daily client report)
    const uid = session?.user.id;
    if (uid && access === 'hima') {
      const body =
        lang === 'ar'
          ? `رجّعها 💪 قصّرت اليوم (${SLIPS[slip].title.ar}). تعويضي غدًا: ${PICKS[pick].title.ar}${spun ? ' 🎲' : ''}`
          : `Make it up 💪 I slipped today (${SLIPS[slip].title.en.toLowerCase()}). Tomorrow's make-up: ${PICKS[pick].title.en}${spun ? ' 🎲' : ''}`;
      supabase.from('messages').insert({ client_id: uid, body }).then(() => {});
    }
  };

  // ---- already set today: show it ----
  if (existing && !slip) {
    const p = PICKS[existing.pick];
    return (
      <Shell title={L('title')}>
        <Rise i={0}>
          <Card highlight>
            <View style={{ alignItems: 'center', gap: sc(6), paddingVertical: sc(10) }}>
              <Txt size={44}>{p.emoji}</Txt>
              <Txt w={800} size={13} muted>
                {L('set')} ✓
              </Txt>
              <Txt v="display" size={22} align="center">
                {p.title[lang]}
              </Txt>
              <Txt size={12} muted align="center" style={{ lineHeight: sc(18) }}>
                {p.desc[lang]}
              </Txt>
              <Txt size={12} muted align="center" style={{ marginTop: sc(6), lineHeight: sc(18) }}>
                {L('setD')}
                {access === 'hima' ? `\n${L('himaSees')}` : ''}
              </Txt>
            </View>
          </Card>
        </Rise>
        <Btn glow title={L('home')} onPress={goBack} />
        <Btn ghost title={L('change')} onPress={() => set({ makeups: (makeups ?? []).filter((x) => x.made !== today) })} />
      </Shell>
    );
  }

  // ---- step 1: what happened ----
  if (!slip) {
    return (
      <Shell title={L('title')}>
        <Rise i={0}>
          <Txt v="display" size={24}>
            {L('q')}
          </Txt>
          <Txt size={13} muted style={{ marginTop: sc(4), lineHeight: sc(19) }}>
            {L('qD')}
          </Txt>
        </Rise>
        {(Object.keys(SLIPS) as SlipKind[]).map((k, i) => (
          <Rise i={i + 1} key={k}>
            <Choice
              emoji={SLIPS[k].emoji}
              title={SLIPS[k].title[lang]}
              onPress={() => {
                tap();
                setSlip(k);
              }}
            />
          </Rise>
        ))}
      </Shell>
    );
  }

  // ---- step 2: pick a make-up, or let the wheel pick ----
  return (
    <Shell title={L('title')} onBack={() => (spinning ? null : setSlip(null))}>
      <Rise i={0}>
        <Txt v="display" size={22}>
          {L('pickQ')}
        </Txt>
        <Txt size={12.5} muted style={{ marginTop: sc(3) }}>
          {L('pickD')}
        </Txt>
      </Rise>

      <Rise i={1}>
        <Card highlight>
          <Txt w={800} size={15}>
            🎲 {L('spin')}
          </Txt>
          <Txt size={12} muted style={{ marginTop: sc(2) }}>
            {landed ? `${L('wheelGave')}: ${PICKS[landed].title[lang]}` : L('spinD')}
          </Txt>
          <SpinWheel
            picks={picks}
            onStart={() => setSpinning(true)}
            onLand={(p) => {
              setLanded(p);
              setTimeout(() => {
                setSpinning(false);
                save(p, true);
              }, 900);
            }}
            disabled={spinning || !!landed}
            label={L('spinGo')}
          />
        </Card>
      </Rise>

      {picks.map((p, i) => (
        <Rise i={i + 2} key={p}>
          <Choice emoji={PICKS[p].emoji} title={PICKS[p].title[lang]} desc={PICKS[p].desc[lang]} disabled={spinning} onPress={() => save(p, false)} />
        </Rise>
      ))}
    </Shell>
  );
}

function Shell({ title, children, onBack }: { title: string; children: React.ReactNode; onBack?: () => void }) {
  const { t } = useApp();
  return (
    <Screen>
      <Row between>
        <IconBtn name="back" mirror onPress={onBack ?? goBack} label={t('common.back')} />
        <Txt v="display" size={17}>
          {title}
        </Txt>
        <View style={{ width: sc(38) }} />
      </Row>
      {children}
    </Screen>
  );
}

function Choice({ emoji, title, desc, onPress, disabled }: { emoji: string; title: string; desc?: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useApp();
  const d = useDir();
  return (
    <Press onPress={disabled ? undefined : onPress} accessibilityLabel={title}>
      <View
        style={{
          flexDirection: d.row,
          alignItems: 'center',
          gap: sc(12),
          borderRadius: sc(18),
          borderWidth: 1,
          borderColor: c.cardBorder,
          backgroundColor: c.panel,
          paddingVertical: sc(13),
          paddingHorizontal: sc(14),
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Txt size={26}>{emoji}</Txt>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={14.5}>
            {title}
          </Txt>
          {desc ? (
            <Txt size={11.5} muted style={{ marginTop: sc(2), lineHeight: sc(16) }}>
              {desc}
            </Txt>
          ) : null}
        </View>
      </View>
    </Press>
  );
}

/** A wheel with one slice per allowed make-up; Spin turns it and lands on a random one. */
function SpinWheel({ picks, onStart, onLand, disabled, label }: { picks: MakeUpPick[]; onStart: () => void; onLand: (p: MakeUpPick) => void; disabled: boolean; label: string }) {
  const { c } = useApp();
  const [rot] = useState(() => new Animated.Value(0));
  const size = sc(210);
  const r = size / 2;
  const n = Math.max(1, picks.length);
  const step = 360 / n;
  const fills = [c.lime, c.orange, c.panel2, c.blue, c.chip];
  const pt = (deg: number, rad: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [r + rad * Math.cos(a), r + rad * Math.sin(a)];
  };
  useEffect(() => () => rot.stopAnimation(), [rot]);

  const go = () => {
    if (disabled || !picks.length) return;
    onStart();
    tap();
    const i = Math.floor(Math.random() * picks.length);
    // the slice centre comes to the pointer at the top, after 5 full turns
    const end = 360 * 5 + (360 - (i + 0.5) * step);
    rot.setValue(0);
    Animated.timing(rot, { toValue: end, duration: 2800, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => onLand(picks[i]));
  };

  return (
    <View style={{ alignItems: 'center', marginTop: sc(12), gap: sc(12) }}>
      <View style={{ width: size, height: size + sc(10) }}>
        {/* pointer */}
        <View style={{ position: 'absolute', top: 0, left: r - sc(10), zIndex: 2, width: 0, height: 0, borderLeftWidth: sc(10), borderRightWidth: sc(10), borderTopWidth: sc(16), borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: c.fg }} />
        <Animated.View
          style={{
            marginTop: sc(10),
            width: size,
            height: size,
            transform: [{ rotate: rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }],
          }}
        >
          <Svg width={size} height={size}>
            {picks.map((p, i) => {
              const [x1, y1] = pt(i * step, r);
              const [x2, y2] = pt((i + 1) * step, r);
              const [tx, ty] = pt((i + 0.5) * step, r * 0.62);
              const path = n === 1 ? `M ${r} 0 A ${r} ${r} 0 1 1 ${r - 0.01} 0 Z` : `M ${r} ${r} L ${x1} ${y1} A ${r} ${r} 0 ${step > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
              return (
                <G key={p}>
                  <Path d={path} fill={fills[i % fills.length]} stroke={c.bg} strokeWidth={2} />
                  <SvgText x={tx} y={ty + sc(9)} fontSize={sc(26)} textAnchor="middle">
                    {PICKS[p].emoji}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        </Animated.View>
      </View>
      <Btn glow small title={`🎲 ${label}`} onPress={go} />
    </View>
  );
}
