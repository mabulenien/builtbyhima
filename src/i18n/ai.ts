// Text for the Coach yourself AI coach chat (Dec 24), in English and Modern Standard Arabic
// ("white Arabic", written as Arabic, not translated word for word).

import { useUI } from '../state/app';

const text = {
  title: ['BBH AI Coach', 'مدرب BBH الذكي'],
  sub: ['BBH AI · trained on Hima’s way, any time', 'BBH AI · على طريقة هيما، في أي وقت'],
  myPlans: ['My plans', 'برامجي'],
  hello: ['Hi {name}. Ask me anything about your training or food.', 'أهلًا {name}. اسألني أي شيء عن تمرينك أو أكلك.'],
  helloNoName: ['Hi. Ask me anything about your training or food.', 'أهلًا بك. اسألني أي شيء عن تمرينك أو أكلك.'],
  helloD: [
    'I see your plan, today’s meals and your workout, so the answer fits your day, not anyone’s.',
    'أرى خطتك ووجبات اليوم وتمرينك، فيأتي الرد على مقاس يومك أنت.',
  ],
  typeMsg: ['Ask your coach…', 'اسأل مدربك…'],
  thinking: ['Thinking about your day…', 'أفكّر في يومك…'],
  left: ['{n} questions left today', 'الأسئلة المتبقية اليوم: {n}'],
  limit: ['That’s today’s questions. Your coach is back tomorrow.', 'انتهت أسئلة اليوم. مدربك معك من جديد غدًا.'],
  notReady: ['The AI coach is being switched on. Try again a bit later.', 'جارٍ تشغيل المدرب الذكي. حاول بعد قليل.'],
  offline: ['No connection. Your message was not sent.', 'لا يوجد اتصال. لم تُرسل رسالتك.'],
  failed: ['Not sent. Tap to try again.', 'لم تُرسل. اضغط للمحاولة مرة أخرى.'],
  locked: ['Your AI coach comes with Coach yourself.', 'المدرب الذكي جزء من اشتراك درّب نفسك.'],
  lockedBtn: ['See plans', 'عرض الباقات'],
  aiNote: ['BBH AI. Not medical advice: for pain, illness or medicine, ask a doctor.', 'BBH AI. ليس نصيحة طبية: في الألم أو المرض أو الدواء استشر طبيبًا.'],
  clear: ['Clear chat', 'مسح المحادثة'],
  clearQ: ['Clear the chat and what the coach remembers about you?', 'مسح المحادثة وما يتذكره المدرب عنك؟'],
  clearYes: ['Clear', 'مسح'],
  cancel: ['Cancel', 'إلغاء'],
  remembers: ['Remembers', 'يتذكّر'],

  // permission before the first question (App Store 5.1.2(i): say what is sent, to whom, and ask first)
  consentT: ['Before your first question', 'قبل سؤالك الأول'],
  consentD: [
    'To answer you, BBH AI sends your question and a summary of your day to our AI provider, Anthropic: your plan (calories, protein, meals, today’s workout), what you ate and trained today, your weight, goal, sex and age, and what the coach remembers from your chats. Not your photos, email or payment details. Anthropic uses it only to write the answer and does not use it to train its AI. Your chat is saved in your account; you can clear it any time.',
    'ليجيبك، يرسل BBH AI سؤالك وملخصًا عن يومك إلى مزوّد الذكاء الاصطناعي لدينا، شركة Anthropic: خطتك (السعرات والبروتين والوجبات وتمرين اليوم)، وما أكلته وتمرّنته اليوم، ووزنك وهدفك وجنسك وعمرك، وما يتذكّره المدرب من محادثاتك. لا تُرسل صورك ولا بريدك ولا بيانات الدفع. تستخدمها Anthropic لكتابة الرد فقط ولا تدرّب عليها ذكاءها الاصطناعي. تُحفظ محادثتك في حسابك ويمكنك مسحها في أي وقت.',
  ],
  consentYes: ['Allow and start', 'أوافق وابدأ'],
  consentNo: ['Not now', 'ليس الآن'],

  // buttons the coach can put under an answer
  a_makeup: ['Make it up', 'رجّعها'],
  a_quick_add: ['Log food', 'سجّل أكلك'],
  a_water: ['Water', 'الماء'],
  a_today_workout: ['Today’s workout', 'تمرين اليوم'],
  a_cardio: ['Start a walk', 'ابدأ المشي'],
  a_build_workout: ['Edit my workout', 'عدّل تمريني'],
  a_build_meals: ['Edit my meals', 'عدّل وجباتي'],
  a_swap_food: ['Food & swaps', 'الأكل والبدائل'],
  a_checkin: ['Check-in', 'القياس الأسبوعي'],
  a_progress: ['My progress', 'تقدّمي'],
  a_supplements: ['Supplements', 'المكمّلات'],
  a_hima: ['Train with Hima', 'تدرّب مع هيما'],

  // starter questions, grouped by the moment
  g_now: ['Right now', 'الآن'],
  g_food: ['Food', 'الأكل'],
  g_train: ['Training', 'التمرين'],
  g_more: ['Body & supplements', 'الجسم والمكمّلات'],
  q_tired: ['I’m tired today. Should I train?', 'أنا متعب اليوم. هل أتمرّن؟'],
  q_short: ['I only have 20 minutes', 'عندي 20 دقيقة فقط'],
  q_missedMeal: ['I missed a meal. What now?', 'فاتتني وجبة. ماذا أفعل؟'],
  q_ateMuch: ['I ate too much today', 'أكلت كثيرًا اليوم'],
  q_hungryNight: ['I’m hungry at night', 'أجوع في الليل'],
  q_eatingOut: ['I’m eating out tonight', 'سآكل خارج البيت الليلة'],
  q_left: ['What should I eat for the rest of today?', 'ماذا آكل في بقية اليوم؟'],
  q_sore: ['I’m very sore. Train or rest?', 'عضلاتي متألمة جدًا. أتمرّن أم أرتاح؟'],
  q_swapEx: ['The machine is busy. What do I do instead?', 'الجهاز مشغول. ما البديل؟'],
  q_form: ['How do I feel my chest working?', 'كيف أشعر بعضلة الصدر وهي تعمل؟'],
  q_scale: ['The scale went up. Why?', 'الميزان زاد. لماذا؟'],
  q_plateau: ['My weight hasn’t moved for 2 weeks', 'وزني ثابت منذ أسبوعين'],
  q_creatine: ['Do I need creatine?', 'هل أحتاج الكرياتين؟'],
  q_whey: ['Is whey protein necessary?', 'هل بروتين الواي ضروري؟'],
  q_fellOff: ['I stopped for a while. How do I start again?', 'توقفت فترة. كيف أبدأ من جديد؟'],
  q_morning: ['Should I train fasted in the morning?', 'هل أتمرّن صائمًا في الصباح؟'],
  q_lateWorkout: ['It’s late. Is it too late to train?', 'الوقت متأخر. هل فات وقت التمرين؟'],
} as const;

export type AiKey = keyof typeof text;

export function useAi() {
  const { lang } = useUI();
  return (key: AiKey, vars?: Record<string, string | number>) => {
    let s: string = text[key][lang === 'ar' ? 1 : 0];
    if (vars) for (const v of Object.keys(vars)) s = s.replaceAll(`{${v}}`, String(vars[v]));
    return s;
  };
}
