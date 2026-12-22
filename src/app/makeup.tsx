import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, IconBtn, Press, Rise, Row, success, tap } from '../components/ui';
import { addDays, allowedPicks, MakeUp, MakeUpPick, PICKS, SlipKind, SLIPS, validMakeUps, ymdOf } from '../data/makeup';
import { goBack } from '../data/nav';
import { supabase } from '../lib/supabase';
import { useApp, useDir, useUI } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

const T = {
  title: { en: 'Make it up', ar: 'رجّعها' },
  q: { en: 'What happened today?', ar: 'ماذا حدث اليوم؟' },
  qD: { en: 'No guilt. Pick it, and win it back tomorrow.', ar: 'بلا لوم. اختر ما حدث، واسترجعه غدًا.' },
  pickQ: { en: 'Your make-up for tomorrow', ar: 'تعويضك للغد' },
  pickD: { en: 'Spin, or pick one below. It is added to tomorrow’s plan by itself.', ar: 'أدِر العجلة أو اختر بنفسك. يُضاف إلى خطة الغد تلقائيًا.' },
  spin: { en: 'Spin', ar: 'أدِر' },
  orPick: { en: 'Or pick it yourself', ar: 'أو اختر بنفسك' },
  set: { en: 'Set for tomorrow', ar: 'جاهز للغد' },
  setD: { en: 'It is in tomorrow’s plan. One slip is not a pattern.', ar: 'أصبح في خطة الغد. غلطة واحدة ليست عادة.' },
  himaSees: { en: 'Hima can see it in your chat.', ar: 'سيراه هيما في محادثتك.' },
  home: { en: 'Done', ar: 'تم' },
  change: { en: 'Change it', ar: 'غيّره' },
};

export default function MakeItUp() {
  const { c, lang, set, makeups, goal, ramadan, workoutFinished } = useApp();
  const { todayWorkout, makeUp: todayMakeUp, session, access } = useData();
  const L = (k: keyof typeof T) => T[k][lang];
  const today = ymdOf(new Date());
  const existing = validMakeUps(makeups).find((m) => m.made === today) ?? null;
  const [slip, setSlip] = useState<SlipKind | null>(null);
  const [spinning, setSpinning] = useState(false);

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
    set({ makeups: [...validMakeUps(makeups).filter((x) => x.made !== today), m].slice(-30) });
    success();
    setSlip(null);
    // a Hima client: Hima sees it in the chat (and in the daily client report)
    const uid = session?.user.id;
    if (uid && access === 'hima') {
      const body =
        lang === 'ar'
          ? `رجّعها: قصّرت اليوم (${SLIPS[slip].title.ar}). تعويضي غدًا: ${PICKS[pick].title.ar}${spun ? ' (اختيار العجلة)' : ''}`
          : `Make it up: I slipped today (${SLIPS[slip].title.en.toLowerCase()}). Tomorrow's make-up: ${PICKS[pick].title.en}${spun ? ' (wheel pick)' : ''}`;
      supabase.from('messages').insert({ client_id: uid, body }).then(() => {});
      // saved for Hima's dashboard too (the slip shows on the client's card, red if the make-up is skipped)
      supabase
        .from('makeups')
        .upsert({ client_id: uid, made: m.made, day: m.day, slip, pick, spun, done: false }, { onConflict: 'client_id,made' })
        .then(
          () => {},
          () => {},
        );
    }
  };

  // ---- already set today ----
  if (existing && !slip) {
    const p = PICKS[existing.pick];
    return (
      <Shell title={L('title')}>
        <Rise i={0}>
          <View style={{ alignItems: 'center', gap: sc(10), paddingTop: sc(28), paddingBottom: sc(12) }}>
            <View style={{ width: sc(84), height: sc(84), borderRadius: sc(42), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={p.icon} size={sc(36)} color={c.onLime} />
            </View>
            <Row gap={5} style={{ marginTop: sc(6) }}>
              <Icon name="check" size={sc(13)} color={c.limeText} />
              <Txt w={800} size={12.5} lime>
                {L('set')}
              </Txt>
            </Row>
            <Txt v="display" size={26} align="center">
              {p.title[lang]}
            </Txt>
            <Txt size={13} muted align="center" style={{ lineHeight: sc(19), paddingHorizontal: sc(12) }}>
              {existing.pick === 'redo' && existing.redo ? `${existing.redo[lang]}. ` : ''}
              {p.desc[lang]}
            </Txt>
            <Txt size={12} muted align="center" style={{ lineHeight: sc(18), marginTop: sc(4) }}>
              {L('setD')}
              {access === 'hima' ? ` ${L('himaSees')}` : ''}
            </Txt>
          </View>
        </Rise>
        <Btn glow title={L('home')} onPress={goBack} />
        <Btn
          ghost
          title={L('change')}
          onPress={() => {
            set({ makeups: validMakeUps(makeups).filter((x) => x.made !== today) });
            const uid = session?.user.id;
            if (uid && access === 'hima') supabase.from('makeups').delete().eq('client_id', uid).eq('made', today).then(() => {}, () => {});
          }}
        />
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
        <Rise i={1}>
          <View style={{ gap: sc(8) }}>
            {(Object.keys(SLIPS) as SlipKind[]).map((k) => (
              <Choice
                key={k}
                icon={SLIPS[k].icon}
                title={SLIPS[k].title[lang]}
                onPress={() => {
                  tap();
                  setSlip(k);
                }}
              />
            ))}
          </View>
        </Rise>
      </Shell>
    );
  }

  // ---- step 2: spin, or pick one ----
  return (
    <Shell title={L('title')} onBack={() => (spinning ? null : setSlip(null))}>
      <Rise i={0}>
        <Txt v="display" size={22}>
          {L('pickQ')}
        </Txt>
        <Txt size={12.5} muted style={{ marginTop: sc(3), lineHeight: sc(18) }}>
          {L('pickD')}
        </Txt>
      </Rise>

      <Rise i={1}>
        <Dial
          picks={picks}
          label={L('spin')}
          onStart={() => setSpinning(true)}
          onLand={(p) =>
            setTimeout(() => {
              setSpinning(false);
              save(p, true);
            }, 1100)
          }
        />
      </Rise>

      <Rise i={2}>
        <Txt size={11} w={800} muted style={{ marginTop: sc(4), marginBottom: sc(2) }}>
          {L('orPick')}
        </Txt>
        <View style={{ gap: sc(8) }}>
          {picks.map((p) => (
            <Choice key={p} icon={PICKS[p].icon} title={PICKS[p].title[lang]} desc={PICKS[p].desc[lang]} disabled={spinning} onPress={() => save(p, false)} />
          ))}
        </View>
      </Rise>
    </Shell>
  );
}

function Shell({ title, children, onBack }: { title: string; children: React.ReactNode; onBack?: () => void }) {
  const { t } = useUI();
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

function Choice({ icon, title, desc, onPress, disabled }: { icon: (typeof PICKS)[MakeUpPick]['icon']; title: string; desc?: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <Press onPress={disabled ? undefined : onPress} accessibilityLabel={title}>
      <View
        style={{
          flexDirection: d.row,
          alignItems: 'center',
          gap: sc(12),
          borderRadius: sc(16),
          borderWidth: 1,
          borderColor: c.cardBorder,
          backgroundColor: c.panel,
          paddingVertical: sc(12),
          paddingHorizontal: sc(12),
          opacity: disabled ? 0.45 : 1,
        }}
      >
        <View style={{ width: sc(38), height: sc(38), borderRadius: sc(19), backgroundColor: c.limeSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={sc(17)} color={c.limeText} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={14}>
            {title}
          </Txt>
          {desc ? (
            <Txt size={11.5} muted style={{ marginTop: sc(2), lineHeight: sc(16) }}>
              {desc}
            </Txt>
          ) : null}
        </View>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(14)} color={c.muted} />
        </View>
      </View>
    </Press>
  );
}

/**
 * The make-up dial: a ring of segments (one per allowed make-up) under a fixed pointer, with a
 * tick scale around it. The centre button spins it; a light tick is felt at every segment it
 * passes, the name under the pointer updates as it turns, and the winner lights up lime.
 */
function Dial({ picks, label, onStart, onLand }: { picks: MakeUpPick[]; label: string; onStart: () => void; onLand: (p: MakeUpPick) => void }) {
  const { c, lang } = useUI();
  const [rot] = useState(() => new Animated.Value(0));
  const [under, setUnder] = useState(0);
  const [won, setWon] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const size = sc(270);
  const r = size / 2;
  const n = Math.max(1, picks.length);
  const step = 360 / n;
  const gap = 2.2;
  const rOut = r * 0.8;
  const rIn = r * 0.42;
  const at = (deg: number, rad: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [r + rad * Math.cos(a), r + rad * Math.sin(a)];
  };
  const seg = (a0: number, a1: number) => {
    const [x0, y0] = at(a0, rOut);
    const [x1, y1] = at(a1, rOut);
    const [x2, y2] = at(a1, rIn);
    const [x3, y3] = at(a0, rIn);
    const big = a1 - a0 > 180 ? 1 : 0;
    return `M ${x0} ${y0} A ${rOut} ${rOut} 0 ${big} 1 ${x1} ${y1} L ${x2} ${y2} A ${rIn} ${rIn} 0 ${big} 0 ${x3} ${y3} Z`;
  };

  // the segment under the pointer while it turns: the label follows it, with a light tick
  // (ticks are spaced out so the fast first turns don't flood the phone with haptics)
  const pos = useRef(0);
  useEffect(() => {
    let last = 0;
    let lastTick = 0;
    const id = rot.addListener(({ value }) => {
      pos.current = value;
      const i = Math.floor((((360 - (value % 360)) % 360) / step) % n);
      if (i !== last) {
        last = i;
        setUnder(i);
        const now = Date.now();
        if (now - lastTick > 55) {
          lastTick = now;
          tap();
        }
      }
    });
    return () => rot.removeListener(id);
  }, [rot, step, n]);

  const go = () => {
    if (busy || !picks.length) return;
    setBusy(true);
    setWon(null);
    onStart();
    const i = Math.floor(Math.random() * picks.length);
    // start from where the wheel stands now (no jump), turn 6 full times, then a random point
    // inside the winning segment comes to rest under the pointer. A long, even slow-down
    // like a real wheel losing speed.
    const from = pos.current % 360;
    rot.setValue(from);
    const inside = (i + 0.25 + Math.random() * 0.5) * step;
    const target = 360 - inside;
    const to = from + 360 * 6 + ((target - from + 360) % 360);
    Animated.timing(rot, { toValue: to, duration: 4800, easing: Easing.bezier(0.15, 0.6, 0.2, 1), useNativeDriver: true }).start(() => {
      setWon(i);
      success();
      onLand(picks[i]);
    });
  };

  // the ring is drawn once per result, not on every tick, so the turn stays smooth
  const ring = useMemo(
    () => (
      <>
        <Svg width={size} height={size}>
          {picks.map((p, i) => (
            <G key={p}>
              <Path d={seg(i * step + gap / 2, (i + 1) * step - gap / 2)} fill={won === i ? c.lime : c.panel2} stroke={won === i ? c.lime : c.cardBorder} strokeWidth={1} />
            </G>
          ))}
        </Svg>
        {picks.map((p, i) => {
          const [x, y] = at((i + 0.5) * step, (rOut + rIn) / 2);
          const s = sc(22);
          return (
            <View key={p} style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${(i + 0.5) * step}deg` }] }}>
              <Icon name={PICKS[p].icon} size={sc(19)} color={won === i ? c.onLime : c.limeText} />
            </View>
          );
        })}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picks, won, c, size],
  );
  const spin = useMemo(() => rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }), [rot]);

  const cur = picks[won ?? under];
  return (
    <View style={{ alignItems: 'center', marginTop: sc(8) }}>
      <View style={{ width: size, height: size }}>
        {/* the fixed scale: fine ticks all round */}
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={r} cy={r} r={r - sc(2)} stroke={c.line} strokeWidth={1} fill="none" />
          {Array.from({ length: 72 }, (_, k) => {
            const [x0, y0] = at(k * 5, r - sc(6));
            const [x1, y1] = at(k * 5, r - (k % 6 === 0 ? sc(16) : sc(11)));
            return <Line key={k} x1={x0} y1={y0} x2={x1} y2={y1} stroke={k % 6 === 0 ? c.muted : c.line} strokeWidth={k % 6 === 0 ? 1.6 : 1} />;
          })}
        </Svg>
        {/* the turning ring */}
        <Animated.View renderToHardwareTextureAndroid style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: spin }] }}>
          {ring}
        </Animated.View>
        {/* the pointer */}
        <View style={{ position: 'absolute', top: r - rOut - sc(14), left: r - sc(9), alignItems: 'center' }}>
          <View style={{ width: 0, height: 0, borderLeftWidth: sc(9), borderRightWidth: sc(9), borderTopWidth: sc(14), borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: c.lime }} />
        </View>
        {/* the centre button */}
        <View style={{ position: 'absolute', left: r - rIn + sc(8), top: r - rIn + sc(8) }}>
          <Press onPress={go} accessibilityLabel={label}>
            <View style={{ width: (rIn - sc(8)) * 2, height: (rIn - sc(8)) * 2, borderRadius: rIn, backgroundColor: busy ? c.panel : c.lime, borderWidth: busy ? 1 : 0, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
              {won != null ? (
                <Icon name="check" size={sc(28)} color={c.limeText} />
              ) : (
                <Txt v="display" size={20} style={{ color: busy ? c.muted : c.onLime }}>
                  {label}
                </Txt>
              )}
            </View>
          </Press>
        </View>
      </View>
      {/* the name under the pointer */}
      <Txt w={800} size={15} align="center" style={{ marginTop: sc(10), minHeight: sc(22), color: won != null ? c.limeText : busy ? c.fg : c.muted }}>
        {busy || won != null ? (cur ? PICKS[cur].title[lang] : '') : ' '}
      </Txt>
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
