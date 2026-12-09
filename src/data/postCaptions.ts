// Headlines drawn on a community post picture. "New caption" swaps to the next one.
// The Arabic lines are written for Arabic readers (Modern Standard Arabic), not translated.
import type { ShotKind } from '../components/PostShot';

const EN: Record<ShotKind, string[]> = {
  workout: [
    'Showed up. Did the work.',
    'Another session in the bank.',
    'Stronger than yesterday.',
    "Today's work is tomorrow's body.",
    'No excuses today.',
    'One more brick in the wall.',
    'Done. Logged. Proud.',
    'The hard part was starting.',
  ],
  meal: [
    'Fuel, not filler.',
    'Eating for the goal.',
    'Abs are built in the kitchen too.',
    'On plan, and enjoying it.',
    'Real food. Real results.',
    'Every meal is a vote for the body I want.',
    'Protein first, always.',
    'Good food, good progress.',
  ],
  before_after: [
    'Same person. New habits.',
    'Proof that consistency works.',
    "It didn't happen overnight.",
    'From day one to today.',
    'Slow progress is still progress.',
    'Worth every early morning.',
    'Built, not bought.',
    'Trust the process. It works.',
  ],
  proof: [
    'Showed up again.',
    'Consistency is my superpower.',
    'Day by day, it adds up.',
    'Promise kept.',
    'Not perfect. Present.',
    'Small steps, every day.',
    'The streak lives on.',
    'I said I would. I did.',
  ],
};

const AR: Record<ShotKind, string[]> = {
  workout: [
    'حضرتُ وأنجزتُ تمريني.',
    'حصة جديدة في رصيدي.',
    'أقوى من الأمس.',
    'تعب اليوم هو جسم الغد.',
    'لا أعذار اليوم.',
    'خطوة أخرى نحو هدفي.',
    'انتهيت، وسجّلت، وأنا فخور.',
    'أصعب ما في الأمر كان البداية.',
  ],
  meal: [
    'طعام يبني، لا يملأ فقط.',
    'آكل من أجل هدفي.',
    'العضلات تُبنى في المطبخ أيضًا.',
    'وجبة على الخطة، وضمير مرتاح.',
    'طعام حقيقي، نتائج حقيقية.',
    'كل وجبة خطوة نحو الجسم الذي أريده.',
    'البروتين أولًا دائمًا.',
    'ألتزم بخطتي حتى على المائدة.',
  ],
  before_after: [
    'الشخص نفسه، بعادات جديدة.',
    'الدليل على أن الاستمرار ينجح.',
    'لم يحدث هذا بين ليلة وضحاها.',
    'من اليوم الأول إلى اليوم.',
    'التقدم البطيء يبقى تقدمًا.',
    'يستحق كل صباح باكر.',
    'جسم يُبنى، لا يُشترى.',
    'ثق بالطريق، فهو يوصلك.',
  ],
  proof: [
    'حضرتُ مرة أخرى.',
    'الاستمرار هو سرّي.',
    'يومًا بعد يوم، تتراكم النتائج.',
    'وعدتُ ووفيت.',
    'لستُ مثاليًا، لكني حاضر.',
    'خطوات صغيرة كل يوم.',
    'السلسلة مستمرة.',
    'قلتُ سأفعل، وفعلت.',
  ],
};

/** the i-th headline for this kind (wraps around) */
export function postHeadline(kind: ShotKind, lang: 'en' | 'ar', i: number): string {
  const list = (lang === 'ar' ? AR : EN)[kind];
  return list[((i % list.length) + list.length) % list.length];
}
