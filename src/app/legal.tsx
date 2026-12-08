import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Card, IconBtn, Rise, Row, Seg } from '../components/ui';
import { goBack } from '../data/nav';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

type Part = { h: [string, string]; p: [string, string] };

const PRIVACY: Part[] = [
  { h: ['What we keep', 'ما الذي نحفظه'], p: ['Your account email, your name, the answers you give at sign-up (goal, weight, height, check-in day), your check-ins and progress photos, the sets you log, your meals and water, and your messages with Hima.', 'بريدك الإلكتروني واسمك، وإجاباتك عند التسجيل (الهدف والوزن والطول ويوم المتابعة)، ومتابعاتك وصور تقدّمك، والمجموعات التي تسجّلها، ووجباتك وماءك، ورسائلك مع هيما.'] },
  { h: ['Why', 'لماذا'], p: ['Only to run your plan: so Hima can build and adjust it, and so you can see your progress on any phone you sign in on.', 'فقط لتشغيل خطتك: ليُعدّها هيما ويعدّلها، ولترى تقدّمك على أي هاتف تسجّل الدخول منه.'] },
  { h: ['Who sees it', 'من يطّلع عليها'], p: ['You and your coach. Progress photos are private and are never shared or posted. We do not sell your data or use it for ads.', 'أنت ومدرّبك فقط. صور التقدّم خاصة ولا تُنشر ولا تُشارك. لا نبيع بياناتك ولا نستخدمها للإعلانات.'] },
  { h: ['Where it is kept', 'أين تُحفظ'], p: ['On a secure cloud database (Supabase). Reminders are made on your phone.', 'في قاعدة بيانات سحابية آمنة (Supabase). أما التذكيرات فتُنشأ على هاتفك.'] },
  { h: ['Photos', 'الصور'], p: ['We keep your first check-in photos and your last two check-ins. Older photos are removed; your numbers are kept.', 'نحتفظ بصور متابعتك الأولى وآخر متابعتين. تُحذف الصور الأقدم، وتبقى أرقامك.'] },
  { h: ['Delete everything', 'حذف كل شيء'], p: ['Profile › Delete account removes your account and all your data.', 'من الملف الشخصي › حذف الحساب يُحذف حسابك وكل بياناتك.'] },
];

const TERMS: Part[] = [
  { h: ['Not medical advice', 'ليست نصيحة طبية'], p: ['Plans, calories and body-fat numbers are guidance for healthy adults. Talk to a doctor before starting if you have a health condition, an injury or are pregnant.', 'الخطط والسعرات ونسبة الدهون إرشادات للبالغين الأصحاء. استشر طبيبك قبل البدء إن كانت لديك حالة صحية أو إصابة أو كنتِ حاملًا.'] },
  { h: ['Train safely', 'تدرّب بأمان'], p: ['Use a weight you can control, warm up, and stop if something hurts. You train at your own risk.', 'استخدم وزنًا تتحكم به، وسخّن جيدًا، وتوقّف إن شعرت بألم. أنت مسؤول عن تدريبك.'] },
  { h: ['Your account', 'حسابك'], p: ['One account per person, used on one phone at a time. Keep your login to yourself.', 'حساب واحد لكل شخص، يُستخدم على هاتف واحد في كل مرة. لا تشارك بيانات دخولك.'] },
  { h: ['Coaching', 'التدريب'], p: ['A coaching package runs for the weeks shown in your profile. Hima replies to check-ins and messages as soon as he can.', 'تستمر باقة التدريب للأسابيع الظاهرة في ملفك الشخصي. يردّ هيما على المتابعات والرسائل في أقرب وقت.'] },
  { h: ['Community', 'المجتمع'], p: ['Nothing is posted for you without your tap. Be kind; posts that insult or harm others are removed.', 'لا يُنشر شيء باسمك دون أن تضغط بنفسك. كن لطيفًا؛ تُحذف المنشورات المسيئة.'] },
];

// Privacy and terms, readable inside the app (in the person's language)
export default function Legal() {
  const { lang } = useApp();
  const ar = lang === 'ar' ? 1 : 0;
  const [tab, setTab] = useState<'privacy' | 'terms'>(useLocalSearchParams<{ tab?: string }>().tab === 'terms' ? 'terms' : 'privacy');
  const parts = tab === 'privacy' ? PRIVACY : TERMS;
  return (
    <Screen gap={12}>
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} label="back" />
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
              {x.p[ar]}
            </Txt>
          </Card>
        </Rise>
      ))}
    </Screen>
  );
}
