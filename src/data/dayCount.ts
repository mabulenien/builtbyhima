import { arCount } from '../i18n/arCount';

// Counted daily messages (owner, Dec 22):
//  * missed days: one message each morning while training is missed, counting the days (1, 2, 3 ... 7, then 10, 14, 21, 30),
//    each day a different step back (never miss twice, make it small, name the time, no guilt, comeback week, fresh start)
//  * back on track: the morning after a training day that ended a break, counting the training days back (1 ... 7)
//  * a full day: when today's ring reaches 100% (people coaching themselves; Hima's clients get a chat message from Hima)
// English and Arabic are written on their own (not translated). Arabic: simple Modern Standard Arabic, Western digits,
// a male and a female form wherever the reader is spoken to.

export type Sex = 'male' | 'female';
type Line = { en: string; m: string; f?: string };
type Out = { title: string; body: string };

const pick = (l: Line, lang: 'en' | 'ar', sex: Sex) => (lang === 'en' ? l.en : sex === 'female' ? (l.f ?? l.m) : l.m);

/** Missed days 1-7: a title and two bodies each (the second one is used on every other break). */
const MISSED: { title: Line; lines: Line[]; coach?: Line }[] = [
  {
    title: { en: 'Yesterday was a pause', m: 'الأمس كان استراحة' },
    lines: [
      {
        en: "One missed day changes nothing. Two in a row starts a new habit. Today's workout keeps it at one.",
        m: 'يوم واحد فائت لا يغيّر شيئًا، أما يومان متتاليان فبداية عادة جديدة. تمرين اليوم يُبقيها يومًا واحدًا.',
      },
      {
        en: "No guilt and no catching up. Just today's plan, as written. That's how people who succeed come back.",
        m: 'لا شعور بالذنب، ولا محاولة لتعويض ما فات. خطة اليوم كما هي فقط. هكذا يعود من ينجحون.',
      },
    ],
  },
  {
    title: { en: '2 days · today is the turn', m: 'يومان · اليوم نقطة التحوّل' },
    lines: [
      {
        en: 'Two days off. The longer the pause, the heavier the first step feels, so make it small: 15 minutes, then decide.',
        m: 'يومان بلا تمرين. كلما طالت الاستراحة ثقلت الخطوة الأولى، فاجعلها صغيرة: 15 دقيقة فقط، ثم قرّر.',
        f: 'يومان بلا تمرين. كلما طالت الاستراحة ثقلت الخطوة الأولى، فاجعليها صغيرة: 15 دقيقة فقط، ثم قرّري.',
      },
      {
        en: "Pick the exact time you'll train today, right now. People who name the time show up far more often than people who wait for the mood.",
        m: 'حدّد الآن الساعة التي ستتمرّن فيها اليوم. من يحدّد الوقت مسبقًا يلتزم أكثر بكثير ممن ينتظر المزاج المناسب.',
        f: 'حدّدي الآن الساعة التي ستتمرّنين فيها اليوم. من يحدّد الوقت مسبقًا يلتزم أكثر بكثير ممن ينتظر المزاج المناسب.',
      },
    ],
  },
  {
    title: { en: 'Day 3 · the restart day', m: 'اليوم الثالث · يوم العودة' },
    lines: [
      {
        en: 'Three days. Your strength is all still there: real losses take weeks, not days. Come back today and you lose nothing.',
        m: 'ثلاثة أيام. قوتك ما زالت كما هي، فالتراجع الحقيقي يحتاج أسابيع لا أيامًا. عُد اليوم ولن تخسر شيئًا.',
        f: 'ثلاثة أيام. قوتك ما زالت كما هي، فالتراجع الحقيقي يحتاج أسابيع لا أيامًا. عودي اليوم ولن تخسري شيئًا.',
      },
      {
        en: "Don't wait for motivation. It shows up after you start, not before. Shoes on, first exercise, then see how you feel.",
        m: 'لا تنتظر الحماس، فهو يأتي بعد أن تبدأ لا قبل ذلك. ارتدِ حذاءك، ابدأ أول تمرين، ثم انظر كيف تشعر.',
        f: 'لا تنتظري الحماس، فهو يأتي بعد أن تبدئي لا قبل ذلك. ارتدي حذاءك، ابدئي أول تمرين، ثم انظري كيف تشعرين.',
      },
    ],
  },
  {
    title: { en: '4 days · what got in the way?', m: '4 أيام · ما الذي أوقفك؟' },
    lines: [
      {
        en: 'Four days is a signal, not a failure. Name what got in the way (time, energy or mood) and plan around that one thing today.',
        m: 'أربعة أيام إشارة لا فشل. سمِّ ما أوقفك: الوقت أم الطاقة أم المزاج؟ ثم خطّط اليوم لتتجاوز هذا الشيء وحده.',
        f: 'أربعة أيام إشارة لا فشل. سمّي ما أوقفك: الوقت أم الطاقة أم المزاج؟ ثم خطّطي اليوم لتتجاوزي هذا الشيء وحده.',
      },
      {
        en: 'Be kind to yourself today. People who forgive a slip get back on track faster than people who punish themselves for it.',
        m: 'كن لطيفًا مع نفسك اليوم. من يسامح نفسه على التعثّر يعود أسرع ممن يعاقب نفسه عليه.',
        f: 'كوني لطيفة مع نفسك اليوم. من يسامح نفسه على التعثّر يعود أسرع ممن يعاقب نفسه عليه.',
      },
    ],
    coach: {
      en: 'Four days is a signal, not a failure. Tell Hima in the chat what got in the way, and your plan can be shaped around your week.',
      m: 'أربعة أيام إشارة لا فشل. أخبر هيما في المحادثة بما أوقفك، ويمكن تعديل خطتك لتناسب أسبوعك.',
      f: 'أربعة أيام إشارة لا فشل. أخبري هيما في المحادثة بما أوقفك، ويمكن تعديل خطتك لتناسب أسبوعك.',
    },
  },
  {
    title: { en: '5 days · come back lighter', m: '5 أيام · عودة أخف' },
    lines: [
      {
        en: "Five days away. You don't need a perfect week, you need one workout. One today, and the whole week changes direction.",
        m: 'خمسة أيام بعيدًا. لا تحتاج أسبوعًا مثاليًا، تحتاج تمرينًا واحدًا. تمرين واحد اليوم يغيّر اتجاه الأسبوع كله.',
        f: 'خمسة أيام بعيدًا. لا تحتاجين أسبوعًا مثاليًا، تحتاجين تمرينًا واحدًا. تمرين واحد اليوم يغيّر اتجاه الأسبوع كله.',
      },
      {
        en: 'Five days away. Come back lighter: same plan, a little less weight this week, no pressure. Starting is the whole job today.',
        m: 'خمسة أيام بعيدًا. عُد بخفة: الخطة نفسها، ووزن أقل قليلًا هذا الأسبوع، بلا ضغط. البداية هي كل المطلوب اليوم.',
        f: 'خمسة أيام بعيدًا. عودي بخفة: الخطة نفسها، ووزن أقل قليلًا هذا الأسبوع، بلا ضغط. البداية هي كل المطلوب اليوم.',
      },
    ],
  },
  {
    title: { en: '6 days · one step', m: '6 أيام · خطوة واحدة' },
    lines: [
      {
        en: 'Six days. Forget the whole plan for a moment and do the first exercise only. If you want more after it, keep going.',
        m: 'ستة أيام. انسَ الخطة كاملة للحظة، ونفّذ التمرين الأول فقط. إن أردت المزيد بعده فأكمل.',
        f: 'ستة أيام. انسي الخطة كاملة للحظة، ونفّذي التمرين الأول فقط. إن أردتِ المزيد بعده فأكملي.',
      },
      {
        en: 'Think of yourself two weeks ago, training and proud of it. That version of you is one session away.',
        m: 'تذكّر نفسك قبل أسبوعين، تتمرّن وتفخر بذلك. تلك النسخة منك على بُعد تمرين واحد فقط.',
        f: 'تذكّري نفسك قبل أسبوعين، تتمرّنين وتفخرين بذلك. تلك النسخة منك على بُعد تمرين واحد فقط.',
      },
    ],
  },
  {
    title: { en: 'One week · fresh start', m: 'أسبوع كامل · بداية جديدة' },
    lines: [
      {
        en: 'A full week. A new week is the easiest time to restart, so use this one: today is Day 1 again, and Day 1 is a good day.',
        m: 'أسبوع كامل. بداية الأسبوع أسهل وقت للعودة، فاستغلّه: اليوم هو اليوم الأول من جديد، واليوم الأول يوم جميل.',
        f: 'أسبوع كامل. بداية الأسبوع أسهل وقت للعودة، فاستغلّيه: اليوم هو اليوم الأول من جديد، واليوم الأول يوم جميل.',
      },
      {
        en: "Seven days won't undo months of work. Thirty might. Today decides which story this becomes.",
        m: 'سبعة أيام لا تمحو شهورًا من العمل، أما ثلاثون فقد تفعل. اليوم يحدّد أيّ القصتين ستكون.',
      },
    ],
    coach: {
      en: "A full week. Hima would rather hear from you than guess. Send one line in the chat today and let's restart together.",
      m: 'أسبوع كامل. هيما يفضّل أن يسمع منك على أن يخمّن. أرسل سطرًا واحدًا في المحادثة اليوم، ولنبدأ من جديد معًا.',
      f: 'أسبوع كامل. هيما يفضّل أن يسمع منك على أن يخمّن. أرسلي سطرًا واحدًا في المحادثة اليوم، ولنبدأ من جديد معًا.',
    },
  },
];

/** After the first week: these days only, then nothing more (a long break isn't helped by a push every morning). */
export const LATER_DAYS = [10, 14, 21, 30];
const LATER: Line[] = [
  {
    en: 'Your plan is still here, just as you left it. Open it, train for 20 minutes, and let that be enough for today.',
    m: 'خطتك ما زالت هنا كما تركتها. افتحها، تمرّن 20 دقيقة، واجعل ذلك كافيًا لليوم.',
    f: 'خطتك ما زالت هنا كما تركتِها. افتحيها، تمرّني 20 دقيقة، واجعلي ذلك كافيًا لليوم.',
  },
  {
    en: 'Coming back is always harder in your head than in the workout itself. The first ten minutes are the whole fight.',
    m: 'العودة في رأسك أصعب دائمًا منها في التمرين نفسه. الدقائق العشر الأولى هي المعركة كلها.',
  },
  {
    en: 'Nobody is keeping score but you. Start again today, quietly, and let the results do the talking.',
    m: 'لا أحد يحاسبك إلا نفسك. ابدأ من جديد اليوم بهدوء، ودع النتائج تتكلّم.',
    f: 'لا أحد يحاسبك إلا نفسك. ابدئي من جديد اليوم بهدوء، ودعي النتائج تتكلّم.',
  },
  {
    en: "It's never too late to come back. It only gets too late if you keep waiting for the right day. This is the right day.",
    m: 'لا يفوت الأوان أبدًا على العودة، إلا إذا بقيت تنتظر اليوم المناسب. اليوم هو اليوم المناسب.',
    f: 'لا يفوت الأوان أبدًا على العودة، إلا إذا بقيتِ تنتظرين اليوم المناسب. اليوم هو اليوم المناسب.',
  },
];

/** Whether a missed-day count gets a message that morning. */
export const missedHasMessage = (n: number) => (n >= 1 && n <= 7) || LATER_DAYS.includes(n);

/** The morning message for the n-th missed training day. `turn` picks the variant (it changes with every break). */
export function missedMessage(n: number, lang: 'en' | 'ar', sex: Sex, coached: boolean, turn: number): Out | null {
  if (!missedHasMessage(n)) return null;
  if (n <= 7) {
    const d = MISSED[n - 1];
    const line = coached && d.coach && turn % 2 === 1 ? d.coach : d.lines[turn % d.lines.length];
    return { title: pick(d.title, lang, sex), body: pick(line, lang, sex) };
  }
  const title =
    lang === 'en'
      ? `${n} days away`
      : `${arCount(n, { one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', hundred: '{n} يوم' })} بعيدًا عن التمرين`;
  return { title, body: pick(LATER[(LATER_DAYS.indexOf(n) + turn) % LATER.length], lang, sex) };
}

/** Back on track: the morning after the n-th training day since a break. A single missed day gets only the first one. */
const BACK: Line[] = [
  {
    en: 'Day 1 back is the hardest one, and it\'s done. Day 2 makes it real.',
    m: 'اليوم الأول من العودة هو الأصعب، وقد أنجزته. اليوم الثاني يجعلها حقيقية.',
  },
  {
    en: 'Two training days back in a row. The habit is waking up. The next one makes three.',
    m: 'يوما تمرين متتاليان منذ عودتك. العادة بدأت تستيقظ، والتمرين القادم يجعلها ثلاثة.',
  },
  {
    en: 'Three days back. This is where most people stop counting and simply keep going.',
    m: 'ثلاثة أيام من العودة. هنا يتوقف أغلب الناس عن العدّ ويواصلون ببساطة. واصل.',
    f: 'ثلاثة أيام من العودة. هنا يتوقف أغلب الناس عن العدّ ويواصلون ببساطة. واصلي.',
  },
  {
    en: 'Four days back. Notice how much easier starting feels now than it did a week ago.',
    m: 'أربعة أيام من العودة. لاحظ كم أصبح البدء أسهل الآن مما كان قبل أسبوع.',
    f: 'أربعة أيام من العودة. لاحظي كم أصبح البدء أسهل الآن مما كان قبل أسبوع.',
  },
  {
    en: "Five days back. You're not getting back on track anymore. You are on track.",
    m: 'خمسة أيام من العودة. أنت لم تعد في طريق العودة، أنت على المسار فعلًا.',
    f: 'خمسة أيام من العودة. أنتِ لم تعودي في طريق العودة، أنتِ على المسار فعلًا.',
  },
  {
    en: "Six days back. One more and it's a full week. Finish it.",
    m: 'ستة أيام من العودة. يوم واحد بعد ويكتمل الأسبوع. أكمله.',
    f: 'ستة أيام من العودة. يوم واحد بعد ويكتمل الأسبوع. أكمليه.',
  },
  {
    en: 'A full week back on track. The comeback is done. From here on, it is simply your routine.',
    m: 'أسبوع كامل على المسار. اكتملت العودة، ومن هنا هو روتينك المعتاد فقط.',
  },
];
const ONE_MISS: Line = {
  en: "You didn't miss twice. That's the whole skill. Keep today's plan going.",
  m: 'لم تفوّت مرتين، وهذه هي المهارة كلها. واصل خطة اليوم.',
  f: 'لم تفوّتي مرتين، وهذه هي المهارة كلها. واصلي خطة اليوم.',
};

/** n = training days since the break (1-7), gap = training days missed before it. */
export function backMessage(n: number, gap: number, lang: 'en' | 'ar', sex: Sex): Out | null {
  if (gap < 1 || n < 1 || n > 7 || (gap === 1 && n > 1)) return null;
  const title =
    gap === 1
      ? lang === 'en'
        ? 'Back on track ✓'
        : 'عدت إلى المسار ✓'
      : lang === 'en'
        ? `Day ${n} back on track`
        : `اليوم ${n} من العودة`;
  return { title, body: pick(gap === 1 ? ONE_MISS : BACK[n - 1], lang, sex) };
}

/** A full day (100% of today's ring), for people coaching themselves. Different every time (walks the list). */
const FULL: Line[] = [
  {
    en: 'Workout, meals and water: all done. Days like this are what actually move the scale and the mirror.',
    m: 'التمرين والوجبات والماء، كلها أُنجزت. أيام كهذه هي ما يحرّك الميزان والمرآة فعلًا.',
  },
  {
    en: "Every target hit today. You kept a promise to yourself, and that's how self-trust is built.",
    m: 'أنجزت كل أهداف اليوم، ووفيت بوعدك لنفسك. هكذا تُبنى الثقة بالنفس.',
  },
  {
    en: '100%. Not perfect, just complete. Do this on most days and the result takes care of itself.',
    m: '100%. ليس كمالًا، بل التزامًا كاملًا. كرّر هذا في أغلب الأيام وستأتي النتيجة وحدها.',
    f: '100%. ليس كمالًا، بل التزامًا كاملًا. كرّري هذا في أغلب الأيام وستأتي النتيجة وحدها.',
  },
  {
    en: 'Full day done. Take a second to notice how this feels, and remember it tomorrow.',
    m: 'يوم كامل أُنجز. خذ لحظة لتشعر بهذا الإحساس، وتذكّره غدًا.',
    f: 'يوم كامل أُنجز. خذي لحظة لتشعري بهذا الإحساس، وتذكّريه غدًا.',
  },
  {
    en: 'A real step closer to your goal today. Small complete days add up to big changes.',
    m: 'خطوة حقيقية نحو هدفك اليوم. الأيام الصغيرة المكتملة تصنع التغيير الكبير.',
  },
  {
    en: 'Everything ticked. This is the kind of day your future self will thank you for.',
    m: 'كل شيء مُنجز. هذا هو اليوم الذي ستشكرك عليه نسختك القادمة.',
  },
  {
    en: "You did what you said you'd do. Rest well tonight, you earned it.",
    m: 'فعلت ما قلت إنك ستفعله. نم جيدًا الليلة، فقد استحققت ذلك.',
    f: 'فعلتِ ما قلتِ إنكِ ستفعلينه. نامي جيدًا الليلة، فقد استحققتِ ذلك.',
  },
  {
    en: 'Complete day. Consistency like this beats any perfect plan.',
    m: 'يوم مكتمل. الاستمرار بهذا الشكل يتفوّق على أي خطة مثالية.',
  },
  {
    en: "100% of today's target. Proof that you can. Now it's only about repeating it.",
    m: '100% من هدف اليوم. دليل على أنك تستطيع، والباقي مجرد تكرار.',
    f: '100% من هدف اليوم. دليل على أنكِ تستطيعين، والباقي مجرد تكرار.',
  },
  {
    en: 'Training, food and water all on point. Your body noticed, even if the mirror needs a few more weeks.',
    m: 'التمرين والأكل والماء، كلها في مكانها. جسمك لاحظ ذلك، حتى لو احتاجت المرآة بضعة أسابيع أخرى.',
  },
];

/** run = full days in a row, ending today; k = how many full-day messages were shown before (picks the next line). */
export function fullDayMessage(run: number, k: number, lang: 'en' | 'ar', sex: Sex): Out {
  const title =
    run <= 1
      ? lang === 'en'
        ? '100% today ✓'
        : '100% اليوم ✓'
      : lang === 'en'
        ? `${run} full days in a row ✓`
        : `${arCount(run, { one: 'يوم كامل', two: 'يومان كاملان متتاليان', few: '{n} أيام كاملة متتالية', many: '{n} يومًا كاملًا متتاليًا', hundred: '{n} يوم كامل متتالٍ' })} ✓`;
  return { title, body: pick(FULL[k % FULL.length], lang, sex) };
}

/** Full days in a row ending today (dates as YYYY-MM-DD). */
export function fullRun(days: string[], today: Date): number {
  const have = new Set(days);
  let run = 0;
  for (let k = 0; k < 400; k++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - k);
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!have.has(s)) break;
    run++;
  }
  return run;
}
