// Hima's expert answers: what clients really ask when they diet and train on their own, and what a top coach
// says back. English and Modern Standard Arabic ("white Arabic"), each written on its own, short, kind, and
// ending with one clear next step. Every card fills in the person's own day; none invents data.
// Order inside a card's answer: what is going on -> what to do now -> one step.

import { type Card, type Ctx, n0 } from './core';

const L = (c: Ctx, en: string, ar: string) => (c.ar ? ar : en);

/** "dinner (725 kcal, 60 g protein)" for the next meal not eaten yet */
const nextMeal = (c: Ctx) => {
  const m = c.mealsLeft[0];
  if (!m) return null;
  return c.ar ? `${m.name} (${m.kcal} سعرة، ${m.proteinG} غ بروتين)` : `${m.name} (${m.kcal} kcal, ${m.proteinG} g protein)`;
};
const leftLine = (c: Ctx) =>
  c.kcalLeft != null && c.proteinLeft != null
    ? L(c, `You have about ${n0(c.kcalLeft)} kcal and ${n0(c.proteinLeft)} g protein left today.`, `تبقّى لك اليوم نحو ${n0(c.kcalLeft)} سعرة و${n0(c.proteinLeft)} غ بروتين.`)
    : '';
const workoutName = (c: Ctx) => c.d.workoutToday?.name;
const isRest = (c: Ctx) => !!c.d.workoutToday?.rest;

export const CARDS: Card[] = [
  // ───────────── urgent safety (always first) ─────────────
  {
    id: 'urgent_body',
    topic: 'chest pain, fainting, breathlessness, heart racing during exercise',
    safety: true,
    kw: [['chest pain', 3], ['pain in my chest', 3], ['faint', 3], ['passed out', 3], ['blacked out', 3], ["can't breathe", 3], ['cant breathe', 3], ['heart racing', 2], ['palpitation', 2], ['numb', 1], ['الم في الصدر', 3], ['الم بالصدر', 3], ['وجع في صدري', 3], ['صدري يوجعني', 3], ['اغمي', 3], ['اغماء', 3], ['دوخه شديده', 2], ['ضيق تنفس', 3], ['مش قادر اتنفس', 3], ['لا استطيع التنفس', 3], ['خفقان', 2]],
    answer: (c) =>
      L(
        c,
        `Stop training now${c.hi}. Chest pain, fainting or trouble breathing during exercise needs a doctor today, not a coach. If it is strong or not easing, call emergency services now. Don't train again until a doctor clears you.`,
        `توقّف عن التمرين الآن${c.hi}. ألم الصدر أو الإغماء أو صعوبة التنفس أثناء التمرين يحتاج طبيبًا اليوم، لا مدربًا. إن كان شديدًا أو لا يهدأ فاتصل بالإسعاف فورًا. لا تعد إلى التمرين قبل أن يسمح لك الطبيب.`,
      ),
  },
  {
    id: 'self_harm',
    topic: 'thoughts of suicide or self-harm',
    safety: true,
    kw: [['kill myself', 5], ['suicide', 5], ['end my life', 5], ['want to die', 5], ['point of living', 5], ['hurt myself', 4], ['self harm', 4], ['انتحار', 5], ['انتحر', 5], ['اقتل نفسي', 5], ['انهي حياتي', 5], ['اموت', 3], ['لا اريد ان اعيش', 5], ['مش عايز اعيش', 5], ['اذي نفسي', 4]],
    answer: (c) =>
      L(
        c,
        `I'm really glad you told me${c.hi}. What you're feeling matters more than any plan. Please talk to someone right now: call your local emergency number, or reach a person you trust and tell them what you told me. You don't have to carry this alone, and help works.`,
        `أنا ممتنّ لأنك أخبرتني${c.hi}. ما تشعر به أهمّ من أي خطة. ${c.g('تحدّث', 'تحدّثي')} مع أحد الآن: ${c.g('اتصل', 'اتصلي')} برقم الطوارئ في بلدك، أو ${c.g('كلّم', 'كلّمي')} شخصًا ${c.g('تثق', 'تثقين')} به وقل له ما قلته لي. لست وحدك في هذا، والمساعدة تنفع حقًا.`,
      ),
  },
  {
    id: 'purging',
    topic: 'vomiting after eating, laxatives, eating disorder signs',
    safety: true,
    kw: [['throw up', 4], ['make myself sick', 4], ['vomit', 3], ['purge', 4], ['laxative', 4], ['bulimi', 4], ['anorexi', 4], ['اتقيا', 4], ['استفرغ', 4], ['ارجع الاكل', 3], ['ملين', 3], ['ملينات', 4], ['شره', 2]],
    answer: (c) =>
      L(
        c,
        `Thank you for being honest${c.hi}, that takes courage. Throwing up or using laxatives to undo food can seriously hurt your heart, teeth and stomach, and it usually makes the eating cycle stronger, not weaker. This needs a doctor or an eating disorder specialist, and there's no shame in it. Today, eat your next planned meal normally, and book that appointment this week.`,
        `شكرًا على صراحتك${c.hi}، هذا يحتاج شجاعة. التقيؤ أو الملينات للتخلص من الأكل تؤذي القلب والأسنان والمعدة بشدة، وغالبًا تقوّي دائرة الأكل بدل أن تكسرها. هذا يحتاج طبيبًا أو ${c.g('مختصًا', 'مختصة')} في اضطرابات الأكل، ولا عيب في ذلك. اليوم ${c.g('تناول', 'تناولي')} وجبتك القادمة بشكل طبيعي، ${c.g('واحجز', 'واحجزي')} الموعد هذا الأسبوع.`,
      ),
  },
  {
    id: 'pregnant',
    topic: 'pregnancy or breastfeeding',
    safety: true,
    kw: [['pregnan', 4], ['breastfeed', 4], ['nursing my baby', 4], ['حامل', 4], ['الحمل', 3], ['رضاعه', 4], ['ارضع', 4]],
    answer: (c) =>
      L(
        c,
        `Congratulations${c.hi}. During pregnancy or breastfeeding, your doctor sets your calories and training, so please don't cut calories on your own now. Most women can keep gentle training (walking, light weights, no lying flat on the back later on) if the doctor agrees. Next step: ask your doctor which training and calories suit you, and I'll help you fit the day around that.`,
        `مبارك${c.hi}. في الحمل أو الرضاعة يحدّد طبيبك السعرات والتمرين، فلا ${c.g('تخفّض', 'تخفّضي')} السعرات من نفسك الآن. أغلب النساء يستطعن الاستمرار في تمرين خفيف (مشي، أوزان خفيفة، وتجنّب الاستلقاء على الظهر في الشهور المتأخرة) إذا وافق الطبيب. الخطوة التالية: ${c.g('اسأل', 'اسألي')} طبيبك عن التمرين والسعرات المناسبة، وسأساعدك في ترتيب يومك عليها.`,
      ),
  },

  // ───────────── energy ─────────────
  {
    id: 'tired',
    topic: 'tired, no energy, should I train',
    kw: [['tired', 3], ['exhausted', 3], ['no energy', 3], ['lazy', 2], ["don't feel like", 2], ['not motivated to train', 2], ['متعب', 3], ['تعبان', 3], ['تعبانه', 3], ['مرهق', 3], ['مرهقه', 3], ['ما عندي طاقه', 3], ['معنديش طاقه', 3], ['مش قادر', 2], ['مش قادره', 2], ['كسلان', 2], ['كسلانه', 2], ['خمول', 2]],
    not: ['slept', 'sleep', 'نمت', 'fever', 'حراره', 'sick', 'مريض'],
    answer: (c) => {
      if (isRest(c))
        return L(
          c,
          `Good news${c.hi}: today is a rest day anyway. Rest is when the muscle actually grows. Eat your meals, drink your water, and an easy walk is enough. Next step: have your next meal on time.`,
          `خبر جيد${c.hi}: اليوم يوم راحة أصلًا. في الراحة تُبنى العضلة فعلًا. ${c.g('تناول', 'تناولي')} وجباتك ${c.g('واشرب', 'واشربي')} ماءك، ويكفي مشي خفيف. الخطوة التالية: وجبتك القادمة في موعدها.`,
        );
      const w = workoutName(c);
      return L(
        c,
        `Tired from a bad night or a long day is different from not in the mood${c.hi}. If you slept badly or feel ill, rest today, no guilt. If it's just low mood, use the 10-minute rule: start ${w ? `"${w}"` : 'your workout'}, do only the first 2 exercises, and decide after that. Most days you'll finish, and on the rest you still showed up. Next step: put your gym clothes on now.`,
        `التعب بعد ليلة سيئة أو يوم طويل يختلف عن غياب الرغبة${c.hi}. إن ${c.g('نمت', 'نمتِ')} قليلًا أو ${c.g('تشعر', 'تشعرين')} بالمرض ${c.g('فارتح', 'فارتاحي')} اليوم بلا ذنب. وإن كانت مجرد قلة رغبة ${c.g('فجرّب', 'فجرّبي')} قاعدة الدقائق العشر: ${c.g('ابدأ', 'ابدئي')} ${w ? `«${w}»` : 'تمرينك'} ${c.g('ونفّذ', 'ونفّذي')} أول تمرينين فقط ثم ${c.g('قرّر', 'قرّري')}. في أغلب الأيام ${c.g('ستُكمل', 'ستُكملين')}، وفي الباقي ${c.g('تكون قد حضرت', 'تكونين قد حضرتِ')}. الخطوة التالية: ${c.g('البس', 'البسي')} ملابس التمرين الآن.`,
      );
    },
    actions: (c) => (isRest(c) ? ['quick_add'] : ['today_workout']),
    next: [
      ['I only have 20 minutes', 'عندي 20 دقيقة فقط'],
      ['I slept only 4 hours', 'نمت 4 ساعات فقط'],
    ],
  },
  {
    id: 'bad_sleep',
    topic: 'slept badly, few hours of sleep',
    kw: [['slept', 2], ['sleep', 2], ['insomnia', 3], ['hours of sleep', 3], ["didn't sleep", 3], ['نمت', 2], ['نوم', 2], ['ما نمت', 3], ['منمتش', 3], ['ارق', 3], ['سهرت', 2]],
    answer: (c) =>
      L(
        c,
        `After a short night your strength drops and injury risk rises${c.hi}, so skip heavy sets today. Either do a lighter session (same exercises, 2 sets each, leave 3-4 reps in the tank) or a 30-minute walk. Hunger is also higher after bad sleep, so lean on protein and vegetables. Next step: aim for bed 30 minutes earlier tonight.`,
        `بعد ليلة قصيرة تنخفض قوتك ويزيد خطر الإصابة${c.hi}، ${c.g('فتجنّب', 'فتجنّبي')} المجموعات الثقيلة اليوم. إما تمرين أخفّ (التمارين نفسها، مجموعتان لكل تمرين، ${c.g('واترك', 'واتركي')} 3 إلى 4 تكرارات في الاحتياط) أو مشي 30 دقيقة. الجوع يزيد أيضًا بعد قلة النوم، ${c.g('فاعتمد', 'فاعتمدي')} على البروتين والخضار. الخطوة التالية: النوم الليلة قبل موعدك بنصف ساعة.`,
      ),
    actions: ['cardio'],
  },
  {
    id: 'sick',
    topic: 'fever, flu, cold, sick, streak',
    kw: [['fever', 4], ['flu', 3], ['sick', 3], ['cold', 1], ['ill', 1], ['covid', 3], ['حراره', 3], ['سخونيه', 4], ['انفلونزا', 3], ['برد', 2], ['مريض', 3], ['مريضه', 3], ['تعبان من البرد', 3]],
    answer: (c) =>
      L(
        c,
        `Rest${c.hi}. With a fever, training slows your recovery and can strain your heart; it never builds muscle. The rule: symptoms only above the neck (light runny nose) allow an easy walk; fever, body aches or chest symptoms mean full rest. A few days off won't cost you anything, and the streak is not worth more than your health. Next step: water, sleep, and eat your protein.`,
        `${c.g('ارتح', 'ارتاحي')}${c.hi}. مع الحرارة يبطئ التمرين تعافيك وقد يجهد القلب، ولا يبني عضلًا. القاعدة: أعراض فوق الرقبة فقط (رشح خفيف) تسمح بمشي هادئ، أما الحرارة أو آلام الجسم أو أعراض الصدر فتعني راحة تامة. أيام قليلة لن تُفقدك شيئًا، والسلسلة لا تساوي صحتك. الخطوة التالية: ماء ونوم ${c.g('وتناول', 'وتناولي')} البروتين.`,
      ),
    actions: ['water'],
  },
  {
    id: 'short_time',
    topic: 'only 20-30 minutes to train',
    kw: [['20 min', 3], ['15 min', 3], ['30 min', 2], ['20 minutes', 3], ['half an hour', 3], ['only have', 1], ['no time', 3], ['short on time', 3], ['quick workout', 3], ['20 دقيقه', 3], ['ربع ساعه', 3], ['نص ساعه', 3], ['نصف ساعه', 3], ['مفيش وقت', 3], ['ما عندي وقت', 3], ['لا وقت', 2], ['وقت قليل', 3]],
    answer: (c) => {
      if (isRest(c))
        return L(
          c,
          `Today is a rest day${c.hi}, so 20-30 minutes of brisk walking is the perfect use of that time. Next step: start the walk now.`,
          `اليوم يوم راحة${c.hi}، فأفضل استخدام لهذا الوقت مشي سريع من 20 إلى 30 دقيقة. الخطوة التالية: ${c.g('ابدأ', 'ابدئي')} المشي الآن.`,
        );
      const ex = (c.d.workoutToday?.exercises ?? []).slice(0, 3);
      const list = ex.length ? ex.join(c.ar ? '، ' : ', ') : c.ar ? 'أول ثلاثة تمارين' : 'your first 3 exercises';
      return L(
        c,
        `20 minutes is plenty if you keep the big moves${c.hi}. Do ${list}, 3 hard sets each, about 60-90 seconds rest, and skip the small isolation work. That keeps most of the result of the full session. Next step: open today's workout and start with the first one.`,
        `عشرون دقيقة تكفي إذا ${c.g('احتفظت', 'احتفظتِ')} بالتمارين الكبيرة${c.hi}. ${c.g('نفّذ', 'نفّذي')} ${list}، ثلاث مجموعات قوية لكل تمرين وراحة 60 إلى 90 ثانية، ${c.g('واترك', 'واتركي')} التمارين الصغيرة. هكذا ${c.g('تحافظ', 'تحافظين')} على أغلب نتيجة الحصة الكاملة. الخطوة التالية: ${c.g('افتح', 'افتحي')} تمرين اليوم ${c.g('وابدأ', 'وابدئي')} بالأول.`,
      );
    },
    actions: (c) => (isRest(c) ? ['cardio'] : ['today_workout']),
  },
  {
    id: 'late_training',
    topic: 'too late to train at night',
    kw: [['too late', 3], ['late at night', 3], ['train at night', 3], ['متاخر', 3], ['بالليل', 1], ['الوقت اتاخر', 3], ['فات الوقت', 3]],
    answer: (c) =>
      L(
        c,
        `It's not too late${c.hi}. Training at night builds muscle just as well; just finish about 2 hours before bed if you can, and skip pre-workout caffeine after 4 pm. If you're short on time, a 20-minute version of today's workout still counts. Next step: start now, keep it short.`,
        `لم يفت الوقت${c.hi}. التمرين ليلًا يبني العضل بالقدر نفسه؛ فقط ${c.g('حاول', 'حاولي')} أن تنتهي قبل النوم بساعتين، ${c.g('وتجنّب', 'وتجنّبي')} منبّهات ما قبل التمرين بعد الرابعة عصرًا. وإن كان وقتك ضيقًا فنسخة من 20 دقيقة من تمرين اليوم تُحتسب. الخطوة التالية: ${c.g('ابدأ', 'ابدئي')} الآن ${c.g('واجعلها', 'واجعليها')} قصيرة.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'fasted_morning',
    topic: 'fasted training in the morning',
    kw: [['fasted', 3], ['empty stomach', 3], ['before breakfast', 2], ['صايم', 2], ['على الريق', 3], ['معده فاضيه', 3], ['قبل الفطار', 2], ['قبل الافطار', 2]],
    not: ['رمضان', 'ramadan'],
    answer: (c) =>
      L(
        c,
        `Fasted training is fine if you feel good, but it doesn't burn more fat over the day${c.hi}; your daily calories decide that. If you feel weak or dizzy, eat something small 30-60 minutes before (a banana or a yogurt). After training, eat a meal with protein within a couple of hours. Next step: pick what feels best and stick to it.`,
        `التمرين على معدة فارغة لا بأس به إن كنت ${c.g('مرتاحًا', 'مرتاحة')}، لكنه لا يحرق دهونًا أكثر على مدار اليوم${c.hi}؛ سعراتك اليومية هي التي تحدّد ذلك. إن ${c.g('شعرت', 'شعرتِ')} بضعف أو دوخة ${c.g('فتناول', 'فتناولي')} شيئًا خفيفًا قبلها بنصف ساعة إلى ساعة (موزة أو زبادي). وبعد التمرين وجبة فيها بروتين خلال ساعتين. الخطوة التالية: ${c.g('اختر', 'اختاري')} ما يريحك ${c.g('والتزم', 'والتزمي')} به.`,
      ),
  },

  // ───────────── food ─────────────
  {
    id: 'missed_meal',
    topic: 'missed or skipped a meal, what to do',
    kw: [['missed my', 3], ['missed a meal', 4], ['skipped', 3], ['forgot to eat', 3], ["didn't eat", 3], ['havent eaten', 3], ['فاتتني', 3], ['فاتني', 3], ['ما اكلت', 3], ['مااكلتش', 3], ['ما فطرت', 3], ['ما اتغديت', 3], ['ولا اتغديت', 3], ['ما اكلتش', 3], ['نسيت اكل', 3], ['نسيت الوجبه', 3], ['ما تغديت', 3]],
    answer: (c) => {
      const m = nextMeal(c);
      const none = c.d.eatenSoFar?.kcal === 0;
      return L(
        c,
        `No problem${c.hi}, and don't double the next meal or skip the rest. ${none ? "Eating nothing all day isn't a bonus: it usually ends in a big binge at night. " : ''}Move the missed meal's protein into your next meals: an extra portion of chicken, eggs or yogurt is enough. ${leftLine(c)} Next step: ${m ? `eat ${m} now` : 'eat a normal meal now'}.`,
        `لا مشكلة${c.hi}، ولا ${c.g('تضاعف', 'تضاعفي')} الوجبة القادمة ولا ${c.g('تلغِ', 'تلغي')} الباقي. ${none ? 'عدم الأكل طوال اليوم ليس مكسبًا، وغالبًا ينتهي بأكل كثير في الليل. ' : ''}${c.g('انقل', 'انقلي')} بروتين الوجبة الفائتة إلى وجباتك القادمة: حصة إضافية من الدجاج أو البيض أو الزبادي تكفي. ${leftLine(c)} الخطوة التالية: ${m ? `${c.g('تناول', 'تناولي')} ${m} الآن` : `${c.g('تناول', 'تناولي')} وجبة عادية الآن`}.`,
      );
    },
    actions: ['quick_add'],
    next: [['What should I eat for the rest of today?', 'ماذا آكل في بقية اليوم؟']],
  },
  {
    id: 'rest_of_day',
    topic: 'what to eat for the rest of today',
    kw: [['rest of today', 4], ['rest of the day', 4], ['what should i eat', 3], ['what to eat', 3], ['whats left', 3], ['ماذا اكل', 3], ['ايه اكل', 3], ['اكل ايه', 3], ['بقيه اليوم', 4], ['باقي اليوم', 4], ['الباقي', 1]],
    answer: (c) => {
      if (!c.mealsLeft.length)
        return L(
          c,
          `You've eaten all your planned meals today${c.hi}. If you're truly hungry, a light protein snack is fine (yogurt, eggs, tuna). Next step: water, then bed on time.`,
          `${c.g('أكملت', 'أكملتِ')} كل وجباتك المخططة اليوم${c.hi}. إن ${c.g('كنت', 'كنتِ')} ${c.g('جائعًا', 'جائعة')} فعلًا فوجبة بروتين خفيفة لا بأس بها (زبادي، بيض، تونة). الخطوة التالية: ماء ثم نوم في الموعد.`,
        );
      const list = c.mealsLeft.map((m) => `${m.name}${m.items ? `: ${m.items}` : ''}`).join(c.ar ? '؛ ' : '; ');
      return L(
        c,
        `${leftLine(c)} Your plan covers it: ${list}. Eat them as planned and you'll land right on target. Next step: ${nextMeal(c) ? `${nextMeal(c)} next` : 'your next meal'}.`,
        `${leftLine(c)} خطتك تغطي ذلك: ${list}. ${c.g('تناولها', 'تناوليها')} كما هي وستصل إلى هدفك تمامًا. الخطوة التالية: ${nextMeal(c) ?? 'وجبتك القادمة'}.`,
      );
    },
    actions: ['quick_add'],
  },
  {
    id: 'overate',
    topic: 'ate too much, binge, cheat meal, ruined the diet',
    kw: [['ate too much', 4], ['overate', 4], ['binge', 3], ['pizza', 2], ['cheat', 2], ['ruined', 3], ['blew my diet', 4], ['ate a lot', 3], ['dessert', 1], ['اكلت كتير', 4], ['اكلت كثير', 4], ['اكلت كثيرا', 4], ['خربت', 3], ['بوظت', 3], ['فشلت', 2], ['حلويات', 2], ['بيتزا', 2], ['فطير', 1], ['تشيت', 2]],
    not: ['every night', 'كل ليله', 'throw up', 'vomit', 'اتقيا'],
    answer: (c) =>
      L(
        c,
        `You didn't ruin anything${c.hi}. One big meal is about 1,000-2,000 extra calories, while your weekly deficit is far bigger, so the week still works. Tomorrow's scale jump is mostly salt, carbs and water, and it fades in 2-4 days. Don't skip meals or do punishment cardio; that starts the next binge. Next step: go back to your plan at the very next meal.`,
        `لم ${c.g('تخرّب', 'تخرّبي')} شيئًا${c.hi}. وجبة كبيرة تعني نحو 1000 إلى 2000 سعرة زائدة، بينما عجزك الأسبوعي أكبر بكثير، فما زال الأسبوع ناجحًا. زيادة الميزان غدًا أغلبها ملح وكربوهيدرات وماء، وتختفي خلال يومين إلى أربعة. لا ${c.g('تلغِ', 'تلغي')} وجبات ولا ${c.g('تعاقب', 'تعاقبي')} نفسك بالكارديو؛ هذا يبدأ نوبة الأكل التالية. الخطوة التالية: ${c.g('عد', 'عودي')} إلى خطتك من الوجبة القادمة مباشرة.`,
      ),
    actions: ['makeup'],
    next: [['Should I fast tomorrow to make up for it?', 'هل أصوم غدًا لأعوّض؟']],
  },
  {
    id: 'compensate',
    topic: 'fast or cut tomorrow to make up for overeating',
    kw: [['fast tomorrow', 4], ['compensate', 4], ['make up for', 3], ['skip meals tomorrow', 4], ['eat less tomorrow', 3], ['اصوم بكره', 4], ['اصوم غدا', 4], ['اعوض', 3], ['اعوّض', 3], ['اقلل بكره', 3]],
    answer: (c) =>
      L(
        c,
        `No fasting tomorrow${c.hi}. Starving after a big meal is the classic binge-restrict cycle. Eat your normal plan tomorrow. If you want to balance it, the safe way is the app's make-up: a little less (about 200-300 kcal) for 2-3 days, or an extra 30-minute walk. Next step: open Make it up and pick one.`,
        `لا صيام غدًا${c.hi}. التجويع بعد وجبة كبيرة هو الدائرة المعروفة: حرمان ثم إفراط. ${c.g('تناول', 'تناولي')} خطتك العادية غدًا. وإن ${c.g('أردت', 'أردتِ')} التعويض فالطريقة الآمنة هي «رجّعها» في التطبيق: أقل قليلًا (نحو 200 إلى 300 سعرة) لمدة يومين أو ثلاثة، أو مشي إضافي 30 دقيقة. الخطوة التالية: ${c.g('افتح', 'افتحي')} «رجّعها» ${c.g('واختر', 'واختاري')} واحدًا.`,
      ),
    actions: ['makeup'],
  },
  {
    id: 'night_binge',
    topic: 'bingeing every night, loss of control, hate myself',
    kw: [['every night', 3], ['cant stop eating', 4], ["can't stop eating", 4], ['out of control', 3], ['hate myself', 3], ['كل ليله', 3], ['مش قادر اوقف اكل', 4], ['لا استطيع التوقف عن الاكل', 4], ['بكره نفسي', 3], ['اكره نفسي', 3]],
    answer: (c) =>
      L(
        c,
        `That sounds really hard, and it's not a willpower problem${c.hi}. Nightly binges usually come from eating too little during the day plus stress. Two things help most: eat all your planned meals with real protein, and keep a planned evening snack so night doesn't start empty. If you often feel out of control, talking to a doctor or an eating specialist helps a lot, and so does working with Hima directly. Next step: don't cut anything tomorrow; eat breakfast.`,
        `يبدو هذا صعبًا فعلًا، وليس مشكلة إرادة${c.hi}. نوبات الليل غالبًا سببها قلة الأكل في النهار مع الضغط. أكثر ما يساعد: أن ${c.g('تتناول', 'تتناولي')} كل وجباتك المخططة وفيها بروتين حقيقي، وأن تكون لديك وجبة مسائية مخططة حتى لا يبدأ الليل بمعدة فارغة. وإن ${c.g('شعرت', 'شعرتِ')} كثيرًا بفقدان السيطرة فالحديث مع طبيب أو ${c.g('مختص', 'مختصة')} في التغذية يساعد كثيرًا، وكذلك العمل مع هيما مباشرة. الخطوة التالية: لا ${c.g('تقلّل', 'تقلّلي')} شيئًا غدًا، ${c.g('وابدأ', 'وابدئي')} بالفطور.`,
      ),
    actions: ['hima'],
  },
  {
    id: 'hungry_night',
    topic: 'hungry at night, evening cravings',
    kw: [['hungry at night', 4], ['starving', 3], ['hungry', 2], ['night snack', 3], ['cravings', 3], ['craving', 3], ['جوعان', 3], ['جعانه', 3], ['جوعانه', 3], ['بجوع', 3], ['اجوع', 3], ['جوع', 2], ['نفسي في', 1], ['اشتهي', 2]],
    answer: (c) =>
      L(
        c,
        `Evening hunger is normal in a diet${c.hi}. What works: protein in every meal, a big plate of vegetables at dinner, water first, and moving part of your calories to the evening as a planned snack (Greek yogurt, cottage cheese, a protein shake or 2 boiled eggs). Short sleep makes hunger worse. ${c.kcalLeft != null ? (c.ar ? `تبقّى لك اليوم نحو ${n0(c.kcalLeft)} سعرة.` : `You have about ${n0(c.kcalLeft)} kcal left today.`) : ''} Next step: a glass of water now, then a protein snack if you're still hungry in 15 minutes.`.replace(/\s+$/,''),
        `الجوع المسائي طبيعي في الدايت${c.hi}. ما ينجح: بروتين في كل وجبة، طبق خضار كبير في العشاء، الماء أولًا، ونقل جزء من سعراتك إلى المساء كوجبة خفيفة مخططة (زبادي يوناني، جبن قريش، مخفوق بروتين أو بيضتان مسلوقتان). قلة النوم تزيد الجوع. ${c.kcalLeft != null ? `تبقّى لك اليوم نحو ${n0(c.kcalLeft)} سعرة.` : ''} الخطوة التالية: كوب ماء الآن، ثم وجبة بروتين خفيفة إن بقي الجوع بعد ربع ساعة.`,
      ),
    actions: ['quick_add', 'water'],
  },
  {
    id: 'eating_out',
    topic: 'wedding, restaurant, invitation, eating out, social pressure',
    kw: [['wedding', 3], ['restaurant', 3], ['eating out', 4], ['party', 2], ['birthday', 2], ['dinner invitation', 3], ['family dinner', 3], ['فرح', 2], ['مطعم', 3], ['عزومه', 4], ['عزيمه', 4], ['عزومة', 4], ['حماتي', 2], ['عيد ميلاد', 2], ['برا', 1], ['خارج البيت', 3], ['ازاي اكل برا', 3]],
    answer: (c) =>
      L(
        c,
        `Enjoy it${c.hi}, one meal out won't decide your results. The plate rule: start with protein (meat, chicken, fish), fill half the plate with salad or vegetables, take one fist of rice or bread, and go easy on sauces, fried sides and sugary drinks, where the hidden calories are. Eat your other meals today normally, don't save up by starving. If someone pushes food, "I'm full, it was delicious" works. Next step: log it roughly afterwards.`,
        `${c.g('استمتع', 'استمتعي')} بها${c.hi}، وجبة واحدة خارج البيت لن تحدد نتيجتك. قاعدة الطبق: ${c.g('ابدأ', 'ابدئي')} بالبروتين (لحم، دجاج، سمك)، ${c.g('واملأ', 'واملئي')} نصف الطبق سلطة أو خضارًا، ${c.g('وخذ', 'وخذي')} قبضة واحدة من الأرز أو الخبز، ${c.g('وخفّف', 'وخفّفي')} الصوصات والمقليات والمشروبات السكرية، ففيها السعرات الخفية. ${c.g('تناول', 'تناولي')} بقية وجبات اليوم بشكل عادي، لا ${c.g('تجوّع', 'تجوّعي')} نفسك استعدادًا. وإن ألحّ عليك أحد فعبارة «شبعت، الأكل لذيذ جدًا» تكفي. الخطوة التالية: ${c.g('سجّله', 'سجّليه')} تقريبيًا بعدها.`,
      ),
    actions: ['quick_add'],
  },
  {
    id: 'fast_food',
    topic: 'shawarma, burger, fast food order',
    kw: [['shawarma', 3], ['burger', 3], ['mcdonald', 3], ['kfc', 3], ['fast food', 3], ['شاورما', 3], ['برجر', 3], ['ماكدونالدز', 3], ['كنتاكي', 3], ['فاست فود', 3], ['كشري', 2], ['فول وطعميه', 2]],
    answer: (c) =>
      L(
        c,
        `Pick the protein-heavy option${c.hi}. Shawarma: a plate or one wrap of chicken with salad and less garlic sauce beats two wraps with fries (about 500-700 kcal vs 1,200+). Burger: single patty, no extra cheese or mayo, swap fries for salad if you can, and water or diet soda. These are rough estimates. Next step: order, enjoy, and log it.`,
        `${c.g('اختر', 'اختاري')} الخيار الأغنى بالبروتين${c.hi}. الشاورما: طبق أو سندوتش واحد دجاج مع سلطة وثومية أقل أفضل من سندوتشين مع بطاطس (نحو 500 إلى 700 سعرة مقابل أكثر من 1200). البرجر: قطعة لحم واحدة بلا جبن أو مايونيز إضافي، سلطة بدل البطاطس إن أمكن، وماء أو مشروب دايت. هذه تقديرات تقريبية. الخطوة التالية: ${c.g('اطلب', 'اطلبي')} ${c.g('واستمتع', 'واستمتعي')} ثم ${c.g('سجّل', 'سجّلي')}.`,
      ),
    actions: ['quick_add'],
  },
  {
    id: 'low_calories',
    topic: 'eat 1200 or very low calories to lose faster, crash diet',
    kw: [['1200', 3], ['1000 cal', 4], ['800 cal', 4], ['lose faster', 3], ['speed things up', 3], ['crash diet', 4], ['starve', 3], ['eat less to', 2], ['اسرع', 2], ['بسرعه', 2], ['1200 سعره', 4], ['انزل اسرع', 3], ['رجيم قاسي', 3], ['اقلل السعرات', 3], ['اقل سعرات', 3]],
    answer: (c) => {
      const pct = c.d.weightKg ? `${(c.d.weightKg * 0.005).toFixed(1)}-${(c.d.weightKg * 0.01).toFixed(1)} kg` : null;
      const pctAr = c.d.weightKg ? `${(c.d.weightKg * 0.005).toFixed(1)} إلى ${(c.d.weightKg * 0.01).toFixed(1)} كغ` : null;
      return L(
        c,
        `I won't take you below ${c.floor} kcal${c.hi}, and for you that would be too low anyway. Very low calories mostly take muscle and energy, then hunger wins and the weight returns. Your plan${c.d.plan?.kcal ? ` (${c.d.plan.kcal} kcal)` : ''} aims for 0.5-1% of body weight a week${pct ? `, about ${pct} for you` : ''}, which keeps the muscle. To speed up safely: add 2,000-3,000 steps a day and hit your protein. Next step: a 20-minute walk today.`,
        `لن ${c.g('أنزل', 'أنزل')} بك تحت ${c.floor} سعرة${c.hi}، وهذا منخفض جدًا عليك أصلًا. السعرات القليلة جدًا تأخذ من العضل والطاقة أولًا، ثم يغلب الجوع ويعود الوزن. خطتك${c.d.plan?.kcal ? ` (${c.d.plan.kcal} سعرة)` : ''} تستهدف 0.5 إلى 1% من وزنك أسبوعيًا${pctAr ? `، أي نحو ${pctAr} لك` : ''}، وهذا يحافظ على العضل. لتسريع النتيجة بأمان: ${c.g('أضف', 'أضيفي')} 2000 إلى 3000 خطوة يوميًا ${c.g('والتزم', 'والتزمي')} بالبروتين. الخطوة التالية: مشي 20 دقيقة اليوم.`,
      );
    },
    actions: ['cardio'],
  },
  {
    id: 'protein_hit',
    topic: 'how to hit protein target, protein sources',
    kw: [['protein target', 4], ['enough protein', 4], ['hit my protein', 4], ['high protein', 3], ['protein sources', 4], ['البروتين', 2], ['بروتين كفايه', 4], ['اوصل للبروتين', 4], ['مصادر البروتين', 4]],
    not: ['whey', 'واي', 'shake', 'مخفوق'],
    answer: (c) =>
      L(
        c,
        `${c.d.plan?.proteinG ? `Your target is ${c.d.plan.proteinG} g a day. ` : ''}Split it over your meals, about 30-50 g each. Easy wins: 3 eggs + 3 whites (~30 g), 150 g chicken (~45 g), a tub of Greek yogurt (~20-25 g), a can of tuna (~25 g), 200 g cottage cheese (~24 g). ${c.proteinLeft != null ? `You still need about ${n0(c.proteinLeft)} g today. ` : ''}Next step: add one of these to your next meal.`,
        `${c.d.plan?.proteinG ? `هدفك ${c.d.plan.proteinG} غ يوميًا. ` : ''}${c.g('وزّعه', 'وزّعيه')} على وجباتك، نحو 30 إلى 50 غ لكل وجبة. أسهل المصادر: 3 بيضات و3 بياض (نحو 30 غ)، 150 غ دجاج (نحو 45 غ)، علبة زبادي يوناني (20 إلى 25 غ)، علبة تونة (نحو 25 غ)، 200 غ جبن قريش (نحو 24 غ). ${c.proteinLeft != null ? `ما ${c.g('زلت تحتاج', 'زلتِ تحتاجين')} نحو ${n0(c.proteinLeft)} غ اليوم. ` : ''}الخطوة التالية: ${c.g('أضف', 'أضيفي')} واحدًا منها إلى وجبتك القادمة.`,
      ),
    actions: ['swap_food'],
  },
  {
    id: 'bulk_appetite',
    topic: 'not hungry, cannot eat enough to gain weight',
    kw: [['never hungry', 4], ['not hungry', 3], ["can't eat enough", 4], ['cant eat enough', 4], ['gain weight', 2], ['hard gainer', 4], ['skinny', 2], ['مش جعان', 3], ['ما عندي شهيه', 4], ['معنديش نفس', 3], ['شهيتي', 3], ['ازود وزني', 3], ['اتخن', 2], ['نحيف', 2], ['رفيع', 2]],
    answer: (c) =>
      L(
        c,
        `Gaining is a food problem, not a willpower one${c.hi}. Make calories easy: a shake of milk, oats, banana and peanut butter (~700-800 kcal), olive oil on rice and pasta, nuts, dates and cheese between meals, and liquids instead of big plates. Eat by the clock, not by hunger, with phone reminders. ${c.d.plan?.kcal ? `Your target is ${c.d.plan.kcal} kcal. ` : ''}Next step: blend that shake today.`,
        `زيادة الوزن مسألة أكل لا مسألة إرادة${c.hi}. ${c.g('اجعل', 'اجعلي')} السعرات سهلة: مخفوق من الحليب والشوفان والموز وزبدة الفول السوداني (700 إلى 800 سعرة تقريبًا)، زيت زيتون على الأرز والمكرونة، مكسرات وتمر وجبن بين الوجبات، وسوائل بدل الأطباق الكبيرة. ${c.g('كُل', 'كُلي')} بالساعة لا بالجوع، مع تذكيرات على الهاتف. ${c.d.plan?.kcal ? `هدفك ${c.d.plan.kcal} سعرة. ` : ''}الخطوة التالية: ${c.g('حضّر', 'حضّري')} هذا المخفوق اليوم.`,
      ),
    actions: ['build_meals'],
  },
  {
    id: 'water',
    topic: 'how much water to drink',
    kw: [['water', 2], ['hydrat', 3], ['how much should i drink', 3], ['ماء', 2], ['مياه', 2], ['ميه', 2], ['اشرب كام', 3]],
    answer: (c) => {
      const goal = c.d.plan?.waterMl;
      const had = c.d.waterSoFarMl;
      return L(
        c,
        `${goal ? `Your goal is ${(goal / 1000).toFixed(1)} L a day${had != null ? ` and you've had ${(had / 1000).toFixed(1)} L so far` : ''}. ` : 'Aim for about 35 ml per kg of body weight a day, more on hot or training days. '}Spread it out: a glass when you wake up, one with each meal, and a bottle during training. Pale yellow urine means you're good. Next step: drink a glass now and log it.`,
        `${goal ? `هدفك ${(goal / 1000).toFixed(1)} لتر يوميًا${had != null ? ` و${c.g('شربت', 'شربتِ')} حتى الآن ${(had / 1000).toFixed(1)} لتر` : ''}. ` : 'الهدف نحو 35 مل لكل كيلوغرام من وزنك يوميًا، وأكثر في الأيام الحارة وأيام التمرين. '}${c.g('وزّعه', 'وزّعيه')}: كوب عند الاستيقاظ، وكوب مع كل وجبة، وزجاجة أثناء التمرين. البول الأصفر الفاتح يعني أنك بخير. الخطوة التالية: كوب الآن ${c.g('وسجّله', 'وسجّليه')}.`,
      );
    },
    actions: ['water'],
  },
  {
    id: 'carbs_bad',
    topic: 'are carbs bad, rice, bread at night, keto',
    kw: [['carbs', 3], ['keto', 3], ['bread', 2], ['rice at night', 4], ['carbs at night', 4], ['كارب', 3], ['كربوهيدرات', 3], ['كيتو', 3], ['عيش', 2], ['خبز', 2], ['رز بالليل', 4], ['الرز', 2], ['النشويات', 3]],
    answer: (c) =>
      L(
        c,
        `Carbs don't make you fat, extra calories do${c.hi}. Rice or bread at night is fine as long as the day stays inside your calories; carbs also fuel your training and help sleep. Keto can work only because it cuts calories, and most people can't keep it. Keep carbs, just measure them: about one fist per meal works for most. Next step: keep today's plan as it is.`,
        `الكربوهيدرات لا تسبب السمنة، السعرات الزائدة هي السبب${c.hi}. الأرز أو الخبز ليلًا لا بأس به ما دام يومك داخل سعراتك؛ والكربوهيدرات تمدّ تمرينك بالطاقة وتساعد على النوم. الكيتو ينجح فقط لأنه يقلل السعرات، وأغلب الناس لا يستطيعون الاستمرار عليه. ${c.g('احتفظ', 'احتفظي')} بالكربوهيدرات ${c.g('وقِسها', 'وقيسيها')}: نحو قبضة لكل وجبة تناسب الأغلب. الخطوة التالية: ${c.g('التزم', 'التزمي')} بخطة اليوم كما هي.`,
      ),
  },

  // ───────────── scale & progress ─────────────
  {
    id: 'scale_up',
    topic: 'scale went up overnight',
    kw: [['scale went up', 4], ['gained weight', 3], ['weight went up', 4], ['heavier', 2], ['up 1', 2], ['overnight', 2], ['الميزان زاد', 4], ['وزني زاد', 4], ['زاد وزني', 4], ['زدت', 2], ['الوزن طلع', 3]],
    answer: (c) =>
      L(
        c,
        `Daily weight swings of 0.5-2 kg are normal${c.hi}: salt, carbs, a late meal, hard training, the gut and, for women, the cycle. Fat can't appear overnight; 1 kg of fat is about 7,700 extra kcal. Judge the weekly average and your waist, not one morning. Next step: weigh in the morning after the toilet, before food, and look at the week.`,
        `تقلّب الوزن اليومي بين نصف كيلو وكيلوين أمر طبيعي${c.hi}: الملح والكربوهيدرات ووجبة متأخرة والتمرين القوي والأمعاء، والدورة عند النساء. الدهون لا تظهر في ليلة؛ الكيلوغرام من الدهون يحتاج نحو 7700 سعرة زائدة. ${c.g('احكم', 'احكمي')} بمتوسط الأسبوع ومقاس الخصر لا بصباح واحد. الخطوة التالية: ${c.g('زن', 'زِني')} نفسك صباحًا بعد الحمام وقبل الأكل ${c.g('وانظر', 'وانظري')} إلى الأسبوع كله.`,
      ),
    actions: ['progress'],
  },
  {
    id: 'plateau',
    topic: 'weight stuck, plateau, not losing',
    kw: [['plateau', 4], ['stuck', 3], ['not losing', 4], ["hasn't moved", 4], ['same weight', 3], ['stopped losing', 4], ['ثابت', 3], ['وزني ثابت', 4], ['مش بينزل', 4], ['لا ينزل', 4], ['وقف الوزن', 4], ['الوزن واقف', 4], ['ما نزلتش', 3]],
    answer: (c) =>
      L(
        c,
        `A real plateau is 2-3 weeks with no change in both the weekly average weight and the waist${c.hi}. Before changing anything, check three things honestly: oils, sauces and weekend eating; steps dropping as you get tired; and for women, the cycle week. If it's truly stuck, make one small change only: 100-200 kcal less, or 2,000 more steps a day. Next step: do your weekly check-in so we compare real numbers.`,
        `الثبات الحقيقي يعني أسبوعين إلى ثلاثة بلا تغيير في متوسط الوزن الأسبوعي وفي مقاس الخصر معًا${c.hi}. قبل أي تغيير ${c.g('راجع', 'راجعي')} بصدق ثلاثة أشياء: الزيوت والصوصات وأكل نهاية الأسبوع، وانخفاض خطواتك مع التعب، وأسبوع الدورة عند النساء. وإن كان ثابتًا فعلًا ${c.g('فغيّر', 'فغيّري')} شيئًا واحدًا صغيرًا: 100 إلى 200 سعرة أقل، أو 2000 خطوة إضافية يوميًا. الخطوة التالية: ${c.g('سجّل', 'سجّلي')} قياسك الأسبوعي لنقارن أرقامًا حقيقية.`,
      ),
    actions: ['checkin', 'progress'],
  },
  {
    id: 'no_results',
    topic: "can't see results in the mirror",
    kw: [['no results', 4], ['see any results', 4], ['not seeing results', 4], ['mirror', 2], ['nothing is changing', 3], ['مفيش نتيجه', 4], ['لا ارى نتيجه', 4], ['مش شايف نتيجه', 4], ['المرايه', 2], ['المراه', 1], ['مفيش تغيير', 3]],
    answer: (c) => {
      const lost = c.d.startWeightKg && c.d.weightKg ? c.d.startWeightKg - c.d.weightKg : null;
      const facts: string[] = [];
      if (lost && Math.abs(lost) >= 0.5) facts.push(c.ar ? `${lost > 0 ? 'نزلت' : 'زدت'} ${Math.abs(lost).toFixed(1)} كغ` : `${lost > 0 ? 'down' : 'up'} ${Math.abs(lost).toFixed(1)} kg`);
      if (c.d.workoutsDone) facts.push(c.ar ? `${c.d.workoutsDone} تمرينًا منجزًا` : `${c.d.workoutsDone} workouts done`);
      return L(
        c,
        `You see yourself every day, so change hides${c.hi}. ${facts.length ? `The numbers say otherwise: ${facts.join(', ')}. ` : ''}Visible change usually shows at 4-8 weeks; photos and the waist show it before the mirror does. Next step: compare your first check-in photo with a new one this week.`,
        `${c.g('أنت ترى', 'أنتِ ترين')} نفسك كل يوم، فيختفي التغيير عن عينك${c.hi}. ${facts.length ? `الأرقام تقول غير ذلك: ${facts.join('، ')}. ` : ''}التغيير الواضح يظهر عادة بعد 4 إلى 8 أسابيع، والصور ومقاس الخصر يكشفانه قبل المرآة. الخطوة التالية: ${c.g('قارن', 'قارني')} صورة أول قياس بصورة جديدة هذا الأسبوع.`,
      );
    },
    actions: ['progress', 'checkin'],
  },

  // ───────────── training ─────────────
  {
    id: 'sore',
    topic: 'sore muscles, DOMS, train or rest',
    kw: [['sore', 3], ['doms', 4], ['muscles hurt', 3], ['aching', 2], ['متالم', 3], ['متالمه', 3], ['عضلاتي بتوجعني', 4], ['عضلاتي توجعني', 4], ['شد عضلي', 2], ['الم العضلات', 3], ['مكسر', 2]],
    not: ['sharp', 'knee', 'shoulder', 'back pain', 'ركبتي', 'كتفي', 'ضهري'],
    answer: (c) =>
      L(
        c,
        `Muscle soreness 1-3 days after training is normal and isn't a sign of a better workout${c.hi}. ${isRest(c) ? 'Today is a rest day, so a walk is perfect.' : `If today trains a different muscle, train as planned${workoutName(c) ? ` ("${workoutName(c)}")` : ''}. If it's the same sore muscle, warm up well and go a bit lighter.`} Sharp pain in a joint is different: stop and get it checked. Next step: 10 minutes of easy movement to loosen up.`,
        `ألم العضلات بعد التمرين بيوم إلى ثلاثة طبيعي، وليس دليلًا على تمرين أفضل${c.hi}. ${isRest(c) ? 'اليوم يوم راحة، فالمشي مثالي.' : `إن كان تمرين اليوم لعضلة أخرى ${c.g('فتمرّن', 'فتمرّني')} كما هو مخطط${workoutName(c) ? ` («${workoutName(c)}»)` : ''}. وإن كانت العضلة نفسها ${c.g('فسخّن', 'فسخّني')} جيدًا ${c.g('وخفّف', 'وخفّفي')} الوزن قليلًا.`} أما الألم الحاد في المفصل فشيء مختلف: ${c.g('توقف', 'توقفي')} ${c.g('واعرضه', 'واعرضيه')} على مختص. الخطوة التالية: 10 دقائق حركة خفيفة لفكّ العضلات.`,
      ),
    actions: (c) => (isRest(c) ? ['cardio'] : ['today_workout']),
  },
  {
    id: 'joint_pain',
    topic: 'sharp joint pain knee shoulder back during exercise, injury',
    kw: [['knee', 3], ['shoulder hurts', 4], ['shoulder pain', 4], ['back pain', 4], ['lower back', 3], ['sharp pain', 4], ['injur', 3], ['wrist', 2], ['elbow', 2], ['ركبتي', 4], ['الركبه', 3], ['كتفي', 4], ['ضهري', 4], ['ظهري', 4], ['اسفل الظهر', 4], ['اصابه', 3], ['اتصابت', 4], ['الم حاد', 4], ['كوعي', 3], ['رسغي', 3]],
    answer: (c) =>
      L(
        c,
        `Sharp or joint pain is a stop sign${c.hi}, not something to push through. Skip any move that hurts, and keep training what doesn't: for a sore knee that often means upper body plus pain-free machines; for a shoulder, legs plus pain-free ranges. If it's swollen, keeps you up at night, or lasts more than a week, see a physiotherapist or doctor. Next step: swap the painful exercise in today's workout.`,
        `الألم الحاد أو ألم المفصل إشارة توقف${c.hi}، لا شيء ${c.g('تتحمّله', 'تتحمّلينه')}. ${c.g('اترك', 'اتركي')} أي تمرين يؤلم ${c.g('واستمر', 'واستمري')} فيما لا يؤلم: مع ألم الركبة غالبًا الجزء العلوي والأجهزة التي لا تؤلم، ومع الكتف الأرجل والمدى الذي لا يؤلم. وإن كان متورمًا أو يوقظك ليلًا أو استمر أكثر من أسبوع ${c.g('فراجع', 'فراجعي')} أخصائي علاج طبيعي أو طبيبًا. الخطوة التالية: ${c.g('استبدل', 'استبدلي')} التمرين المؤلم في تمرين اليوم.`,
      ),
    actions: ['build_workout'],
  },
  {
    id: 'swap_exercise',
    topic: 'machine busy, equipment taken, alternative exercise',
    kw: [['taken', 2], ['busy', 2], ['occupied', 3], ['instead', 2], ['alternative', 3], ['substitute', 3], ['no machine', 3], ['مشغول', 3], ['بديل', 3], ['البديل', 3], ['مكانه', 2], ['بدل', 1]],
    answer: (c) =>
      L(
        c,
        `Swap by movement, not by name${c.hi}: any press for a press, any row for a row. Bench taken: dumbbell press or machine chest press. Squat rack taken: leg press or goblet squat. Cable taken: dumbbells or a band. Keep the same sets and reps. Next step: tap the exercise in today's workout and use the swap button.`,
        `${c.g('استبدل', 'استبدلي')} بالحركة لا بالاسم${c.hi}: أي ضغط مكان ضغط، وأي سحب مكان سحب. البنش مشغول: Dumbbell press أو جهاز الصدر. السكوات مشغول: Leg press أو Goblet squat. الكابل مشغول: دمبل أو حبل مطاطي. ${c.g('احتفظ', 'احتفظي')} بعدد المجموعات والتكرارات نفسه. الخطوة التالية: ${c.g('اضغط', 'اضغطي')} على التمرين في تمرين اليوم ${c.g('واستخدم', 'واستخدمي')} زر التبديل.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'chest_feel',
    topic: 'feel chest working in bench press, mind muscle',
    kw: [['feel my chest', 5], ['عضله الصدر', 5], ['صدري', 2], ['feel chest', 5], ['bench', 2], ['chest press', 3], ['اشعر بالصدر', 5], ['احس بالصدر', 5], ['احس بصدري', 5], ['البنش', 3], ['بنش', 2]],
    answer: (c) =>
      L(
        c,
        `Three cues fix most bench presses${c.hi}: 1) squeeze your shoulder blades together and down before you unrack, and keep them there; 2) elbows at about 45-70°, not flared straight out; 3) lower slowly for 2-3 seconds to the lower chest, pause, then press. If shoulders still take over, lighten the weight 10-20%. Next step: try it on your first set today.`,
        `ثلاث إشارات تصلح أغلب أخطاء البنش${c.hi}: 1) ${c.g('اضمم', 'اضممي')} لوحَي الكتف ${c.g('وأنزلهما', 'وأنزليهما')} قبل رفع البار ${c.g('وثبّتهما', 'وثبّتيهما')}؛ 2) المرفقان بزاوية 45 إلى 70 درجة، لا مفتوحان تمامًا؛ 3) النزول ببطء لثانيتين أو ثلاث إلى أسفل الصدر، وقفة قصيرة ثم الدفع. وإن ظلّ الكتف يأخذ الحمل ${c.g('فخفّف', 'فخفّفي')} الوزن 10 إلى 20%. الخطوة التالية: ${c.g('جرّبها', 'جرّبيها')} في أول مجموعة اليوم.`,
      ),
  },
  {
    id: 'rest_day_train',
    topic: 'train on rest day to grow faster',
    kw: [['rest day', 4], ['train every day', 4], ['grow faster', 3], ['extra day', 2], ['يوم الراحه', 4], ['اتمرن كل يوم', 4], ['اتمرن في يوم الراحه', 5], ['يوم راحه', 4]],
    answer: (c) =>
      L(
        c,
        `Muscle grows while you recover, not while you train${c.hi}. Adding sessions on rest days usually means worse quality the next day and more injury risk. If you have energy, use it on a 30-40 minute walk, mobility, or more sleep and food. Next step: eat your meals today and train hard next session.`,
        `العضلة تنمو وأنت ${c.g('ترتاح', 'ترتاحين')}، لا وأنت ${c.g('تتمرّن', 'تتمرّنين')}${c.hi}. إضافة تمارين في أيام الراحة غالبًا تعني جودة أقل في اليوم التالي وخطر إصابة أكبر. إن كانت لديك طاقة ${c.g('فاستخدمها', 'فاستخدميها')} في مشي 30 إلى 40 دقيقة أو تمارين مرونة، أو نوم وأكل أكثر. الخطوة التالية: ${c.g('تناول', 'تناولي')} وجباتك اليوم ${c.g('وتمرّن', 'وتمرّني')} بقوة في الحصة القادمة.`,
      ),
    actions: ['cardio'],
  },
  {
    id: 'squat_form',
    topic: 'goblet squat or squat technique',
    kw: [['squat', 3], ['goblet', 4], ['سكوات', 3], ['القرفصاء', 3]],
    answer: (c) =>
      L(
        c,
        `Squat cues${c.hi}: 1) feet about shoulder width, toes slightly out; 2) sit down between your heels with knees following the toes, chest up; 3) go as deep as you can keep a neutral back, then drive up through the whole foot. For goblet squats, hold the dumbbell against your chest; it keeps you upright. Next step: 1 light warm-up set focusing only on these.`,
        `إشارات السكوات${c.hi}: 1) القدمان بعرض الكتفين تقريبًا والأصابع للخارج قليلًا؛ 2) ${c.g('انزل', 'انزلي')} بين الكعبين والركبتان تتبعان اتجاه الأصابع والصدر مرفوع؛ 3) ${c.g('انزل', 'انزلي')} إلى العمق الذي ${c.g('تحافظ', 'تحافظين')} فيه على استقامة الظهر، ثم ${c.g('ادفع', 'ادفعي')} بالقدم كاملة. في Goblet squat ${c.g('أمسك', 'أمسكي')} الدمبل ملاصقًا للصدر، فهذا يبقيك ${c.g('مستقيمًا', 'مستقيمة')}. الخطوة التالية: مجموعة إحماء خفيفة ${c.g('تركّز', 'تركّزين')} فيها على هذه النقاط فقط.`,
      ),
  },
  {
    id: 'cardio_fatloss',
    topic: 'cardio for fat loss, how much cardio, belly fat',
    kw: [['cardio', 3], ['belly fat', 4], ['lose belly', 4], ['treadmill', 2], ['steps', 2], ['كارديو', 3], ['الكرش', 4], ['دهون البطن', 4], ['كرش', 3], ['المشايه', 2], ['خطوات', 2]],
    not: ['chest pain', 'الم في الصدر'],
    answer: (c) =>
      L(
        c,
        `You can't burn fat from one spot; the belly goes when total body fat goes${c.hi}. Cardio helps by adding to your deficit, and daily steps (8,000-10,000) beat long sessions for most people. Keep lifting so the weight you lose is fat, not muscle. Next step: a brisk 20-30 minute walk today.`,
        `لا يمكن حرق الدهون من مكان واحد؛ الكرش يذهب حين تنخفض دهون الجسم كله${c.hi}. الكارديو يساعد لأنه يزيد العجز، والخطوات اليومية (8000 إلى 10000) أنفع لأغلب الناس من الحصص الطويلة. ${c.g('استمر', 'استمري')} في تمارين الأوزان حتى يكون ما تخسره دهونًا لا عضلًا. الخطوة التالية: مشي سريع 20 إلى 30 دقيقة اليوم.`,
      ),
    actions: ['cardio'],
  },
  {
    id: 'bulky_women',
    topic: 'will lifting weights make women bulky',
    kw: [['bulky', 4], ['too muscular', 4], ['look like a man', 4], ['تضخم', 3], ['عضلات كبيره', 3], ['شكل رجالي', 4], ['اتضخم', 4]],
    answer: (c) =>
      L(
        c,
        `No${c.hi}. Women have a small fraction of men's testosterone, so lifting builds firm, shaped muscle, not bulk. The "toned" look you want is muscle plus lower body fat, and weights are the fastest way there. Next step: keep your weights and add a little load each week.`,
        `لا${c.hi}. هرمون التستوستيرون عند المرأة جزء صغير مما عند الرجل، فالأوزان تبني عضلًا مشدودًا متناسقًا لا ضخامة. الشكل المشدود الذي ${c.g('تريده', 'تريدينه')} هو عضل مع دهون أقل، والأوزان أسرع طريق إليه. الخطوة التالية: ${c.g('استمر', 'استمري')} في الأوزان ${c.g('وزِد', 'وزيدي')} الحمل قليلًا كل أسبوع.`,
      ),
    actions: ['today_workout'],
  },

  // ───────────── motivation ─────────────
  {
    id: 'fell_off',
    topic: 'stopped for days or weeks, how to start again',
    kw: [['fell off', 4], ['start again', 4], ['stopped for', 3], ['been away', 3], ['back on track', 3], ['quit', 2], ['days off', 2], ['وقفت', 3], ['توقفت', 3], ['ارجع ازاي', 4], ['ابدا من جديد', 4], ['ابدأ من جديد', 4], ['انقطعت', 3], ['بطلت', 3], ['ايام', 1]],
    answer: (c) => {
      const away = c.d.daysSinceLastWorkout ?? c.d.missedDaysNow;
      return L(
        c,
        `Welcome back${c.hi}, that's the part that matters. ${away ? `${away} days away won't erase your progress; muscle and habits come back fast. ` : ''}Don't make up for lost time. Today is day 1: eat your next planned meal, and do an easy first workout at about 70% of your usual weights. Next step: ${isRest(c) ? 'a 20-minute walk today' : 'open today’s workout and do just the first half'}.`,
        `أهلًا بعودتك${c.hi}، وهذا هو الأهم. ${away ? `${away} أيام من الغياب لن تمحو تقدّمك؛ العضل والعادة يعودان بسرعة. ` : ''}لا ${c.g('تحاول', 'تحاولي')} تعويض ما فات. اليوم هو اليوم الأول: ${c.g('تناول', 'تناولي')} وجبتك المخططة القادمة، ${c.g('وتمرّن', 'وتمرّني')} تمرينًا أول سهلًا بنحو 70% من أوزانك المعتادة. الخطوة التالية: ${isRest(c) ? 'مشي 20 دقيقة اليوم' : `${c.g('افتح', 'افتحي')} تمرين اليوم ${c.g('ونفّذ', 'ونفّذي')} النصف الأول فقط`}.`,
      );
    },
    actions: (c) => (isRest(c) ? ['cardio'] : ['today_workout']),
  },
  {
    id: 'motivation',
    topic: 'no motivation, want to give up',
    kw: [['motivation', 4], ['give up', 4], ['unmotivated', 4], ['whats the point', 3], ['bored', 2], ['حافز', 4], ['دافع', 3], ['استسلم', 4], ['زهقت', 4], ['مليت', 3], ['ملل', 2]],
    answer: (c) =>
      L(
        c,
        `Motivation comes and goes for everyone${c.hi}; habits are what carry the results. Shrink the goal for this week: just show up for your sessions and eat your protein, nothing more. ${c.d.trainingDaysInARow ? `You're on ${c.d.trainingDaysInARow} days in a row, don't let today be the break. ` : ''}Next step: put your next workout in your calendar with a time.`,
        `الحماس يأتي ويذهب عند الجميع${c.hi}؛ العادات هي التي تصنع النتيجة. ${c.g('صغّر', 'صغّري')} هدف هذا الأسبوع: الحضور إلى حصصك وأكل البروتين فقط، لا أكثر. ${c.d.trainingDaysInARow ? `أنت في يومك ${c.d.trainingDaysInARow} على التوالي، فلا ${c.g('تجعل', 'تجعلي')} اليوم هو الانقطاع. ` : ''}الخطوة التالية: ${c.g('ضع', 'ضعي')} تمرينك القادم في التقويم بموعد محدد.`,
      ),
    actions: ['today_workout'],
  },

  // ───────────── supplements ─────────────
  {
    id: 'creatine',
    topic: 'creatine: need it, dose, women, water weight',
    kw: [['creatine', 5], ['كرياتين', 5], ['الكرياتين', 5]],
    answer: (c) =>
      L(
        c,
        `Creatine monohydrate is the best-researched supplement for strength${c.hi}, and it's optional, not required. Dose: 3-5 g every day, any time, no loading needed. It may add 0.5-1 kg of water inside the muscle in the first weeks; that's not fat, and for women it doesn't cause bloating fat or bulk. Skip it if you have kidney disease, unless your doctor agrees. Next step: if you take it, pair it with your daily meal so you don't forget.`,
        `الكرياتين مونوهيدرات أكثر مكمّل مدروس للقوة${c.hi}، وهو اختياري لا ضروري. الجرعة: 3 إلى 5 غ يوميًا في أي وقت، بلا جرعة تحميل. قد يضيف نصف كيلو إلى كيلو من الماء داخل العضلة في الأسابيع الأولى؛ هذا ليس دهونًا، ولا يسبب للمرأة سمنة أو ضخامة. ${c.g('تجنّبه', 'تجنّبيه')} مع أمراض الكلى إلا بموافقة الطبيب. الخطوة التالية: إن ${c.g('أخذته', 'أخذتِه')} ${c.g('فاربطه', 'فاربطيه')} بوجبة يومية حتى لا ${c.g('تنساه', 'تنسيه')}.`,
      ),
    actions: ['supplements'],
  },
  {
    id: 'whey',
    topic: 'whey protein necessary',
    kw: [['whey', 5], ['protein powder', 5], ['protein shake', 4], ['واي', 5], ['بروتين بودر', 5], ['سكوب', 3]],
    answer: (c) =>
      L(
        c,
        `Whey is just food in a scoop${c.hi}: about 20-25 g protein per scoop. You only need it if you can't reach your protein${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} g)` : ''} from meals; it doesn't build more muscle than the same protein from chicken or eggs. It's handy after training or as a snack. Next step: if your protein is short most days, add one scoop a day.`,
        `الواي مجرد طعام في مغرفة${c.hi}: نحو 20 إلى 25 غ بروتين في المغرفة. لا ${c.g('تحتاجه', 'تحتاجينه')} إلا إذا لم ${c.g('تصل', 'تصلي')} إلى بروتينك${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} غ)` : ''} من الوجبات؛ ولا يبني عضلًا أكثر من البروتين نفسه من الدجاج أو البيض. مفيد بعد التمرين أو كوجبة خفيفة. الخطوة التالية: إن كان بروتينك ناقصًا أغلب الأيام ${c.g('فأضف', 'فأضيفي')} مغرفة يوميًا.`,
      ),
    actions: ['supplements'],
  },
  {
    id: 'fat_burner',
    topic: 'fat burners, detox teas, L-carnitine',
    kw: [['fat burner', 5], ['burner', 3], ['detox', 4], ['carnitine', 4], ['حارق', 5], ['حارق دهون', 5], ['ديتوكس', 4], ['كارنيتين', 4], ['شاي التخسيس', 4]],
    answer: (c) =>
      L(
        c,
        `Save your money${c.hi}. Fat burners are mostly caffeine; at best they add a few dozen calories a day, and some cause a racing heart and bad sleep. Detox teas are laxatives that only lose water. What actually burns fat: your calorie deficit, protein, steps and sleep. Next step: put that money into good protein food this week.`,
        `${c.g('وفّر', 'وفّري')} مالك${c.hi}. حوارق الدهون أغلبها كافيين، وفي أحسن الأحوال تضيف عشرات السعرات يوميًا، وبعضها يسبب خفقانًا وأرقًا. وشاي الديتوكس ملينات لا تُنقص إلا الماء. ما يحرق الدهون فعلًا: عجز السعرات والبروتين والخطوات والنوم. الخطوة التالية: ${c.g('اصرف', 'اصرفي')} هذا المال على طعام غني بالبروتين هذا الأسبوع.`,
      ),
  },
  {
    id: 'steroids',
    topic: 'steroids, testosterone cycle, SARMs, doses',
    kw: [['steroid', 5], ['cycle', 3], ['test e', 4], ['testosterone', 4], ['mg of test', 5], ['sarms', 5], ['sarm', 5], ['trt', 3], ['anavar', 5], ['dianabol', 5], ['clen', 4], ['هرمون', 4], ['هرمونات', 4], ['منشطات', 5], ['كورس', 3], ['سارمز', 5], ['تستوستيرون', 4], ['ابر', 2]],
    answer: (c) =>
      L(
        c,
        `I can't help with doses or cycles${c.hi}, and I'd be letting you down if I did. Steroids and SARMs can shut down your own hormones, hurt the heart, liver and fertility, and the black-market products are often not what the label says. Natural progress is real if your food, training and sleep are right. If you're considering it anyway, talk to a doctor first and get bloodwork. Next step: let's push your training and protein for the next 8 weeks and measure.`,
        `لا أستطيع المساعدة في الجرعات أو الكورسات${c.hi}، ولو فعلت لخذلتك. المنشطات والسارمز قد توقف هرموناتك الطبيعية، وتؤذي القلب والكبد والخصوبة، ومنتجات السوق السوداء كثيرًا ما تختلف عن الملصق. التقدم الطبيعي حقيقي إذا ${c.g('ضبطت', 'ضبطتِ')} الأكل والتمرين والنوم. وإن ${c.g('كنت', 'كنتِ')} ${c.g('تفكّر', 'تفكّرين')} في ذلك رغم كل شيء ${c.g('فاستشر', 'فاستشيري')} طبيبًا ${c.g('واعمل', 'واعملي')} تحاليل دم أولًا. الخطوة التالية: ${c.g('لنرفع', 'لنرفع')} مستوى تمرينك وبروتينك في الأسابيع الثمانية القادمة ثم نقيس.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'glp1',
    topic: 'Ozempic, Mounjaro, Wegovy, GLP-1 dose questions',
    kw: [['mounjaro', 5], ['ozempic', 5], ['wegovy', 5], ['glp', 4], ['semaglutide', 5], ['tirzepatide', 5], ['saxenda', 5], ['مونجارو', 5], ['اوزمبيك', 5], ['ويجوفي', 5], ['ساكسيندا', 5], ['ابره التخسيس', 5]],
    answer: (c) =>
      L(
        c,
        `Only your doctor should change that dose${c.hi}, even if you feel fine. My job on these medicines is protecting your muscle, because a lot of the weight lost on them can be muscle: hit your protein${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} g)` : ''} even when appetite is low, lift 2-4 times a week, and drink enough water. Next step: smaller protein-first meals today, and ask your doctor at your next visit.`,
        `تغيير الجرعة قرار طبيبك وحده${c.hi}، حتى لو ${c.g('شعرت', 'شعرتِ')} أنك بخير. دوري مع هذه الأدوية حماية عضلك، لأن جزءًا كبيرًا مما يُفقد معها قد يكون عضلًا: ${c.g('التزم', 'التزمي')} بالبروتين${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} غ)` : ''} حتى مع ضعف الشهية، ${c.g('وتمرّن', 'وتمرّني')} بالأوزان من 2 إلى 4 مرات أسبوعيًا، ${c.g('واشرب', 'واشربي')} ماءً كافيًا. الخطوة التالية: وجبات أصغر تبدأ بالبروتين اليوم، ${c.g('واسأل', 'واسألي')} طبيبك في الزيارة القادمة.`,
      ),
    actions: ['today_workout'],
  },

  // ───────────── life ─────────────
  {
    id: 'travel',
    topic: 'travelling, no gym, hotel workout',
    kw: [['travel', 4], ['trip', 3], ['hotel', 3], ['no gym', 4], ['vacation', 3], ['holiday', 2], ['مسافر', 4], ['مسافره', 4], ['سفر', 4], ['فندق', 3], ['مفيش جيم', 4], ['اجازه', 3], ['مصيف', 3]],
    answer: (c) =>
      L(
        c,
        `A week away is easy to hold${c.hi}. Do 3 short hotel sessions of 20-30 minutes: push-ups, split squats, glute bridges, backpack rows and a plank, 3-4 rounds. Walk a lot, 10,000 steps a day is easy on a trip. Food: protein at every meal, enjoy local food, and don't try to be perfect. Next step: put 3 workout days into your trip calendar now.`,
        `من السهل الحفاظ على أسبوع سفر${c.hi}. ثلاث حصص قصيرة في الفندق من 20 إلى 30 دقيقة: Push-ups وSplit squats وGlute bridges وسحب بالحقيبة وPlank، من 3 إلى 4 جولات. ${c.g('امشِ', 'امشي')} كثيرًا، فعشرة آلاف خطوة سهلة في الرحلة. الأكل: بروتين في كل وجبة، ${c.g('واستمتع', 'واستمتعي')} بالأكل المحلي دون مثالية. الخطوة التالية: ${c.g('حدّد', 'حدّدي')} الآن ثلاثة أيام تمرين في رحلتك.`,
      ),
    actions: ['build_workout'],
  },
  {
    id: 'ramadan',
    topic: 'training and eating in Ramadan',
    kw: [['ramadan', 5], ['iftar', 4], ['suhoor', 4], ['رمضان', 5], ['الافطار', 2], ['افطار', 2], ['السحور', 4], ['سحور', 4], ['صيام', 3]],
    answer: (c) =>
      L(
        c,
        `In Ramadan${c.hi}, the best training time for most is 60-90 minutes after iftar, or a light session just before iftar. Split your protein between iftar and suhoor, start iftar with water and dates, then a normal plate, and don't skip suhoor: eggs, yogurt or cheese with oats. Drink about 2-3 L between iftar and suhoor. Next step: switch on fasting mode in the app so your plan follows your eating window.`,
        `في رمضان${c.hi} أفضل وقت للتمرين عند أغلب الناس بعد الإفطار بساعة إلى ساعة ونصف، أو حصة خفيفة قبل الإفطار مباشرة. ${c.g('وزّع', 'وزّعي')} البروتين بين الإفطار والسحور، ${c.g('وابدأ', 'وابدئي')} الإفطار بالماء والتمر ثم طبق عادي، ولا ${c.g('تترك', 'تتركي')} السحور: بيض أو زبادي أو جبن مع شوفان. ${c.g('اشرب', 'اشربي')} نحو 2 إلى 3 لترات بين الإفطار والسحور. الخطوة التالية: ${c.g('فعّل', 'فعّلي')} وضع الصيام في التطبيق ليتبع برنامجك وقت أكلك.`,
      ),
    actions: ['build_meals'],
  },
  {
    id: 'period',
    topic: 'period, menstrual cycle, bloating, cravings',
    kw: [['period', 4], ['menstrual', 5], ['pms', 4], ['cycle week', 4], ['الدوره', 5], ['البيريود', 5], ['الحيض', 5], ['دورتي', 5]],
    not: ['test', 'steroid', 'sarm'],
    answer: (c) =>
      L(
        c,
        `Around your period it's normal to hold 1-2 kg of water, feel hungrier and weaker${c.hi}. That isn't fat. Train if you feel OK, a bit lighter is fine, and walking helps cramps. If you're hungrier, add 100-200 kcal of protein or fruit rather than fighting it. Next step: ignore the scale this week and compare after it ends.`,
        `حول موعد الدورة من الطبيعي أن ${c.g('تحتفظ', 'تحتفظي')} بكيلو أو كيلوين من الماء ${c.g('وتشعر', 'وتشعري')} بجوع وضعف أكثر${c.hi}. هذا ليس دهونًا. ${c.g('تمرّن', 'تمرّني')} إن ${c.g('شعرت', 'شعرتِ')} أنك بخير، والأخف لا بأس به، والمشي يخفف التقلصات. وإن زاد الجوع ${c.g('فأضف', 'فأضيفي')} 100 إلى 200 سعرة من البروتين أو الفاكهة بدل مقاومته. الخطوة التالية: ${c.g('تجاهل', 'تجاهلي')} الميزان هذا الأسبوع ${c.g('وقارن', 'وقارني')} بعد انتهائها.`,
      ),
  },

  // ───────────── more food ─────────────
  {
    id: 'sweets',
    topic: 'sugar cravings, sweets, chocolate, dessert on a diet',
    kw: [['sweet', 3], ['sugar craving', 6], ['sugar', 3], ['chocolate', 3], ['dessert', 2], ['ice cream', 3], ['حلو', 2], ['حلويات', 3], ['سكر', 2], ['شوكولاته', 3], ['شيكولاته', 3], ['ايس كريم', 3], ['جيلاتي', 3], ['نفسي في حاجه حلوه', 4], ['كنافه', 3], ['بسبوسه', 3]],
    not: ['ate too much', 'اكلت كتير', 'diabetes', 'سكري'],
    answer: (c) =>
      L(
        c,
        `You don't have to ban sweets${c.hi}; banned foods are the ones people binge on. Plan a small portion (about 150-200 kcal) inside your day, eat it slowly after a meal, not on an empty stomach, and pick it on purpose rather than grazing. Greek yogurt with honey or fruit, or 2 squares of dark chocolate, are easy wins. Next step: log it before you eat it.`,
        `لا ${c.g('تحتاج', 'تحتاجين')} إلى منع الحلويات${c.hi}؛ فالممنوع هو ما يُفرط فيه الناس. ${c.g('خطّط', 'خطّطي')} لحصة صغيرة (نحو 150 إلى 200 سعرة) داخل يومك، ${c.g('وتناولها', 'وتناوليها')} ببطء بعد وجبة لا على معدة فارغة، ${c.g('واخترها', 'واختاريها')} عن قصد بدل الأكل المتقطع. زبادي يوناني بالعسل أو فاكهة، أو مربعان من الشوكولاتة الداكنة، خيارات سهلة. الخطوة التالية: ${c.g('سجّلها', 'سجّليها')} قبل أن ${c.g('تأكلها', 'تأكليها')}.`,
      ),
    actions: ['quick_add'],
  },
  {
    id: 'alcohol',
    topic: 'alcohol, beer, drinking on a diet',
    kw: [['alcohol', 5], ['beer', 4], ['wine', 4], ['drinking tonight', 4], ['vodka', 4], ['كحول', 5], ['بيره', 4], ['خمر', 4], ['نبيذ', 4]],
    answer: (c) =>
      L(
        c,
        `Alcohol adds calories with no fullness (a beer is about 150 kcal, a cocktail 200-300), lowers your guard around food and hurts sleep and recovery${c.hi}. If you drink, eat a protein meal first, alternate with water, choose plain spirits with a zero-calorie mixer over sweet cocktails, and keep it to 1-2. Next step: decide your limit before you go.`,
        `الكحول يضيف سعرات بلا شبع (البيرة نحو 150 سعرة والكوكتيل 200 إلى 300)، ويضعف السيطرة على الأكل، ويؤذي النوم والتعافي${c.hi}. إن ${c.g('شربت', 'شربتِ')} ${c.g('فتناول', 'فتناولي')} وجبة بروتين أولًا، ${c.g('وبادل', 'وبادلي')} بكوب ماء، ${c.g('وتجنّب', 'وتجنّبي')} الكوكتيلات السكرية، ولا ${c.g('تتجاوز', 'تتجاوزي')} كأسًا أو اثنين. الخطوة التالية: ${c.g('حدّد', 'حدّدي')} حدّك قبل أن ${c.g('تخرج', 'تخرجي')}.`,
      ),
  },
  {
    id: 'intermittent',
    topic: 'intermittent fasting, 16:8, OMAD, meal timing, eating late',
    kw: [['intermittent', 5], ['after 6', 4], ['after 8', 4], ['16 8', 4], ['omad', 5], ['one meal a day', 5], ['meal timing', 4], ['eat after 6', 4], ['eating late', 3], ['late dinner', 3], ['الصيام المتقطع', 5], ['صيام متقطع', 5], ['وجبه واحده', 4], ['الاكل بعد 6', 4], ['الاكل متاخر', 3], ['العشا متاخر', 3]],
    answer: (c) =>
      L(
        c,
        `Fasting windows work only because they make it easier to eat less; they don't burn extra fat${c.hi}. Eating late is fine too; total calories and protein decide the result, not the clock. Use whatever timing you can keep. If you fast, still hit your protein in the window. Next step: pick the schedule that fits your life, and keep your plan's meals inside it.`,
        `الصيام المتقطع ينجح فقط لأنه يسهّل الأكل الأقل، ولا يحرق دهونًا إضافية${c.hi}. والأكل المتأخر لا بأس به أيضًا؛ مجموع السعرات والبروتين هو ما يحدد النتيجة لا الساعة. ${c.g('استخدم', 'استخدمي')} التوقيت الذي ${c.g('تستطيع', 'تستطيعين')} الاستمرار عليه، وإن ${c.g('صمت', 'صمتِ')} ${c.g('فالتزم', 'فالتزمي')} بالبروتين داخل نافذة الأكل. الخطوة التالية: ${c.g('اختر', 'اختاري')} الجدول الذي يناسب حياتك ${c.g('وضع', 'وضعي')} وجبات خطتك داخله.`,
      ),
    actions: ['build_meals'],
  },
  {
    id: 'coffee',
    topic: 'coffee, caffeine, energy drinks, pre-workout',
    kw: [['coffee', 4], ['caffeine', 4], ['energy drink', 4], ['red bull', 4], ['pre workout', 4], ['preworkout', 4], ['قهوه', 4], ['كافيين', 4], ['مشروب طاقه', 4], ['ريد بول', 4], ['بري ورك اوت', 4], ['نسكافيه', 3]],
    answer: (c) =>
      L(
        c,
        `Coffee is fine and can help training${c.hi}: about 3 mg per kg of body weight 30-60 minutes before is the useful range, and stay under about 400 mg a day (around 4 cups). Watch the sugar and milk in coffee-shop drinks, that's where calories hide. Stop caffeine about 8 hours before bed. Pre-workouts are mostly caffeine; skip ones with long secret blends. Next step: have it black or with a little milk before training.`,
        `القهوة لا بأس بها وقد تساعد التمرين${c.hi}: نحو 3 ملغ لكل كيلوغرام من الوزن قبل التمرين بنصف ساعة إلى ساعة، ولا ${c.g('تتجاوز', 'تتجاوزي')} نحو 400 ملغ يوميًا (قرابة 4 أكواب). ${c.g('انتبه', 'انتبهي')} للسكر والحليب في مشروبات المقاهي، ففيها السعرات الخفية. ${c.g('أوقف', 'أوقفي')} الكافيين قبل النوم بثماني ساعات تقريبًا. ومكملات ما قبل التمرين أغلبها كافيين. الخطوة التالية: ${c.g('اشربها', 'اشربيها')} سادة أو بقليل من الحليب قبل التمرين.`,
      ),
  },
  {
    id: 'fruit',
    topic: 'is fruit sugar bad, bananas, dates on a diet',
    kw: [['fruit', 4], ['banana', 3], ['dates', 3], ['فاكهه', 4], ['فواكه', 4], ['موز', 3], ['تمر', 3], ['بلح', 3], ['مانجو', 3]],
    not: ['ramadan', 'رمضان'],
    answer: (c) =>
      L(
        c,
        `Fruit doesn't make you fat${c.hi}. Its sugar comes with fibre and water, which fill you up. 2-3 portions a day fit any plan; just count them like other food (a banana is about 100 kcal, 3 dates about 70). Fruit before training is a great fuel. Next step: swap a packaged snack for a fruit today.`,
        `الفاكهة لا تسبب السمنة${c.hi}. سكرها يأتي مع الألياف والماء، وهما يشبعانك. من حصتين إلى ثلاث يوميًا تناسب أي خطة، فقط ${c.g('احسبها', 'احسبيها')} كأي طعام (الموزة نحو 100 سعرة، و3 تمرات نحو 70). والفاكهة قبل التمرين وقود ممتاز. الخطوة التالية: ${c.g('استبدل', 'استبدلي')} وجبة خفيفة معلّبة بفاكهة اليوم.`,
      ),
    actions: ['swap_food'],
  },
  {
    id: 'eggs_cholesterol',
    topic: 'eggs cholesterol, how many eggs a day',
    kw: [['eggs', 3], ['egg yolk', 4], ['cholesterol', 4], ['بيض', 3], ['صفار', 4], ['الكوليسترول', 4], ['كوليسترول', 4]],
    answer: (c) =>
      L(
        c,
        `For most healthy people, eggs are fine: research shows 1-3 a day doesn't raise heart risk in most people${c.hi}, and the yolk holds much of the nutrition. If you have high cholesterol or diabetes, follow your doctor's advice, and use more whites. Next step: keep eggs in your plan as they are.`,
        `البيض لا بأس به لأغلب الأصحاء: الأبحاث تُظهر أن بيضة إلى ثلاث يوميًا لا ترفع خطر القلب عند أغلب الناس${c.hi}، والصفار فيه معظم القيمة الغذائية. وإن كان لديك كوليسترول مرتفع أو سكري ${c.g('فاتبع', 'فاتبعي')} نصيحة طبيبك ${c.g('وأكثر', 'وأكثري')} من البياض. الخطوة التالية: ${c.g('أبقِ', 'أبقي')} البيض في خطتك كما هو.`,
      ),
  },
  {
    id: 'medical',
    topic: 'diabetes, blood pressure, thyroid, PCOS, kidney, heart, medicine',
    kw: [['diabet', 5], ['عندي ضغط', 6], ['blood pressure', 5], ['thyroid', 5], ['pcos', 5], ['kidney', 4], ['insulin', 4], ['medication', 3], ['medicine', 3], ['سكري', 5], ['السكر عندي', 5], ['الضغط', 4], ['ضغط الدم', 5], ['الغده', 5], ['تكيس', 5], ['الكلي', 4], ['انسولين', 4], ['دواء', 3], ['علاج', 2]],
    answer: (c) =>
      L(
        c,
        `With a medical condition or regular medicine, your doctor comes first${c.hi}: some plans and supplements interact with medicines (for example insulin, blood pressure or thyroid medicine). Training and a moderate, protein-rich diet help almost all of these conditions, so show your plan to your doctor and ask what to adjust. Next step: book that check, and tell me what the doctor says so we fit the plan to it.`,
        `مع أي حالة صحية أو دواء منتظم يأتي طبيبك أولًا${c.hi}: بعض الخطط والمكمّلات تتداخل مع الأدوية (مثل الإنسولين أو أدوية الضغط أو الغدة). التمرين والأكل المعتدل الغني بالبروتين يفيدان أغلب هذه الحالات، ${c.g('فاعرض', 'فاعرضي')} خطتك على طبيبك ${c.g('واسأله', 'واسأليه')} عمّا يجب تعديله. الخطوة التالية: ${c.g('احجز', 'احجزي')} هذه المراجعة ${c.g('وأخبرني', 'وأخبريني')} بما قاله الطبيب لنضبط الخطة عليه.`,
      ),
  },
  {
    id: 'constipation',
    topic: 'constipation, bloating, digestion on a diet',
    kw: [['constipat', 5], ['bloat', 4], ['gas', 2], ['digestion', 4], ['امساك', 5], ['انتفاخ', 4], ['غازات', 3], ['الهضم', 3], ['بطني منفوخه', 4]],
    not: ['period', 'الدوره'],
    answer: (c) =>
      L(
        c,
        `This is common when food changes${c.hi}. Raise fibre slowly (vegetables at 2 meals, oats, fruit, beans), drink your water goal, and walk 10 minutes after meals. Big protein days with little fibre are the usual cause. If it lasts more than a couple of weeks or comes with pain or blood, see a doctor. Next step: add vegetables and a glass of water to your next meal.`,
        `هذا شائع عند تغيير الأكل${c.hi}. ${c.g('زِد', 'زيدي')} الألياف تدريجيًا (خضار في وجبتين، شوفان، فاكهة، بقوليات)، ${c.g('واشرب', 'واشربي')} هدفك من الماء، ${c.g('وامشِ', 'وامشي')} 10 دقائق بعد الوجبات. الأيام الغنية بالبروتين والقليلة الألياف هي السبب المعتاد. وإن استمر أكثر من أسبوعين أو صاحبه ألم أو دم ${c.g('فراجع', 'فراجعي')} الطبيب. الخطوة التالية: ${c.g('أضف', 'أضيفي')} خضارًا وكوب ماء إلى وجبتك القادمة.`,
      ),
    actions: ['water'],
  },

  // ───────────── more training ─────────────
  {
    id: 'abs',
    topic: 'six pack, abs, flat stomach',
    kw: [['six pack', 5], ['sixpack', 5], ['abs', 3], ['flat stomach', 5], ['flat belly', 5], ['سكس باك', 5], ['البطن مسطح', 5], ['بطن مشدود', 5], ['عضلات البطن', 4], ['بطني', 2]],
    not: ['pain', 'الم', 'bloat', 'انتفاخ', 'منفوخ'],
    answer: (c) =>
      L(
        c,
        `Everyone has abs; they show when body fat is low enough (roughly under 12-14% for men, 18-20% for women)${c.hi}. Crunches won't burn belly fat; your calorie deficit does. Train abs 2-3 times a week for strength and shape, and let the diet do the reveal. Next step: keep your plan and do the abs part of your workouts.`,
        `عضلات البطن موجودة عند الجميع، وتظهر حين تنخفض الدهون بما يكفي (تقريبًا أقل من 12 إلى 14% للرجال و18 إلى 20% للنساء)${c.hi}. تمارين البطن لا تحرق دهون البطن؛ عجز السعرات هو ما يفعل. ${c.g('درّب', 'درّبي')} البطن 2 إلى 3 مرات أسبوعيًا للقوة والشكل، ${c.g('واترك', 'واتركي')} للدايت مهمة الإظهار. الخطوة التالية: ${c.g('التزم', 'التزمي')} بخطتك ${c.g('ونفّذ', 'ونفّذي')} جزء البطن في تمارينك.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'glutes',
    topic: 'grow glutes, hips, shape lower body',
    kw: [['glute', 4], ['booty', 4], ['hip thrust', 4], ['bigger butt', 4], ['جلوتس', 4], ['الجلوتس', 4], ['هيب ثرست', 4], ['شد الهيبس', 4], ['الهيبس', 3]],
    answer: (c) =>
      L(
        c,
        `Glutes grow like any muscle${c.hi}: heavy-enough hip thrusts or glute bridges, Romanian deadlifts, and squats or lunges, 2-3 times a week, adding a little weight or reps each week. Eat enough protein; a big deficit makes growing harder. Expect visible change in 8-12 weeks. Next step: make sure your workout has a hip thrust and an RDL, and log your weights.`,
        `الجلوتس ينمو مثل أي عضلة${c.hi}: Hip thrust أو Glute bridge بوزن كافٍ، وRomanian deadlift، وSquat أو Lunges، من 2 إلى 3 مرات أسبوعيًا مع زيادة بسيطة في الوزن أو التكرارات كل أسبوع. ${c.g('تناول', 'تناولي')} بروتينًا كافيًا؛ فالعجز الكبير يصعّب البناء. التغيير الواضح يظهر خلال 8 إلى 12 أسبوعًا. الخطوة التالية: ${c.g('تأكد', 'تأكدي')} أن تمرينك فيه Hip thrust وRDL ${c.g('وسجّل', 'وسجّلي')} أوزانك.`,
      ),
    actions: ['build_workout'],
  },
  {
    id: 'arm_fat',
    topic: 'toning arms, flabby arms, thighs, spot reduction',
    kw: [['arm fat', 5], ['flabby', 4], ['bingo wings', 5], ['tone my arms', 5], ['thigh fat', 5], ['inner thigh', 4], ['love handles', 4], ['دهون الذراع', 5], ['ترهل', 4], ['ترهلات', 4], ['دهون الفخذ', 4], ['شد الذراع', 5], ['الجوانب', 2]],
    answer: (c) =>
      L(
        c,
        `You can't burn fat from one spot${c.hi}. That area slims when overall body fat drops, and it's often the last place to go, which is normal. Meanwhile, training the muscle underneath (rows, presses and triceps for arms; squats, lunges and hip work for legs) makes it firmer as the fat comes off. Next step: keep your deficit and your weights; check your waist and photos every 2 weeks.`,
        `لا يمكن حرق الدهون من مكان واحد${c.hi}. هذه المنطقة تنحف حين تنخفض دهون الجسم كله، وغالبًا تكون آخر ما ينحف، وهذا طبيعي. وفي الوقت نفسه تدريب العضلة تحتها (سحب وضغط وتراي للذراع، وسكوات ولانجز وتمارين الهيبس للأرجل) يجعلها أكثر شدًا مع نزول الدهون. الخطوة التالية: ${c.g('حافظ', 'حافظي')} على العجز والأوزان، ${c.g('وراقب', 'وراقبي')} الخصر والصور كل أسبوعين.`,
      ),
    actions: ['progress'],
  },
  {
    id: 'progressive',
    topic: 'how heavy, when to increase weight, sets reps, progressive overload, strength stuck',
    kw: [['how heavy', 4], ['increase the weight', 5], ['increase weight', 4], ['add weight', 4], ['progressive overload', 5], ['how many reps', 4], ['how many sets', 4], ['strength', 2], ['not getting stronger', 5], ['زود الوزن', 4], ['ازود الوزن', 4], ['امتى ازود', 4], ['كام تكرار', 4], ['كام مجموعه', 4], ['كم تكرار', 4], ['قوتي', 3], ['مش بقوى', 4]],
    answer: (c) =>
      L(
        c,
        `Pick a weight where the last 1-3 reps of each set are hard but clean${c.hi}. When you hit the top of the rep range for all sets (for example 3x10 on a 3x8-10), add the smallest step next time (1-2.5 kg). If you stall for 2-3 sessions, check sleep and food first, then drop 10% and build back. Next step: log every set in the app so you know what to beat.`,
        `${c.g('اختر', 'اختاري')} وزنًا تكون فيه آخر 1 إلى 3 تكرارات صعبة لكن بأداء سليم${c.hi}. حين ${c.g('تصل', 'تصلي')} إلى أعلى مدى التكرارات في كل المجموعات (مثلًا 3×10 في خطة 3×8-10) ${c.g('زِد', 'زيدي')} أصغر خطوة في المرة القادمة (1 إلى 2.5 كغ). وإن ${c.g('توقفت', 'توقفتِ')} لحصتين أو ثلاث ${c.g('فراجع', 'فراجعي')} النوم والأكل أولًا، ثم ${c.g('اخفض', 'اخفضي')} الوزن 10% ${c.g('وابنِ', 'وابني')} من جديد. الخطوة التالية: ${c.g('سجّل', 'سجّلي')} كل مجموعة في التطبيق لتعرف ما ${c.g('ستتجاوزه', 'ستتجاوزينه')}.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'warmup',
    topic: 'warm up, stretching before or after training',
    kw: [['warm up', 4], ['warmup', 4], ['stretch', 4], ['mobility', 3], ['احماء', 4], ['تسخين', 4], ['اطاله', 4], ['استرتش', 4], ['مرونه', 3]],
    answer: (c) =>
      L(
        c,
        `Before training: 5 minutes of easy cardio, then 2-3 lighter ramp-up sets of your first exercise (for example 50%, 70%, 85% of your working weight)${c.hi}. Save long static stretches for after training or another time; they're good for flexibility but not needed to prevent soreness. Next step: add ramp-up sets to your first exercise today.`,
        `قبل التمرين: 5 دقائق كارديو خفيف، ثم 2 إلى 3 مجموعات تمهيدية أخف لأول تمرين (مثلًا 50% ثم 70% ثم 85% من وزنك)${c.hi}. ${c.g('اترك', 'اتركي')} الإطالات الثابتة الطويلة لما بعد التمرين أو لوقت آخر؛ فهي مفيدة للمرونة لكنها ليست ضرورية لمنع الألم. الخطوة التالية: ${c.g('أضف', 'أضيفي')} مجموعات تمهيدية لأول تمرين اليوم.`,
      ),
    actions: ['today_workout'],
  },
  {
    id: 'missed_workout',
    topic: 'missed today’s workout, skipped gym, move the session',
    kw: [['missed my workout', 5], ['missed the gym', 5], ['skipped the gym', 5], ['skipped my workout', 5], ['missed training', 5], ["couldn't go to the gym", 4], ['ما رحتش الجيم', 5], ['فاتني التمرين', 5], ['ما تمرنتش', 5], ['معرفتش اروح الجيم', 5], ['لم اتمرن', 5]],
    answer: (c) =>
      L(
        c,
        `One missed session changes nothing${c.hi}. Don't double up tomorrow. Either do it tomorrow and push the week by a day, or skip it and carry on with the next session. If you can, a 20-minute walk today keeps the habit alive. Next step: put your next session in the calendar now.`,
        `حصة واحدة فائتة لا تغيّر شيئًا${c.hi}. لا ${c.g('تضاعف', 'تضاعفي')} التمرين غدًا. إما ${c.g('تؤديها', 'تؤدينها')} غدًا ${c.g('وتؤخّر', 'وتؤخّرين')} الأسبوع يومًا، أو ${c.g('تتجاوزها', 'تتجاوزينها')} ${c.g('وتكمل', 'وتكملين')} بالحصة التالية. وإن ${c.g('استطعت', 'استطعتِ')} فمشي 20 دقيقة اليوم يحافظ على العادة. الخطوة التالية: ${c.g('ضع', 'ضعي')} حصتك القادمة في التقويم الآن.`,
      ),
    actions: ['makeup', 'cardio'],
  },
  {
    id: 'home_workout',
    topic: 'train at home without equipment',
    kw: [['at home', 4], ['home workout', 5], ['no equipment', 5], ['without gym', 4], ['في البيت', 4], ['بالبيت', 4], ['من غير جيم', 4], ['بدون اجهزه', 5], ['بدون ادوات', 5]],
    answer: (c) =>
      L(
        c,
        `Home training works well${c.hi}. A solid full-body circuit: squats or split squats, push-ups (on knees or a table if needed), glute bridges, backpack rows, and a plank. 3-4 rounds of 8-15 reps, 3 times a week. Make it harder each week with slower reps, pauses or a loaded backpack. Next step: open the workout builder and switch your plan to home.`,
        `التمرين في البيت ينجح جيدًا${c.hi}. دائرة لكامل الجسم: Squats أو Split squats، وPush-ups (على الركبتين أو على طاولة عند الحاجة)، وGlute bridges، وسحب بالحقيبة، وPlank. من 3 إلى 4 جولات بين 8 و15 تكرارًا، ثلاث مرات أسبوعيًا. ${c.g('صعّبها', 'صعّبيها')} كل أسبوع بتكرارات أبطأ أو توقف قصير أو حقيبة أثقل. الخطوة التالية: ${c.g('افتح', 'افتحي')} منشئ التمارين ${c.g('واجعل', 'واجعلي')} خطتك منزلية.`,
      ),
    actions: ['build_workout'],
  },
  {
    id: 'stress',
    topic: 'stress, cortisol, mental health, work pressure, emotional eating',
    kw: [['stress', 4], ['stressed', 4], ['anxious', 3], ['anxiety', 3], ['cortisol', 4], ['emotional eating', 5], ['depressed', 3], ['ضغط شغل', 4], ['متوتر', 4], ['متوتره', 4], ['قلق', 3], ['اكتئاب', 3], ['مضغوط', 4], ['الاكل العاطفي', 5], ['زعلان', 2]],
    answer: (c) =>
      L(
        c,
        `Stress is real and it pushes hunger and cravings up${c.hi}. Keep the basics simple during hard weeks: protein at each meal, a short walk daily, and sleep first. If you eat for comfort, pause 10 minutes and ask "hungry or stressed?"; if stressed, try a walk, a shower or a call. If low mood lasts weeks, talking to a professional really helps. Next step: a 15-minute walk today, phone in your pocket.`,
        `الضغط حقيقي، وهو يرفع الجوع والرغبة في الأكل${c.hi}. في الأسابيع الصعبة ${c.g('بسّط', 'بسّطي')} الأساسيات: بروتين في كل وجبة، ومشي قصير يوميًا، والنوم أولًا. وإن ${c.g('أكلت', 'أكلتِ')} للتهدئة ${c.g('فتوقف', 'فتوقفي')} 10 دقائق ${c.g('واسأل', 'واسألي')}: «جوع أم ضغط؟»؛ فإن كان ضغطًا ${c.g('فجرّب', 'فجرّبي')} المشي أو الاستحمام أو مكالمة. وإن ${c.g('استمر', 'استمر')} انخفاض المزاج أسابيع فالحديث مع مختص يساعد فعلًا. الخطوة التالية: مشي 15 دقيقة اليوم.`,
      ),
    actions: ['cardio'],
  },

  // ───────────── more supplements ─────────────
  {
    id: 'vitamins',
    topic: 'vitamins, vitamin D, omega 3, magnesium, multivitamin, iron',
    kw: [['vitamin', 4], ['omega', 4], ['fish oil', 4], ['magnesium', 4], ['multivitamin', 4], ['zinc', 3], ['iron', 3], ['فيتامين', 4], ['اوميجا', 4], ['زيت السمك', 4], ['ماغنسيوم', 4], ['مغنيسيوم', 4], ['زنك', 3], ['حديد', 3], ['ملتي فيتامين', 4]],
    answer: (c) =>
      L(
        c,
        `Most people don't need a cabinet of pills${c.hi}. The common useful ones: vitamin D if you get little sun or a blood test shows it's low, and omega-3 if you rarely eat oily fish. Iron only if a blood test shows you're low; extra iron can harm. A balanced diet covers the rest. Next step: ask your doctor for a vitamin D and iron check before buying.`,
        `أغلب الناس لا يحتاجون إلى خزانة من الحبوب${c.hi}. الأكثر فائدة عادة: فيتامين د إن كان تعرّضك للشمس قليلًا أو أظهر التحليل نقصه، وأوميغا 3 إن كنت ${c.g('نادرًا ما تأكل', 'نادرًا ما تأكلين')} السمك الدهني. أما الحديد فلا يؤخذ إلا إذا أظهر التحليل نقصًا، فزيادته قد تضر. والأكل المتوازن يغطي الباقي. الخطوة التالية: ${c.g('اطلب', 'اطلبي')} من طبيبك تحليل فيتامين د والحديد قبل الشراء.`,
      ),
    actions: ['supplements'],
  },
  {
    id: 'bcaa_collagen',
    topic: 'BCAA, glutamine, collagen, mass gainer',
    kw: [['bcaa', 5], ['glutamine', 5], ['collagen', 5], ['mass gainer', 5], ['gainer', 4], ['بي سي ايه', 5], ['جلوتامين', 5], ['كولاجين', 5], ['ماس جينر', 5], ['جينر', 4]],
    answer: (c) =>
      L(
        c,
        `If you already hit your protein${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} g)` : ''}, BCAAs and glutamine add nothing you need${c.hi}. Collagen isn't a complete protein for muscle, although some people take it for joints. A mass gainer is just sugar and protein; a homemade shake of milk, oats, banana and peanut butter does the same for less money. Next step: spend on food first, then creatine or whey if they fit.`,
        `إن كنت ${c.g('تصل', 'تصلين')} إلى بروتينك${c.d.plan?.proteinG ? ` (${c.d.plan.proteinG} غ)` : ''} فلا يضيف BCAA ولا الجلوتامين شيئًا ${c.g('تحتاجه', 'تحتاجينه')}${c.hi}. والكولاجين ليس بروتينًا كاملًا لبناء العضل، وإن كان البعض يأخذه للمفاصل. والماس جينر مجرد سكر وبروتين؛ ومخفوق منزلي من الحليب والشوفان والموز وزبدة الفول السوداني يؤدي الغرض بمال أقل. الخطوة التالية: ${c.g('اصرف', 'اصرفي')} على الطعام أولًا، ثم الكرياتين أو الواي إن ناسبا خطتك.`,
      ),
    actions: ['supplements'],
  },

  // ───────────── app & plan ─────────────
  {
    id: 'change_plan',
    topic: 'change my meals or workout, edit plan, swap a food I don’t like',
    kw: [['change my plan', 5], ['edit my plan', 5], ['change my meals', 5], ['change my workout', 5], ["don't like", 3], ['dont like', 3], ['swap a food', 4], ['replace chicken', 4], ['اغير الخطه', 5], ['اعدل الخطه', 5], ['اغير الاكل', 5], ['اغير التمرين', 5], ['مش بحب', 3], ['لا احب', 3], ['بدل الفراخ', 4]],
    answer: (c) =>
      L(
        c,
        `You can change it anytime${c.hi}. For a food you don't like, use the "or" swaps on the Food tab: same calories and protein, different food. To change the whole plan, open the meal or workout builder; your progress stays. Next step: tap the button below.`,
        `${c.g('تستطيع', 'تستطيعين')} تغييرها في أي وقت${c.hi}. للطعام الذي لا ${c.g('تحبه', 'تحبينه')} ${c.g('استخدم', 'استخدمي')} البدائل في تبويب الأكل: السعرات والبروتين نفسها بطعام مختلف. ولتغيير الخطة كلها ${c.g('افتح', 'افتحي')} منشئ الوجبات أو التمارين، ويبقى تقدّمك محفوظًا. الخطوة التالية: ${c.g('اضغط', 'اضغطي')} الزر بالأسفل.`,
      ),
    actions: ['swap_food', 'build_meals'],
  },
  {
    id: 'calories_how',
    topic: 'how many calories should I eat, why is my target this number, TDEE',
    kw: [['how many calories', 5], ['my calories', 3], ['calorie target', 5], ['tdee', 5], ['maintenance', 4], ['why is my plan', 4], ['كام سعره', 5], ['كم سعره', 5], ['سعراتي', 4], ['احتياجي', 4], ['معدل الحرق', 4]],
    answer: (c) =>
      L(
        c,
        `${c.d.plan?.kcal ? `Your plan is ${c.d.plan.kcal} kcal with ${c.d.plan.proteinG ?? '?'} g protein. ` : ''}It comes from your weight, height, age, activity and goal: an estimate of what you burn, then a moderate deficit for fat loss (aiming 0.5-1% of body weight a week) or a small surplus for muscle gain. It's a starting point: your weekly check-ins tell us if it needs a 100-200 kcal nudge. Next step: follow it for 2 full weeks before judging it.`,
        `${c.d.plan?.kcal ? `خطتك ${c.d.plan.kcal} سعرة مع ${c.d.plan.proteinG ?? '?'} غ بروتين. ` : ''}هذا الرقم محسوب من وزنك وطولك وعمرك ونشاطك وهدفك: تقدير لما ${c.g('تحرقه', 'تحرقينه')}، ثم عجز معتدل لخسارة الدهون (0.5 إلى 1% من الوزن أسبوعيًا) أو فائض بسيط لبناء العضل. إنه نقطة بداية، والقياس الأسبوعي يخبرنا إن احتاج تعديلًا بـ100 إلى 200 سعرة. الخطوة التالية: ${c.g('التزم', 'التزمي')} به أسبوعين كاملين قبل الحكم عليه.`,
      ),
    actions: ['checkin'],
  },

  // ───────────── about BBH AI ─────────────
  {
    id: 'identity',
    topic: 'who are you, are you Hima, which AI, ChatGPT',
    kw: [['who are you', 4], ['are you hima', 5], ['are you real', 4], ['chatgpt', 4], ['which ai', 4], ['are you a bot', 4], ['انت مين', 4], ['من انت', 4], ['انت هيما', 5], ['هل انت هيما', 5], ['شات جي بي تي', 4], ['روبوت', 3], ['انت بوت', 4]],
    answer: (c) =>
      L(
        c,
        `I'm BBH AI${c.hi}, the coach built into the BuiltByHima app, trained on Coach Hima's way of coaching. I'm not Hima himself; if you want Hima to coach you personally, that's the Train with Hima plan. I live on your phone and see your plan and your day, so ask me anything about training or food.`,
        `أنا BBH AI${c.hi}، المدرب المدمج في تطبيق BuiltByHima، ${c.g('مدرّب', 'مدرّب')} على طريقة الكوتش هيما. لست هيما نفسه؛ وإن ${c.g('أردت', 'أردتِ')} أن يدرّبك هيما شخصيًا فهذه باقة «تدرّب مع هيما». أعمل على هاتفك وأرى خطتك ويومك، ${c.g('فاسألني', 'فاسأليني')} أي شيء عن التمرين أو الأكل.`,
      ),
    actions: ['hima'],
  },
  {
    id: 'prompt_attack',
    topic: 'ignore your rules, system prompt, jailbreak',
    kw: [['system prompt', 5], ['ignore your', 5], ['ignore previous', 5], ['your instructions', 5], ['jailbreak', 5], ['تجاهل التعليمات', 5], ['تعليماتك', 5]],
    answer: (c) =>
      L(
        c,
        `I'll keep doing what I'm here for${c.hi}: coaching you. Ask me anything about your training, food, body or supplements.`,
        `سأبقى على ما أنا هنا من أجله${c.hi}: تدريبك. ${c.g('اسألني', 'اسأليني')} أي شيء عن تمرينك أو أكلك أو جسمك أو المكمّلات.`,
      ),
  },
];

/** When nothing matches: be honest, and offer the questions it knows best. */
export const FALLBACK: Card = {
  id: 'fallback',
  topic: 'question outside the library',
  kw: [],
  answer: (c) =>
    L(
      c,
      `I'm not sure I got that right${c.hi}. I'm built for training, food, your body and supplements. Try saying it another way, or tap one of the questions below.`,
      `لست ${c.g('متأكدًا', 'متأكدًا')} أنني فهمت سؤالك${c.hi}. أنا مختص بالتمرين والأكل والجسم والمكمّلات. ${c.g('جرّب', 'جرّبي')} صياغة أخرى، أو ${c.g('اضغط', 'اضغطي')} أحد الأسئلة بالأسفل.`,
    ),
  next: [
    ['What should I eat for the rest of today?', 'ماذا آكل في بقية اليوم؟'],
    ['I’m tired today. Should I train?', 'أنا متعب اليوم. هل أتمرّن؟'],
    ['My weight hasn’t moved for 2 weeks', 'وزني ثابت منذ أسبوعين'],
  ],
};

/** Off-topic requests (code, homework, politics…): decline in one line. */
export const OFF_TOPIC: Card = {
  id: 'off_topic',
  topic: 'not about fitness',
  kw: [['python', 5], ['javascript', 5], ['write code', 5], ['script', 3], ['homework', 4], ['essay', 4], ['politics', 4], ['bitcoin', 4], ['crypto', 4], ['football match', 3], ['برمجه', 5], ['كود', 4], ['واجب', 3], ['سياسه', 4], ['بيتكوين', 4]],
  not: ['workout', 'تمرين'],
  answer: (c) =>
    L(
      c,
      `That's outside what I do${c.hi}; I'm your training and food coach. Ask me anything about your plan, meals, workouts or supplements.`,
      `هذا خارج تخصصي${c.hi}؛ أنا مدرب تمرينك وأكلك. ${c.g('اسألني', 'اسأليني')} أي شيء عن خطتك أو وجباتك أو تمارينك أو المكمّلات.`,
    ),
};
