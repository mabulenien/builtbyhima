// The in-app guided tour: dims the screen, cuts a hole around the real button of each step, points at it
// with an arrow and a short note. "Tap" steps let the touch through to the real button, and the tour
// moves on once the app has gone where that button leads. Started from /tour (welcome page "look around").

import { usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View, ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { scrollBy } from '../lib/scrollTop';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { openPlans } from '../state/preview';
import { endTour, goStep, SpotNode, spots, startTour, tourFromPreview, tourKind, useTourStep } from '../state/tour';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, Press } from './ui';

/** Marks an element the tour can point at. */
export function Spot({ id, children, style, ...rest }: ViewProps & { id: string }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    const v = ref.current;
    if (v) spots.set(id, v as unknown as SpotNode);
    return () => {
      if (spots.get(id) === (v as unknown)) spots.delete(id);
    };
  }, [id]);
  return (
    <View ref={ref} collapsable={false} style={style} {...rest}>
      {children}
    </View>
  );
}

type Txt2 = [string, string];
type Step = {
  id: string;
  /** the page this step lives on */
  at: (path: string) => boolean;
  title: Txt2;
  body: Txt2;
  /** tap the real button; the tour moves on when the page matches */
  tap?: (path: string) => boolean;
  /** only for people coaching themselves */
  selfOnly?: boolean;
  /** only while looking around before paying / only once they have paid (Dec 19: paid Coach yourself accounts get the tour too) */
  previewOnly?: boolean;
  paidOnly?: boolean;
  last?: boolean;
  /** pinned on screen (tab bar, top buttons): never scroll the page for it */
  fixed?: boolean;
  /** the short chunk this step belongs to (each page gets its own 1-4 marks) */
  g: 'home' | 'train' | 'ex' | 'food' | 'chat' | 'plan';
  /** the last step's one button (Coach with Hima) */
  done?: Txt2;
};

const HOME = (p: string) => p === '/' || p === '/index';
const TRAIN = (p: string) => p === '/train';
const FOOD = (p: string) => p === '/food';
const EX = (p: string) => p.startsWith('/exercise');

const CHAT = (p: string) => p === '/coach';

// Arabic is written on its own in Modern Standard Arabic.
const SELF: Step[] = [
  {
    id: 'home.ring',
    g: 'home',
    at: HOME,
    title: ['Your day in one circle', 'يومك في دائرة واحدة'],
    body: [
      'Workout, meals and water fill this ring. Your one job every day: get it to 100%.',
      'التمرين والوجبات والماء تملأ هذه الدائرة. مهمتك كل يوم: أن تصل بها إلى 100%.',
    ],
  },
  {
    id: 'home.start',
    g: 'home',
    at: HOME,
    selfOnly: true,
    title: ['Start here: 3 steps', 'ابدأ من هنا: ثلاث خطوات'],
    body: [
      'First build your workout, then your meals, then take your first check-in photos. This card shows the next step until all 3 are done.',
      'ابنِ خطة تمرينك أولًا، ثم وجباتك، ثم التقط صور القياس الأولى. تُظهر لك هذه البطاقة الخطوة التالية حتى تكتمل الثلاث.',
    ],
  },
  {
    id: 'home.makeup',
    fixed: true,
    g: 'home',
    at: HOME,
    title: ['Slipped? Make it up', 'قصّرت؟ رجّعها'],
    body: [
      'Missed a meal or a workout? Tap here and the app gives you a small make-up for tomorrow, so one slip never ruins the week.',
      'فاتتك وجبة أو تمرين؟ اضغط هنا وسيعطيك التطبيق تعويضًا بسيطًا للغد، فلا تُفسد زلّةٌ واحدة أسبوعك.',
    ],
  },
  {
    id: 'tab.train',
    fixed: true,
    g: 'home',
    at: HOME,
    tap: TRAIN,
    title: ['Open your workout', 'افتح تمرينك'],
    body: ['Tap Train.', 'اضغط على «التمرين».'],
  },
  {
    id: 'train.start',
    g: 'train',
    at: TRAIN,
    tap: EX,
    title: ["Today's workout", 'تمرين اليوم'],
    body: [
      'Your plan goes in order, one day after another. Tap Start to see how a workout runs.',
      'تسير خطتك بالترتيب يومًا بعد يوم. اضغط «ابدأ» لترى كيف يسير التمرين.',
    ],
  },
  {
    id: 'ex.stage',
    g: 'ex',
    at: EX,
    title: ['Watch the move in 3D', 'شاهد الحركة ثلاثية الأبعاد'],
    body: [
      'Every exercise has a 3D coach. Turn it with your finger to see the form from any side.',
      'لكل تمرين مدرّب ثلاثي الأبعاد. أدِره بإصبعك لترى الأداء الصحيح من كل جهة.',
    ],
  },
  {
    id: 'ex.set',
    g: 'ex',
    at: EX,
    title: ['Tick each set', 'سجّل كل مجموعة'],
    body: [
      'Type your weight and reps, then tick the set. The rest timer starts by itself, and next time you see what you lifted.',
      'اكتب الوزن والتكرارات ثم أشّر على المجموعة. يبدأ مؤقت الراحة وحده، وفي المرة القادمة ترى ما رفعته.',
    ],
  },
  {
    id: 'ex.back',
    fixed: true,
    g: 'ex',
    at: EX,
    tap: (p) => !EX(p),
    title: ['Go back', 'ارجع'],
    body: ['Tap here to leave the exercise.', 'اضغط هنا للخروج من التمرين.'],
  },
  {
    id: 'tab.food',
    fixed: true,
    g: 'train',
    at: (p) => !EX(p),
    tap: FOOD,
    title: ['Now your meals', 'والآن وجباتك'],
    body: ['Tap Food.', 'اضغط على «التغذية».'],
  },
  {
    id: 'food.meal',
    g: 'food',
    at: FOOD,
    title: ['Mark each meal', 'أشّر على كل وجبة'],
    body: [
      "Eat it, tick it. Can't have it? Swap it for one with the same calories, or tell the app what you ate instead.",
      'تناولها ثم أشّر عليها. لا تتوفّر لديك؟ بدّلها بأخرى بالسعرات نفسها، أو أخبر التطبيق بما أكلته بدلًا منها.',
    ],
  },
  {
    id: 'food.grocery',
    g: 'food',
    at: FOOD,
    title: ['Your shopping list', 'قائمة مشترياتك'],
    body: [
      'The whole week of meals turns into one grocery list. Add your own items too.',
      'تتحوّل وجبات الأسبوع كلّه إلى قائمة مشتريات واحدة، ويمكنك إضافة ما تريد إليها.',
    ],
  },
  {
    id: 'preview.plans',
    fixed: true,
    previewOnly: true,
    g: 'food',
    at: () => true,
    last: true,
    title: ['Look around freely', 'تجوّل بحرية'],
    body: [
      'Open anything you like. When you want to use it for real, pick a plan here.',
      'افتح ما تشاء. وعندما تريد أن تستخدمه فعلًا، اختر باقتك من هنا.',
    ],
  },
  {
    id: 'tab.home',
    fixed: true,
    paidOnly: true,
    g: 'food',
    at: () => true,
    last: true,
    done: ["Let's go", 'لنبدأ'],
    title: ['Your daily routine', 'روتينك اليومي'],
    body: [
      'Come back to Home every day and fill your circle. You can replay this tour any time from your profile.',
      'عُد إلى الرئيسية كل يوم واملأ دائرتك. ويمكنك إعادة هذه الجولة متى شئت من صفحتك الشخصية.',
    ],
  },
];

// Coach with Hima (owner, Dec 16): started from the card under Hima's welcome in the chat (or Home's
// "Start here"). It walks a new 1-on-1 client through exactly what the welcome asks: answer the questions,
// send the photos, then where the plan arrives and the weekly routine.
const HIMA: Step[] = [
  {
    id: 'home.start',
    g: 'home',
    at: HOME,
    title: ['Start here with Hima', 'ابدأ من هنا مع هيما'],
    body: [
      'Three steps: answer Hima’s questions, send your photos, then Hima builds your plan. This card ticks each one off.',
      'ثلاث خطوات: أجب عن أسئلة هيما، أرسل صورك، ثم يبني هيما خطتك. تؤشّر هذه البطاقة على كل خطوة تُنجزها.',
    ],
  },
  {
    id: 'tab.coach',
    g: 'home',
    fixed: true,
    at: (p) => !CHAT(p),
    tap: CHAT,
    title: ['Your chat with Hima', 'محادثتك مع هيما'],
    body: ['Tap Coach.', 'اضغط على «المدرب».'],
  },
  {
    id: 'chat.welcome',
    g: 'chat',
    at: CHAT,
    title: ['Hima’s first message', 'رسالة هيما الأولى'],
    body: [
      'It lists everything Hima needs to build your plan. Read it once, then answer point by point.',
      'فيها كل ما يحتاجه هيما ليبني خطتك. اقرأها مرة، ثم أجب عنها نقطةً نقطة.',
    ],
  },
  {
    id: 'chat.input',
    g: 'chat',
    fixed: true,
    at: CHAT,
    title: ['Answer here', 'أجب هنا'],
    body: [
      'Write your answers in one message or several. A voice note works too: hold the mic.',
      'اكتب إجاباتك في رسالة واحدة أو في عدة رسائل. ويمكنك إرسال رسالة صوتية: اضغط مطوّلًا على الميكروفون.',
    ],
  },
  {
    id: 'chat.attach',
    g: 'chat',
    fixed: true,
    at: CHAT,
    title: ['Send your photos', 'أرسل صورك'],
    body: [
      'Tap + to take or pick the photos Hima asks for. Only Hima sees them.',
      'اضغط + لتلتقط الصور التي يطلبها هيما أو تختارها. لا يراها أحد غير هيما.',
    ],
  },
  {
    id: 'tab.train',
    g: 'plan',
    fixed: true,
    at: CHAT,
    title: ['Your plan lands here', 'هنا تصلك خطتك'],
    body: [
      'Once Hima has your answers, he builds your workout (Train) and your meals (Food). You’ll get a message the moment it’s ready.',
      'حين تصل إجاباتك، يبني هيما تمرينك (التمرين) ووجباتك (التغذية). وستصلك رسالة فور جاهزيتها.',
    ],
  },
  {
    id: 'tab.home',
    g: 'plan',
    fixed: true,
    last: true,
    at: () => true,
    done: ['Got it', 'فهمت'],
    title: ['Every day, every week', 'كل يوم، وكل أسبوع'],
    body: [
      'Each day: fill your circle on Home. Each week: a quick check-in, so Hima can adjust your plan.',
      'كل يوم: املأ دائرتك في الرئيسية. وكل أسبوع: متابعة سريعة، ليعدّل هيما خطتك.',
    ],
  },
];

const PAD = 6;
const DIM = 'rgba(2,6,8,0.74)';
const LIME = '#D4FF3F';

type Box = { x: number; y: number; w: number; h: number };

export function TourOverlay() {
  const i = useTourStep();
  const path = usePathname();
  const { c, lang, coached, set } = useApp();
  const { profile, preview } = useData();
  const self = profile ? !profile.coached : !coached;
  const win = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const [box, setBox] = useState<Box | null>(null);
  const missRef = useRef(0);
  const [pulse] = useState(() => new Animated.Value(0));
  const ar = lang === 'ar' ? 1 : 0;

  // skip steps that do not apply to this person
  const STEPS = tourKind() === 'hima' ? HIMA : SELF;
  const s = i == null ? null : STEPS[i];
  const fits = (x: Step) => !(x.selfOnly && !self) && !(x.previewOnly && !preview) && !(x.paidOnly && preview);
  useEffect(() => {
    if (i != null && s && !fits(s)) goStep(i + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, s, self, preview]);

  // a tap step moves on once the real button took them where it leads
  useEffect(() => {
    if (i != null && s?.tap && s.tap(path)) goStep(i + 1);
  }, [i, s, path]);

  // the tour ends if they leave preview (bought or signed in to a paid account)
  useEffect(() => {
    if (i != null && !preview && tourKind() === 'self' && tourFromPreview()) endTour();
  }, [i, preview]);

  // find the marked element on screen, again and again (pages animate and scroll)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBox(null);
    missRef.current = 0;
    if (s == null) return;
    let live = true;
    let scrolled = false;
    const look = () => {
      const v = spots.get(s.id);
      if (!v || !s.at(path)) {
        setBox(null);
        return miss();
      }
      v.measureInWindow((x, y, w, h) => {
        if (!live) return;
        // under the bottom buttons / the note, or above the top: scroll the page to it once
        if (!scrolled && w > 4 && h > 4 && (y + h < 0 || (!s.fixed && (y + Math.min(h, win.height * 0.4) > win.height * 0.62 || y < 60)))) {
          scrolled = true;
          scrollBy(y - win.height * 0.22);
          return;
        }
        const on = w > 4 && h > 4 && y + h > 0 && y < win.height;
        if (!on) {
          setBox(null);
          return miss();
        }
        missRef.current = 0;
        setBox((b) => (b && Math.abs(b.x - x) < 1 && Math.abs(b.y - y) < 1 && b.w === w && b.h === h ? b : { x, y, w, h }));
      });
    };
    // an info step whose element never shows (not on this plan, off screen) is skipped after ~2 s
    const miss = () => {
      missRef.current += 1;
      if (!s.at(path) || i == null || s.last) return;
      if (!s.tap && missRef.current > 8) goStep(i + 1);
      // a button to tap that is not there (no workout planned yet): go on with the next step for this page
      else if (s.tap && missRef.current > 16) {
        const j = STEPS.findIndex((x, k) => k > i && x.at(path));
        goStep(j < 0 ? null : j);
      }
    };
    look();
    const id = setInterval(look, 250);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [s, i, path, win.height, STEPS]);

  useEffect(() => {
    if (!s?.tap) return;
    pulse.setValue(0);
    const a = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [s, pulse]);

  if (i == null || s == null || i >= STEPS.length) return null;
  // waiting on a page that is not this step's (e.g. still animating in): stay out of the way
  if (!s.at(path)) return null;

  const finish = (plans: boolean) => {
    endTour();
    set({ toured: true });
    if (plans) openPlans();
  };

  // a tall card (a meal) is lit only at its top, so the note never sits on it
  const hole = box ? { x: box.x - PAD, y: box.y - PAD, w: box.w + PAD * 2, h: Math.min(box.h, win.height * 0.34) + PAD * 2 } : null;
  const below = hole ? hole.y + hole.h / 2 < win.height * 0.55 : true;
  const cardW = Math.min(win.width - sc(32), sc(340));
  const cardLeft = (win.width - cardW) / 2;
  const arrowX = hole ? Math.min(Math.max(hole.x + hole.w / 2, cardLeft + sc(24)), cardLeft + cardW - sc(24)) : 0;
  // the count is per page (3-4 at a time), never "1 of 12"
  const group = STEPS.filter((x) => x.g === s.g && fits(x));
  const at = group.indexOf(s);
  const block = { position: 'absolute' as const, backgroundColor: DIM };

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: win.width, height: win.height }} pointerEvents="box-none">
      {hole ? (
        <>
          <View style={[block, { left: 0, top: 0, width: win.width, height: Math.max(0, hole.y) }]} />
          <View style={[block, { left: 0, top: hole.y + hole.h, width: win.width, bottom: 0 }]} />
          <View style={[block, { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }]} />
          <View style={[block, { left: hole.x + hole.w, top: hole.y, right: 0, height: hole.h }]} />
          {/* the light around the real button */}
          <View pointerEvents="none" style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: sc(14), borderWidth: 2, borderColor: LIME }} />
          {s.tap ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: hole.x,
                top: hole.y,
                width: hole.w,
                height: hole.h,
                borderRadius: sc(14),
                borderWidth: 2,
                borderColor: LIME,
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
              }}
            />
          ) : (
            // look-only steps: the real button stays asleep
            <View style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
          )}
        </>
      ) : (
        <View style={[block, { left: 0, top: 0, right: 0, bottom: 0 }]} />
      )}

      {/* the note, with its arrow pointing at the button */}
      <View
        style={{
          position: 'absolute',
          left: cardLeft,
          width: cardW,
          ...(hole
            ? below
              ? { top: Math.min(hole.y + hole.h + sc(14), win.height - sc(230)) }
              : { bottom: Math.max(win.height - hole.y + sc(14), ins.bottom + sc(16)) }
            : { top: win.height * 0.36 }),
        }}
      >
        {hole ? (
          <View
            style={{
              position: 'absolute',
              left: arrowX - cardLeft - sc(9),
              ...(below ? { top: -sc(9) } : { bottom: -sc(9) }),
              width: sc(18),
              height: sc(18),
              backgroundColor: c.panel,
              transform: [{ rotate: '45deg' }],
              borderRadius: 3,
            }}
          />
        ) : null}
        <View style={{ backgroundColor: c.panel, borderRadius: sc(18), padding: sc(16), gap: sc(8), shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 }}>
          <View style={{ flexDirection: ar ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', gap: sc(5) }}>
              {group.map((x, k) => (
                <View key={x.id} style={{ width: k === at ? sc(16) : sc(6), height: sc(6), borderRadius: 3, backgroundColor: k <= at ? LIME : c.line }} />
              ))}
            </View>
            {s.last ? null : (
              <Press onPress={() => finish(false)} hitSlop={10} accessibilityLabel={ar ? 'تخطَّ الجولة' : 'Skip tour'}>
                <Txt size={12} w={700} muted>
                  {ar ? 'تخطَّ' : 'Skip'}
                </Txt>
              </Press>
            )}
          </View>
          <Txt w={800} size={17}>
            {s.title[ar]}
          </Txt>
          <Txt size={13} muted style={{ lineHeight: sc(19) }}>
            {s.body[ar]}
          </Txt>
          {s.last && s.done ? (
            <View style={{ alignItems: ar ? 'flex-start' : 'flex-end', marginTop: sc(4) }}>
              <Btn small title={s.done[ar]} onPress={() => finish(false)} />
            </View>
          ) : s.last ? (
            <View style={{ flexDirection: ar ? 'row-reverse' : 'row', gap: sc(8), marginTop: sc(4) }}>
              <Btn ghost small title={ar ? 'تجوّل' : 'Look around'} style={{ flex: 1 }} onPress={() => finish(false)} />
              <Btn small title={ar ? 'الباقات' : 'See plans'} style={{ flex: 1 }} onPress={() => finish(true)} />
            </View>
          ) : s.tap ? (
            <Txt size={12} w={800} color={c.limeText}>
              {ar ? 'اضغط على الجزء المضيء' : 'Tap the lit button'}
            </Txt>
          ) : (
            <View style={{ alignItems: ar ? 'flex-start' : 'flex-end' }}>
              <Btn small title={ar ? 'التالي' : 'Next'} onPress={() => goStep(i + 1)} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Starts the tour by itself, once per account (owner, Dec 19: "I signed in to the Coach yourself account and
 * it didn't show me the tour"). Coach yourself (paid, free access from Hima, or looking around before paying):
 * the Coach yourself tour. A new 1-on-1 client (package started in the last 14 days): the Coach with Hima tour.
 * It waits until they are on Home with nothing else open.
 */
export function TourAuto() {
  const path = usePathname();
  const step = useTourStep();
  const { touredBy, set } = useApp();
  const { session, profile, access, preview } = useData();
  const uid = session?.user.id ?? null;
  const seen = !uid || (touredBy ?? []).includes(uid);
  const pkgStart = (profile as { package_start?: string | null } | null)?.package_start;
  // a package that started in the last 14 days (the clock is read once, when the app opens)
  const [now] = useState(() => Date.now());
  const kind: 'self' | 'hima' | null = !profile || profile.role === 'coach' || access === 'loading'
    ? null
    : access === 'self' || (preview && !profile.coached)
      ? 'self'
      : access === 'hima' && pkgStart && now - Date.parse(pkgStart) < 14 * 86400000
        ? 'hima'
        : null;
  useEffect(() => {
    if (seen || !kind || step != null || !HOME(path) || !uid) return;
    const id = setTimeout(() => {
      set({ touredBy: [...(touredBy ?? []), uid].slice(-20), toured: true });
      startTour(kind, kind === 'self' && preview);
    }, 1200);
    return () => clearTimeout(id);
  }, [seen, kind, step, path, uid, preview, touredBy, set]);
  return null;
}
