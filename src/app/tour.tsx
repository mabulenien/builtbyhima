import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, PanResponder, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FIGURE_BG } from '../components/Figure';
import { Glow } from '../components/Glow';
import { Icon, IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Txt } from '../components/Txt';
import { Btn, Press, thud } from '../components/ui';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

// First-open guide (owner, Dec 15): before paying, a new person learns what every part of the app does
// and EXACTLY what to do first (build the workout, build the meals, first check-in), then the daily and
// weekly routine. After it they may look around everything; using a feature opens the plans page.
// Always on the brand's dark ink, like the welcome page. Shown once per phone (app.toured).

const INK = FIGURE_BG;
const OFFWHITE = '#F3F4EF';
const SOFT = 'rgba(243,244,239,0.66)';
const FAINT = 'rgba(243,244,239,0.14)';
const LIME = '#D4FF3F';
const ON_LIME = '#0B1200';

const IMG: Record<string, [ImageSourcePropType, ImageSourcePropType]> = {
  home: [require('../../assets/tour/en_1_home.jpg'), require('../../assets/tour/ar_1_home.jpg')],
  workout: [require('../../assets/tour/en_2_workout.jpg'), require('../../assets/tour/ar_2_workout.jpg')],
  meals: [require('../../assets/tour/en_3_meals.jpg'), require('../../assets/tour/ar_3_meals.jpg')],
  chat: [require('../../assets/tour/en_4_chat.jpg'), require('../../assets/tour/ar_4_chat.jpg')],
  checkin: [require('../../assets/tour/en_5_checkin.jpg'), require('../../assets/tour/ar_5_checkin.jpg')],
};

type Slide = {
  img: keyof typeof IMG;
  icon: IconName;
  /** small label above the title: the step and how long it takes */
  tag: [string, string];
  title: [string, string];
  body: [string, string];
  /** where to find it in the app */
  where?: [string, string];
};

// Arabic is written on its own in Modern Standard Arabic (not translated word for word).
const SELF: Slide[] = [
  {
    img: 'home',
    icon: 'spark',
    tag: ['Your quick guide · 1 min', 'دليلك السريع · دقيقة واحدة'],
    title: ["Here's exactly\nwhat to do", 'هذا ما عليك\nفعله بالضبط'],
    body: [
      'Coach yourself gives you Hima’s system with no guessing. Three steps to set up, then one simple routine every day.',
      'مع «درّب نفسك» تتبع منهج هيما دون أي تخمين: ثلاث خطوات لتجهيز خطتك، ثم روتين يومي واضح وبسيط.',
    ],
  },
  {
    img: 'workout',
    icon: 'train',
    tag: ['Step 1 · about 3 min', 'الخطوة 1 · نحو 3 دقائق'],
    title: ['Build your\nworkout', 'ابنِ\nتمرينك'],
    body: [
      'Say how many days a week you train and we suggest your week. Each day starts with example exercises: keep them, swap them or search for any move. Then pick your abs and cardio days.',
      'حدّد عدد أيام تمرينك في الأسبوع، فنقترح عليك أسبوعاً كاملاً. يبدأ كل يوم بتمارين مقترحة تُبقيها أو تستبدلها أو تبحث عن غيرها، ثم تختار أيام البطن والكارديو.',
    ],
    where: ['Train tab → Build my workout', 'تبويب التمرين ← ابنِ تمريني'],
  },
  {
    img: 'meals',
    icon: 'food',
    tag: ['Step 2 · about 3 min', 'الخطوة 2 · نحو 3 دقائق'],
    title: ['Build your\nmeals', 'ابنِ\nوجباتك'],
    body: [
      'Your calories are worked out from your body and your goal. Fill each meal with foods you like and the amounts, protein, carbs and fat are counted for you. Packaged food? Scan its Nutrition Facts label.',
      'نحسب سعراتك اليومية من بيانات جسمك وهدفك. املأ كل وجبة بالأطعمة التي تحبها، ونحسب لك الكميات والبروتين والنشويات والدهون. ولأي منتج مغلّف، صوّر ملصق القيمة الغذائية.',
    ],
    where: ['Food tab → Build my meals', 'تبويب التغذية ← ابنِ وجباتي'],
  },
  {
    img: 'checkin',
    icon: 'scale',
    tag: ['Step 3 · about 2 min', 'الخطوة 3 · نحو دقيقتين'],
    title: ['Your first\ncheck-in', 'متابعتك\nالأولى'],
    body: [
      'Weigh in, measure your waist and take front, side and back photos. This is your “Before”: every change from now on is measured against it. Your photos stay private to you.',
      'سجّل وزنك وقياس خصرك، والتقط صورة أمامية وجانبية وخلفية. هذه نقطة «قبل» التي يُقاس عليها كل تغيّر قادم، وصورك تبقى خاصة بك.',
    ],
    where: ['Home → Check-in', 'الرئيسية ← المتابعة'],
  },
  {
    img: 'home',
    icon: 'home',
    tag: ['Every day', 'كل يوم'],
    title: ['Follow Home,\ntop to bottom', 'اتبع الرئيسية\nمن الأعلى للأسفل'],
    body: [
      'Today’s workout, meals and water sit in one ring. Tick each one as you go and watch the ring fill. Slipped? Tap “Make it up” and tomorrow adjusts for you.',
      'تمرين اليوم ووجباته وماؤه في حلقة واحدة. أنجز كل بند وسجّله لتمتلئ الحلقة. وإن فاتك شيء، اضغط «رجّعها» فيُعدَّل يومك التالي تلقائياً.',
    ],
  },
  {
    img: 'workout',
    icon: 'play',
    tag: ['In the gym', 'في النادي'],
    title: ['Watch, lift,\ntick the set', 'شاهد، ارفع،\nسجّل المجموعة'],
    body: [
      'Every move plays in 3D from any angle. Your weights from last time are right there, so you know what to beat. Tick a set and the rest timer starts on its own.',
      'كل تمرين يظهر بتقنية ثلاثية الأبعاد ومن أي زاوية. أوزانك في المرة السابقة أمامك لتعرف ما عليك تجاوزه. وحين تسجّل المجموعة يبدأ مؤقت الراحة تلقائياً.',
    ],
  },
  {
    img: 'checkin',
    icon: 'chart',
    tag: ['Every week', 'كل أسبوع'],
    title: ['Check in,\nsee the change', 'تابع\nوشاهد التغيّر'],
    body: [
      'On your check-in day, repeat step 3. Your weight, body fat and Before / After photos build up week after week, so you see exactly what is working.',
      'في يوم متابعتك كرّر الخطوة الثالثة. يتجمّع وزنك ونسبة الدهون وصور «قبل وبعد» أسبوعاً بعد أسبوع، فترى بوضوح ما الذي ينجح معك.',
    ],
  },
];

// someone who picked 1-on-1 coaching: Hima builds the plan, so steps 1 and 2 are his
const HIMA: Slide[] = [
  SELF[0],
  {
    img: 'chat',
    icon: 'coach',
    tag: ['Step 1 · with Hima', 'الخطوة 1 · مع هيما'],
    title: ['Hima builds\nyour plan', 'هيما يبني\nخطتك'],
    body: [
      'Once you join, Hima writes your workout and meal plan for you and talks to you in the chat: questions, photos, voice notes and changes to your plan.',
      'بعد اشتراكك يكتب هيما تمرينك وخطة أكلك بنفسه، ويتواصل معك في المحادثة: أسئلة وصور ورسائل صوتية وتعديلات على خطتك.',
    ],
    where: ['Coach tab → chat with Hima', 'تبويب المدرب ← محادثة هيما'],
  },
  { ...SELF[3], tag: ['Step 2 · about 2 min', 'الخطوة 2 · نحو دقيقتين'] },
  SELF[4],
  SELF[5],
  { ...SELF[6], body: [
    'On your check-in day, send it to Hima. He reviews your weight, measurements and how your week went, and adjusts your plan.',
    'في يوم متابعتك أرسلها إلى هيما، فيراجع وزنك وقياساتك وكيف مرّ أسبوعك، ثم يعدّل خطتك.',
  ] },
];

const TEXT = {
  skip: ['Skip', 'تخطَّ'],
  next: ['Next', 'التالي'],
  lastTag: ['You’re ready', 'أنت جاهز'],
  lastTitle: ['Look around first.\nStart when you’re ready.', 'تجوّل أولاً،\nوابدأ حين تستعد.'],
  lastBody: [
    'Every screen is open for you to explore with a sample plan. The moment you tap to use something, you’ll see the plans and prices.',
    'كل الشاشات متاحة لتستكشفها بخطة تجريبية. وحين تضغط لاستخدام أي ميزة، تظهر لك الباقات وأسعارها.',
  ],
  look: ['Look around the app', 'تجوّل في التطبيق'],
  plans: ['See plans and prices', 'اطّلع على الباقات والأسعار'],
  where: ['Where:', 'أين تجدها:'],
} as const;

export default function Tour() {
  const { lang, set } = useApp();
  const d = useDir();
  const { profile, previewTab, session } = useData();
  const insets = useSafeAreaInsets();
  const ar = lang === 'ar';
  const L = (k: keyof typeof TEXT) => TEXT[k][ar ? 1 : 0];
  const slides = profile?.coached || previewTab === 'hima' ? HIMA : SELF;
  const total = slides.length + 1; // + the last page
  const [i, setI] = useState(0);
  const [anim] = useState(() => new Animated.Value(1));
  const [dir, setDir] = useState(1);

  const finish = (to: 'look' | 'plans') => {
    // signed out, this is the Coach yourself guide: the sample app shows the Coach yourself side
    set({ toured: true, preview: true, ...(session ? {} : { coached: false }) });
    router.replace('/(tabs)' as never);
    if (to === 'plans') setTimeout(() => router.push(`/pro?tab=${previewTab}&preview=1` as never), 350);
  };

  const go = (to: number) => {
    if (to < 0 || to >= total || to === i) return;
    setDir(to > i ? 1 : -1);
    thud();
    setI(to);
  };
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
  }, [i, anim]);

  // swipe between pages (the other way round in Arabic)
  const iRef = useRef(i);
  const goRef = useRef(go);
  useEffect(() => {
    iRef.current = i;
    goRef.current = go;
  });
  const pan = useMemo(
    () =>
      // the refs are read only inside the gesture handlers, never while rendering
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) < 50) return;
          const forward = ar ? g.dx > 0 : g.dx < 0;
          goRef.current(iRef.current + (forward ? 1 : -1));
        },
      }),
    [ar],
  );

  const last = i === slides.length;
  const s = slides[Math.min(i, slides.length - 1)];
  const shift = anim.interpolate({ inputRange: [0, 1], outputRange: [sc(28) * dir * (ar ? -1 : 1), 0] });
  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [sc(18), 0] });

  return (
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: insets.top + sc(10), paddingBottom: insets.bottom + sc(16) }} {...pan.panHandlers}>
      {/* progress: one bar per page, the current one lime */}
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12), paddingHorizontal: sc(20) }}>
        <View style={{ flex: 1, flexDirection: d.row, gap: sc(4) }}>
          {Array.from({ length: total }, (_, k) => (
            <Press key={k} onPress={() => go(k)} haptic={false} style={{ flex: 1, paddingVertical: sc(8) }} accessibilityLabel={`${k + 1} / ${total}`}>
              <View style={{ height: 3, borderRadius: 2, backgroundColor: k <= i ? LIME : FAINT, opacity: k < i ? 0.55 : 1 }} />
            </Press>
          ))}
        </View>
        {!last ? (
          <Press onPress={() => go(total - 1)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityLabel={L('skip')}>
            <Txt size={13} w={700} color={SOFT}>
              {L('skip')}
            </Txt>
          </Press>
        ) : (
          <View style={{ minHeight: 44 }} />
        )}
      </View>

      {/* the picture: the real screen this page talks about */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: sc(4) }}>
        <Glow color={LIME} opacity={0.16} style={{ position: 'absolute', left: -sc(40), right: -sc(40), top: 0, bottom: 0 }} />
        <Animated.View key={i} style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', opacity: anim, transform: [{ translateY: lift }] }}>
          {last ? (
            <View style={{ alignItems: 'center', gap: sc(18) }}>
              <Logo kind="mark" height={54} onDark />
              <View style={{ flexDirection: d.row, gap: sc(10) }}>
                {(['train', 'food', 'scale'] as const).map((ic, k) => (
                  <View key={ic} style={{ width: sc(64), height: sc(64), borderRadius: sc(20), alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(212,255,63,0.1)', borderWidth: 1, borderColor: 'rgba(212,255,63,0.35)' }}>
                    <Icon name={ic} size={sc(26)} color={LIME} />
                    <View style={{ position: 'absolute', top: -sc(6), right: -sc(6), width: sc(20), height: sc(20), borderRadius: 999, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt size={10} w={800} color={ON_LIME}>
                        {k + 1}
                      </Txt>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Phone src={IMG[s.img][ar ? 1 : 0]} />
          )}
        </Animated.View>
      </View>

      {/* the words */}
      <Animated.View key={`t${i}`} style={{ paddingHorizontal: sc(24), gap: sc(8), marginTop: sc(14), opacity: anim, transform: [{ translateX: shift }] }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6) }}>
          <View style={{ width: sc(22), height: sc(22), borderRadius: 999, backgroundColor: 'rgba(212,255,63,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={last ? 'check' : s.icon} size={sc(12)} color={LIME} />
          </View>
          <Txt size={11.5} w={800} color={LIME} style={{ letterSpacing: ar ? 0 : 0.6 }}>
            {last ? L('lastTag') : s.tag[ar ? 1 : 0].toUpperCase()}
          </Txt>
        </View>
        <Txt v="display" size={ar ? 28 : 32} color={OFFWHITE} style={{ lineHeight: sc(ar ? 28 : 32) * (ar ? 1.5 : 1.08), paddingTop: sc(2) }}>
          {last ? L('lastTitle') : s.title[ar ? 1 : 0]}
        </Txt>
        <Txt size={13.5} color={SOFT} style={{ lineHeight: sc(ar ? 23 : 20) }}>
          {last ? L('lastBody') : s.body[ar ? 1 : 0]}
        </Txt>
        {!last && s.where ? (
          <View style={{ flexDirection: d.row, alignSelf: d.alignStart, alignItems: 'center', gap: sc(6), marginTop: sc(2), paddingHorizontal: sc(10), paddingVertical: sc(6), borderRadius: 999, backgroundColor: 'rgba(243,244,239,0.07)' }}>
            <Txt size={11.5} color={SOFT}>
              {L('where')}
            </Txt>
            <Txt size={11.5} w={700} color={OFFWHITE}>
              {s.where[ar ? 1 : 0]}
            </Txt>
          </View>
        ) : null}
      </Animated.View>

      <View style={{ paddingHorizontal: sc(24), marginTop: sc(18), gap: sc(8) }}>
        {last ? (
          <>
            <Btn title={L('look')} onPress={() => finish('look')} />
            <Press onPress={() => finish('plans')} style={{ minHeight: 48, justifyContent: 'center' }} accessibilityLabel={L('plans')}>
              <Txt size={13.5} w={700} color={OFFWHITE} align="center">
                {L('plans')}
              </Txt>
            </Press>
          </>
        ) : (
          <Btn title={L('next')} onPress={() => go(i + 1)} />
        )}
      </View>
    </View>
  );
}

/** A real screenshot in a slim phone frame, sized to the space it has. */
function Phone({ src }: { src: ImageSourcePropType }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  // the screenshots are 452 x 988
  const ratio = 452 / 988;
  const h = Math.min(box.h * 0.96, (box.w * 0.62) / ratio);
  const w = h * ratio;
  return (
    <View style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {h > 0 ? (
        <View
          style={{
            width: w + sc(10),
            height: h + sc(10),
            padding: sc(5),
            borderRadius: sc(30),
            backgroundColor: '#0D1417',
            borderWidth: 1,
            borderColor: 'rgba(243,244,239,0.16)',
            shadowColor: '#000',
            shadowOpacity: 0.5,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 18 },
          }}
        >
          <Image source={src} style={{ width: w, height: h, borderRadius: sc(25) }} resizeMode="cover" />
        </View>
      ) : null}
    </View>
  );
}
