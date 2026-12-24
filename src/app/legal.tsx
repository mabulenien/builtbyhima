import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Card, IconBtn, Press, Rise, Row, Seg } from '../components/ui';
import { goBack } from '../data/nav';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// `pc` replaces `p` for people coached 1-on-1 by Hima (they share their data with a coach; self-coached people don't)
type Part = { h: [string, string]; p: [string, string]; pc?: [string, string] };

/**
 * Where people write to us (privacy questions, problems, reports).
 * OWNER: confirm this mailbox exists and is read before release (App Review may write to it).
 */
export const SUPPORT_EMAIL = 'support@builtbyhima.com';
/** A mailto: link to support with a subject line. */
export const supportMailto = (subject = 'BBH') => `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;

// Keep this in step with docs/privacy-policy.md (the same text for the website).
const PRIVACY: Part[] = [
  {
    h: ['What we keep', 'ما الذي نحفظه'],
    p: [
      'Your email, your name, your sign-up answers (goal, weight, height, check-in day), your check-ins and progress photos, the sets you log, your meals and water, your InBody numbers, and your subscription status.',
      'بريدك الإلكتروني واسمك، وإجاباتك عند التسجيل (الهدف والوزن والطول ويوم المتابعة)، ومتابعاتك وصور تقدّمك، والمجموعات التي تسجّلها، ووجباتك وماءك، وأرقام InBody، وحالة اشتراكك.',
    ],
    pc: [
      'Your email, your name, your sign-up answers (goal, weight, height, check-in day), your check-ins and progress photos, the sets you log, your meals and water, your InBody numbers, your subscription status, and your chat with Hima (messages, photos and voice notes).',
      'بريدك الإلكتروني واسمك، وإجاباتك عند التسجيل (الهدف والوزن والطول ويوم المتابعة)، ومتابعاتك وصور تقدّمك، والمجموعات التي تسجّلها، ووجباتك وماءك، وأرقام InBody، وحالة اشتراكك، ومحادثتك مع هيما (الرسائل والصور والرسائل الصوتية).',
    ],
  },
  {
    h: ['Why', 'لماذا'],
    p: [
      'Only to run the app for you: your plan, your progress on any phone you sign in on, and your reminders. We do not sell your data, and we do not use it for ads or tracking.',
      'فقط لتشغيل التطبيق لك: خطتك، وتقدّمك على أي هاتف تسجّل الدخول منه، وتذكيراتك. لا نبيع بياناتك، ولا نستخدمها للإعلانات أو للتتبّع.',
    ],
    pc: [
      'Only to run your coaching: so Hima can build and adjust your plan and answer you, and so you see your progress on any phone you sign in on. We do not sell your data, and we do not use it for ads or tracking.',
      'فقط لتشغيل تدريبك: ليُعدّ هيما خطتك ويعدّلها ويردّ عليك، ولترى تقدّمك على أي هاتف تسجّل الدخول منه. لا نبيع بياناتك، ولا نستخدمها للإعلانات أو للتتبّع.',
    ],
  },
  {
    h: ['Who sees it', 'من يطّلع عليها'],
    p: [
      'Only you. Your progress photos are private. Nothing goes to the community unless you join it and post it yourself (see Community).',
      'أنت فقط. صور تقدّمك خاصة. لا يذهب شيء إلى المجتمع إلا إذا انضممت إليه ونشرته بنفسك (انظر «المجتمع»).',
    ],
    pc: [
      'You and your coach, Hima. Your progress photos are private to you and him. Nothing goes to the community unless you join it and post it yourself (see Community).',
      'أنت ومدرّبك هيما فقط. صور تقدّمك خاصة بك وبه. لا يذهب شيء إلى المجتمع إلا إذا انضممت إليه ونشرته بنفسك (انظر «المجتمع»).',
    ],
  },
  {
    h: ['Community (optional)', 'المجتمع (اختياري)'],
    p: [
      'Joining is your choice. Members see the display name you pick, the posts you share (photos, captions, before/after pictures and numbers), cheers, and your place on the weekly leaderboard. Your progress and your health numbers (steps, calories) are on the leaderboard only if you turn those switches on. Leaving the community deletes your posts and their photos.',
      'الانضمام اختياري. يرى الأعضاء الاسم الذي تختاره، والمنشورات التي تشاركها (الصور والتعليقات وصور قبل وبعد والأرقام)، والتشجيعات، وترتيبك في الترتيب الأسبوعي. لا يظهر تقدّمك ولا أرقامك الصحية (الخطوات والسعرات) في الترتيب إلا إذا فعّلت ذلك بنفسك. عند مغادرة المجتمع تُحذف منشوراتك وصورها.',
    ],
  },
  {
    h: ['Apple Health / Health Connect', 'Apple Health و Health Connect'],
    p: [
      'Only if you allow it, we read steps, active energy, workout heart rate, sleep, resting heart rate, heart rate variability and exercise minutes. They are saved on our server to show your activity and recovery on your devices. They are shared on the leaderboard only if you turn that on, and never used for ads or given to anyone else.',
      'فقط إذا سمحت بذلك، نقرأ الخطوات والطاقة النشطة ونبض التمرين والنوم ونبض الراحة وتقلّب النبض ودقائق التمرين. تُحفظ على خادمنا لعرض نشاطك وتعافيك على أجهزتك. ولا تظهر في الترتيب إلا إذا فعّلت ذلك، ولا تُستخدم للإعلانات ولا تُعطى لأي أحد.',
    ],
    pc: [
      'Only if you allow it, we read steps, active energy, workout heart rate, sleep, resting heart rate, heart rate variability and exercise minutes. They are saved on our server so you and your coach can see your activity and recovery. They are shared on the leaderboard only if you turn that on, and never used for ads or given to anyone else.',
      'فقط إذا سمحت بذلك، نقرأ الخطوات والطاقة النشطة ونبض التمرين والنوم ونبض الراحة وتقلّب النبض ودقائق التمرين. تُحفظ على خادمنا لتراها أنت ومدرّبك. ولا تظهر في الترتيب إلا إذا فعّلت ذلك، ولا تُستخدم للإعلانات ولا تُعطى لأي أحد.',
    ],
  },
  {
    h: ['Food labels and InBody sheets', 'ملصقات الطعام وأوراق InBody'],
    p: [
      'Nutrition Facts labels and InBody sheets are read on your phone. The photo is not uploaded; only the numbers you keep are saved.',
      'تُقرأ ملصقات القيم الغذائية وأوراق InBody على هاتفك. لا تُرفع الصورة، وتُحفظ فقط الأرقام التي تختار الاحتفاظ بها.',
    ],
  },
  {
    h: ['BBH AI', 'BBH AI'],
    p: [
      'BBH AI (the AI coach chat and the meal photo scan) runs on your phone. Your questions, the summary of your day it uses (plan, meals and workout today, weight, goal, sex, age) and your meal photos are not sent to us or to any outside AI company. Your AI chat is kept on your phone only; clear it in the chat at any time. Deleting the app removes it.',
      'يعمل BBH AI (محادثة المدرب الذكي ومسح صورة الوجبة) على هاتفك. لا تُرسل أسئلتك ولا ملخص يومك الذي يستخدمه (الخطة ووجبات اليوم وتمرينه والوزن والهدف والجنس والعمر) ولا صور وجباتك إلينا أو إلى أي شركة ذكاء اصطناعي خارجية. تُحفظ محادثتك مع المدرب الذكي على هاتفك فقط، ويمكنك مسحها من المحادثة في أي وقت، وتُحذف بحذف التطبيق.',
    ],
  },
  {
    h: ['BBH AI meal estimates', 'تقديرات BBH AI للوجبات'],
    p: [
      'The meal photo scan uses Grape 1, an open food model by Canivel LLC (NommAI), under the BigScience Open RAIL-M licence. Its calories and macros are approximate estimates from a photo, not measurements, and not medical or dietetic advice. You may not use them to dose insulin or any medicine, for clinical or medical diets (such as diabetic, renal or eating-disorder care), or to make medical decisions about anyone. By using the scan you agree to these limits.',
      'يستخدم مسح صورة الوجبة نموذج الطعام المفتوح Grape 1 من شركة Canivel LLC (NommAI) بموجب ترخيص BigScience Open RAIL-M. السعرات والماكروز التي يعطيها تقديرات تقريبية من صورة، وليست قياساً، وليست نصيحة طبية أو غذائية علاجية. لا يجوز استخدامها لتحديد جرعة الإنسولين أو أي دواء، ولا للحميات الطبية أو العلاجية (مثل رعاية السكري أو الكلى أو اضطرابات الأكل)، ولا لاتخاذ قرارات طبية تخص أي شخص. باستخدامك المسح توافق على هذه الحدود.',
    ],
  },
  {
    h: ['Payments', 'الدفع'],
    p: [
      'Subscriptions are paid through Apple. We receive the subscription details (which plan, when it renews or ends), never your card.',
      'يتم دفع الاشتراكات عبر Apple. نستلم تفاصيل الاشتراك (أي باقة ومتى تتجدّد أو تنتهي) فقط، ولا نرى بطاقتك أبداً.',
    ],
  },
  {
    h: ['Where it is kept', 'أين تُحفظ'],
    p: [
      'On a secure cloud database and file storage (Supabase). Reminders are made on your phone.',
      'في قاعدة بيانات ومساحة تخزين سحابية آمنة (Supabase). أما التذكيرات فتُنشأ على هاتفك.',
    ],
  },
  {
    h: ['Photos', 'الصور'],
    p: [
      'We keep your first check-in photos and your last two check-ins. Older photos are removed; your numbers are kept.',
      'نحتفظ بصور متابعتك الأولى وآخر متابعتين. تُحذف الصور الأقدم، وتبقى أرقامك.',
    ],
  },
  {
    h: ['Delete everything', 'حذف كل شيء'],
    p: [
      'In Profile (or on the plans page you see when you have no plan), tap “Delete my account” to remove your account, your data and all your photos and files for good. An Apple subscription is not cancelled by this: cancel it in Settings > Apple ID > Subscriptions.',
      'في الملف الشخصي (أو في صفحة الباقات التي تظهر عندما لا تكون لديك باقة)، اضغط «حذف حسابي» لحذف حسابك وبياناتك وكل صورك وملفاتك نهائياً. لا يُلغي ذلك اشتراك Apple: ألغِه من الإعدادات ثم Apple ID ثم الاشتراكات.',
    ],
  },
  {
    h: ['Questions', 'أسئلة'],
    p: [
      `Write to ${SUPPORT_EMAIL} for any privacy question or to ask for a copy of your data.`,
      `راسلنا على ${SUPPORT_EMAIL} لأي سؤال عن الخصوصية أو لطلب نسخة من بياناتك.`,
    ],
  },
];

export const POLICY_URL = 'https://docs.google.com/document/d/1Xq1Ri5zQLXCSGZmzGyEHsHQpETPZu4Fy2UXcZ0Hj7N8/view';

const TERMS: Part[] = [
  { h: ['Not medical advice', 'ليست نصيحة طبية'], p: ['Plans, calories and body-fat numbers are guidance for healthy adults. Talk to a doctor before starting if you have a health condition, an injury or are pregnant.', 'الخطط والسعرات ونسبة الدهون إرشادات للبالغين الأصحاء. استشر طبيبك قبل البدء إن كانت لديك حالة صحية أو إصابة أو كنتِ حاملًا.'] },
  { h: ['Train safely', 'تدرّب بأمان'], p: ['Use a weight you can control, warm up, and stop if something hurts. You train at your own risk.', 'استخدم وزنًا تتحكم به، وسخّن جيدًا، وتوقّف إن شعرت بألم. أنت مسؤول عن تدريبك.'] },
  { h: ['Your account', 'حسابك'], p: ['One account per person, used on one phone at a time. Keep your login to yourself.', 'حساب واحد لكل شخص، يُستخدم على هاتف واحد في كل مرة. لا تشارك بيانات دخولك.'] },
  { h: ['Subscriptions', 'الاشتراكات'], p: ['Paid through your Apple ID. A subscription renews automatically unless you cancel at least 24 hours before the period ends. Manage or cancel it in your App Store settings.', 'يتم الدفع عبر حساب Apple ID. يتجدّد الاشتراك تلقائياً ما لم تُلغِه قبل نهاية المدة بـ 24 ساعة على الأقل. يمكنك إدارته أو إلغاؤه من إعدادات App Store.'] },
  { h: ['Coaching', 'التدريب'], p: ['A coaching package runs for the weeks shown in your profile. Hima replies to check-ins and messages as soon as he can.', 'تستمر باقة التدريب للأسابيع الظاهرة في ملفك الشخصي. يردّ هيما على المتابعات والرسائل في أقرب وقت.'] },
  { h: ['Community', 'المجتمع'], p: ['Nothing is posted for you without your tap. Be kind; posts that insult or harm others are removed. A reported post is hidden for everyone until we review it, and you can block anyone.', 'لا يُنشر شيء باسمك دون أن تضغط بنفسك. كن لطيفًا؛ تُحذف المنشورات المسيئة. يُخفى المنشور المُبلَّغ عنه عن الجميع إلى أن نراجعه، ويمكنك حظر أي شخص.'] },
];

// Privacy and terms, readable inside the app (in the person's language)
export default function Legal() {
  const { lang, coached } = useApp();
  const ar = lang === 'ar' ? 1 : 0;
  const [tab, setTab] = useState<'privacy' | 'terms'>(useLocalSearchParams<{ tab?: string }>().tab === 'terms' ? 'terms' : 'privacy');
  const parts = tab === 'privacy' ? PRIVACY : TERMS;
  return (
    <Screen gap={12}>
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} />
        <Seg
          value={tab}
          onChange={setTab}
          options={[
            { value: 'privacy', label: ar ? 'الخصوصية' : 'Privacy' },
            { value: 'terms', label: ar ? 'الشروط' : 'Terms' },
          ]}
        />
        <View style={{ width: sc(38) }} />
      </Row>
      {parts.map((x, i) => (
        <Rise key={`${tab}${i}`} i={i}>
          <Card>
            <Txt w={800} size={14}>
              {x.h[ar]}
            </Txt>
            <Txt size={12.5} muted style={{ marginTop: sc(4), lineHeight: sc(19) }}>
              {(coached && x.pc ? x.pc : x.p)[ar]}
            </Txt>
          </Card>
        </Rise>
      ))}
      <Press onPress={() => Linking.openURL(supportMailto(tab === 'privacy' ? 'Privacy' : 'Support'))} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Txt size={12.5} w={700} lime align="center" style={{ textDecorationLine: 'underline' }}>
          {ar ? 'تواصل معنا / أبلغ عن مشكلة' : 'Contact us / Report a problem'}
        </Txt>
        <Txt size={11} muted align="center">
          {SUPPORT_EMAIL}
        </Txt>
      </Press>
      <Press onPress={() => Linking.openURL(POLICY_URL)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Txt size={12} w={700} muted align="center" style={{ textDecorationLine: 'underline' }}>
          {ar ? 'اقرأ السياسة الكاملة والشروط' : 'Read the full policy and terms'}
        </Txt>
      </Press>
    </Screen>
  );
}
