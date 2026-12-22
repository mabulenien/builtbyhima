// Hima's congratulations for a full day, in his own voice. English and Arabic written on their own (not translated).
// Arabic: simple Modern Standard Arabic for every Arab reader, Western digits; f = the form for a woman where it differs.
export type Line = { en: string; m: string; f?: string };

/** 100% of today's target. */
export const FULL: Line[] = [
  {
    en: "100% today. Workout, meals and water, all of it. I'm proud of you. This is how goals are reached, one complete day at a time.",
    m: '100% اليوم. التمرين والوجبات والماء، كل شيء. أنا فخور بك. هكذا تتحقق الأهداف، يومًا كاملًا بعد يوم.',
  },
  {
    en: "You hit every target today. That's not luck, that's a decision you made and kept. One more step toward your goal.",
    m: 'أنجزت كل أهدافك اليوم. هذا ليس حظًا، بل قرار اتخذته والتزمت به. خطوة أخرى نحو هدفك.',
  },
  {
    en: 'Full day ✓ Days like today are exactly what I build your plan for. Keep stacking them.',
    m: 'يوم كامل ✓ أيام كهذه هي بالضبط ما أبني خطتك من أجله. استمر في تكرارها.',
    f: 'يوم كامل ✓ أيام كهذه هي بالضبط ما أبني خطتك من أجله. استمري في تكرارها.',
  },
  {
    en: 'Everything done today. You are closer to your goal tonight than you were this morning. Rest well.',
    m: 'كل شيء أُنجز اليوم. أنت الليلة أقرب إلى هدفك مما كنت هذا الصباح. نم جيدًا.',
    f: 'كل شيء أُنجز اليوم. أنتِ الليلة أقرب إلى هدفك مما كنتِ هذا الصباح. نامي جيدًا.',
  },
  {
    en: '100%. I see the work. Keep this rhythm and the results will speak for you.',
    m: '100%. أرى مجهودك. حافظ على هذا الإيقاع وستتكلم النتائج عنك.',
    f: '100%. أرى مجهودك. حافظي على هذا الإيقاع وستتكلم النتائج عنكِ.',
  },
  {
    en: "That's a complete day. Not every day will look like this, and that's fine, but today you showed what you can do.",
    m: 'هذا يوم مكتمل. ليست كل الأيام ستكون هكذا، ولا بأس، لكنك اليوم أثبتّ ما تستطيع فعله.',
    f: 'هذا يوم مكتمل. ليست كل الأيام ستكون هكذا، ولا بأس، لكنكِ اليوم أثبتِّ ما تستطيعين فعله.',
  },
  {
    en: 'Workout done, food on point, water done. This is the version of you that reaches the goal.',
    m: 'التمرين تم، والأكل مضبوط، والماء اكتمل. هذه هي النسخة منك التي تصل إلى الهدف.',
  },
  {
    en: 'Great day. Consistency is the only secret, and you just showed it again.',
    m: 'يوم رائع. الاستمرار هو السرّ الوحيد، وقد أثبتّه اليوم مرة أخرى.',
    f: 'يوم رائع. الاستمرار هو السرّ الوحيد، وقد أثبتِّه اليوم مرة أخرى.',
  },
  {
    en: "Every box ticked today. A real step forward, and I'll see the difference at your next check-in.",
    m: 'كل المهام أُنجزت اليوم. خطوة حقيقية إلى الأمام، وسأرى الفرق في متابعتك القادمة.',
  },
  {
    en: 'You kept your word to yourself today. That is the hardest part of any plan, and you did it.',
    m: 'وفيت بوعدك لنفسك اليوم. هذا أصعب جزء في أي خطة، وقد فعلته.',
  },
  {
    en: "100% today. Remember this feeling on the harder days. You've proven you can.",
    m: '100% اليوم. تذكّر هذا الشعور في الأيام الأصعب، فقد أثبتّ أنك تستطيع.',
    f: '100% اليوم. تذكّري هذا الشعور في الأيام الأصعب، فقد أثبتِّ أنكِ تستطيعين.',
  },
  {
    en: "Complete day. Your body is changing even when you can't see it yet. Days like this are why.",
    m: 'يوم مكتمل. جسمك يتغيّر حتى لو لم ترَ ذلك بعد، وأيام كهذه هي السبب.',
    f: 'يوم مكتمل. جسمك يتغيّر حتى لو لم تري ذلك بعد، وأيام كهذه هي السبب.',
  },
  {
    en: "Well done today. Small complete days build the big result, and you're building it.",
    m: 'أحسنت اليوم. الأيام الصغيرة المكتملة تصنع النتيجة الكبيرة، وأنت تصنعها.',
    f: 'أحسنتِ اليوم. الأيام الصغيرة المكتملة تصنع النتيجة الكبيرة، وأنتِ تصنعينها.',
  },
  {
    en: "Today was a 100% day. Keep some of this energy for tomorrow, and let's do it again.",
    m: 'اليوم كان يومًا مكتملًا 100%. احتفظ بشيء من هذه الطاقة للغد، ولنكررها.',
    f: 'اليوم كان يومًا مكتملًا 100%. احتفظي بشيء من هذه الطاقة للغد، ولنكررها.',
  },
  {
    en: 'Everything done. This is discipline, and discipline beats motivation every time in the long run.',
    m: 'كل شيء أُنجز. هذا هو الانضباط، والانضباط يتفوّق على الحماس دائمًا على المدى الطويل.',
  },
  {
    en: "You did the full plan today. That's exactly what it takes, nothing extra and nothing missing.",
    m: 'نفّذت الخطة كاملة اليوم. هذا بالضبط ما يتطلبه الأمر، لا زيادة ولا نقصان.',
  },
  {
    en: 'Full marks today. Your goal just got a little closer, and you earned every bit of it.',
    m: 'علامة كاملة اليوم. هدفك أصبح أقرب قليلًا، وأنت تستحق ذلك بجدارة.',
    f: 'علامة كاملة اليوم. هدفك أصبح أقرب قليلًا، وأنتِ تستحقين ذلك بجدارة.',
  },
  {
    en: "100%. Many people talk about changing. You're actually doing it.",
    m: '100%. كثيرون يتحدثون عن التغيير، أما أنت فتفعله حقًا.',
    f: '100%. كثيرون يتحدثون عن التغيير، أما أنتِ فتفعلينه حقًا.',
  },
  {
    en: "A complete day, again. I want you to notice that you're becoming someone who finishes what they start.",
    m: 'يوم مكتمل من جديد. أريدك أن تلاحظ أنك أصبحت شخصًا يُكمل ما يبدؤه.',
    f: 'يوم مكتمل من جديد. أريدكِ أن تلاحظي أنكِ أصبحتِ شخصًا يُكمل ما يبدؤه.',
  },
  {
    en: "Great work today. Keep your protein high and sleep well tonight: that's how today's work turns into results.",
    m: 'عمل رائع اليوم. حافظ على البروتين ونم جيدًا الليلة، فهكذا يتحوّل مجهود اليوم إلى نتيجة.',
    f: 'عمل رائع اليوم. حافظي على البروتين ونامي جيدًا الليلة، فهكذا يتحوّل مجهود اليوم إلى نتيجة.',
  },
];

/** 90-99% of today's target, sent late in the day. */
export const ALMOST: Line[] = [
  {
    en: "Almost 100% today ({pct}%). That's a strong day. Tomorrow, let's close the last little gap.",
    m: 'قرابة 100% اليوم ({pct}%). يوم قوي. غدًا نُغلق الفجوة الصغيرة الأخيرة معًا.',
  },
  {
    en: '{pct}% today. Very close to a full day, and close is what results are built on.',
    m: '{pct}% اليوم. قريب جدًا من يوم كامل، والاقتراب المستمر هو ما تُبنى عليه النتائج.',
  },
  {
    en: "{pct}% of today's target. Great effort, and what's left is very little.",
    m: '{pct}% من هدف اليوم. مجهود رائع، وما بقي قليل جدًا.',
  },
  {
    en: "So close today ({pct}%). I'll take a day like this any time. Let's make tomorrow the full one.",
    m: 'اقتربت كثيرًا اليوم ({pct}%). يوم كهذا ممتاز. لنجعل الغد يومًا كاملًا.',
  },
  {
    en: '{pct}% today. You did the hard part. The last bit is the easy part.',
    m: '{pct}% اليوم. أنجزت الجزء الصعب، وما تبقّى هو الأسهل.',
  },
  {
    en: "{pct}% is a great day, not a missed one. I'm proud of the effort. You're one step closer to your goal.",
    m: '{pct}% يوم رائع وليس يومًا ناقصًا. فخور بمجهودك، وأنت خطوة أقرب إلى هدفك.',
    f: '{pct}% يوم رائع وليس يومًا ناقصًا. فخور بمجهودك، وأنتِ خطوة أقرب إلى هدفك.',
  },
  {
    en: 'Nearly everything done today ({pct}%). Consistency like this is what gets you there.',
    m: 'أنجزت تقريبًا كل شيء اليوم ({pct}%). هذا الاستمرار هو ما يوصلك إلى هدفك.',
  },
  {
    en: '{pct}% today. Great job. A small finish next time and it is a full day.',
    m: '{pct}% اليوم. عمل رائع. لمسة أخيرة في المرة القادمة ويصبح يومًا كاملًا.',
  },
];

/** The part still open on an "almost" day (the first one listed). */
export const MISSING: Record<'workout' | 'meals' | 'water', Line> = {
  workout: { en: 'Next workout, finish every set.', m: 'في التمرين القادم أكمل كل المجموعات.', f: 'في التمرين القادم أكملي كل المجموعات.' },
  meals: { en: 'Tomorrow, tick off every meal too.', m: 'غدًا التزم بكل وجباتك أيضًا.', f: 'غدًا التزمي بكل وجباتك أيضًا.' },
  water: { en: 'Tomorrow, finish your water too.', m: 'غدًا أكمل ماءك أيضًا.', f: 'غدًا أكملي ماءك أيضًا.' },
};

/** Counting with them: strong days this week (2 or more). */
export const COUNT: Line = { en: "That's {n} strong days this week.", m: 'هذا يومك القوي رقم {n} هذا الأسبوع.' };
