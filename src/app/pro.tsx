import { router } from 'expo-router';
import { getLocales } from 'expo-localization';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row } from '../components/ui';
import { goBack } from '../data/nav';
import { startTrial } from '../lib/device';
import { useData } from '../state/data';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

// Packages and prices (agreed 2026-11-30). Two ways to use the app:
//  · Train with Hima: 1:1 coaching, paid per 3 months.
//  · Coach yourself: the app guides you, monthly or yearly.
// Paying is not switched on yet: the buttons only say so.

const TEXT = {
  title: ['Choose your plan', 'اختر باقتك'],
  hima: ['Train with Hima', 'تدرّب مع هيما'],
  self: ['Coach yourself', 'درّب نفسك'],
  himaSub: ['1:1 coaching. Hima builds your plan and follows you every week.', 'تدريب شخصي. هيما يضع خطتك ويتابعك كل أسبوع.'],
  selfSub: ['You build your own plan and the app guides you step by step.', 'تبني خطتك بنفسك والتطبيق يرشدك خطوة بخطوة.'],
  h1: ['Workout and meal plan made for you by Hima', 'خطة تمرين ووجبات يضعها هيما لك'],
  h2: ['Weekly check-in and plan changes', 'متابعة أسبوعية وتعديل الخطة'],
  h3: ['Chat with Hima for questions and form checks', 'محادثة مع هيما للأسئلة وتصحيح الأداء'],
  h4: ['Everything in Coach yourself', 'كل ما في باقة درّب نفسك'],
  s1: ['Build your own workout, abs and cardio', 'ابنِ تمرينك وتمارين البطن والكارديو'],
  s2: ['Your calories and meals, with barcode scan', 'سعراتك ووجباتك مع مسح الباركود'],
  s3: ['Live 3D exercise demos', 'عرض ثلاثي الأبعاد للتمارين'],
  s4: ['Progress tracking and photos', 'متابعة التقدّم والصور'],
  months3: ['3 months', '3 أشهر'],
  per3: ['/3 months', '/3 أشهر'],
  himaEq: ['works out to about {x} a month', 'أي نحو {x} شهرياً'],
  yearly: ['Yearly', 'سنوي'],
  yearlyD: ['7 days free, then {x} every year', '7 أيام مجاناً، ثم {x} سنوياً'],
  yearlyEq: ['works out to {x} a month', 'أي {x} شهرياً'],
  monthly: ['Monthly', 'شهري'],
  monthlyD: ['Billed every month', 'يُجدَّد كل شهر'],
  perYear: ['/year', '/سنة'],
  perMonth: ['/month', '/شهر'],
  save: ['SAVE 48%', 'وفّر 48%'],
  joinHima: ['Start with Hima', 'ابدأ مع هيما'],
  trial: ['Start my free week', 'جرّب أسبوعاً مجاناً'],
  subMonthly: ['Subscribe monthly', 'اشترك شهرياً'],
  fineHima: ['One payment for 3 months of coaching. Renew when it ends.', 'دفعة واحدة لثلاثة أشهر من التدريب. جدّد عند انتهائها.'],
  fineSelf: ['Cancel anytime in Settings.', 'يمكنك الإلغاء في أي وقت من الإعدادات.'],
  soon: ['Payment is not open yet. It is coming soon.', 'الدفع غير متاح بعد. سيتوفر قريباً.'],
  restore: ['Restore purchases', 'استعادة الاشتراك'],
  trialOn: ['Your free week has started. It ends on {x}.', 'بدأ أسبوعك المجاني. ينتهي في {x}.'],
  trialUsed: ['This phone or this email already had a free week. You can still subscribe.', 'حصل هذا الهاتف أو هذا البريد على أسبوع مجاني من قبل. يمكنك الاشتراك مباشرة.'],
  trialSignIn: ['Make your account first, then start your free week.', 'أنشئ حسابك أولاً، ثم ابدأ أسبوعك المجاني.'],
  trialNote: ['One free week per person and per phone.', 'أسبوع مجاني واحد لكل شخص ولكل هاتف.'],
  terms: ['Terms · Privacy', 'الشروط · الخصوصية'],
} as const;

export default function Pro() {
  const { c, n, showToast, lang, coached } = useApp();
  const d = useDir();
  const L = (k: keyof typeof TEXT, x?: string) => TEXT[k][lang === 'ar' ? 1 : 0].replace('{x}', x ?? '');
  const [pack, setPack] = useState<'hima' | 'self'>(coached ? 'hima' : 'self');
  const [plan, setPlan] = useState<'yearly' | 'monthly'>('yearly');
  const { session } = useData();
  // The free week: one per person and per phone (checked on our server, and Apple / Google
  // also give an introductory offer only once per store account).
  const trial = async () => {
    if (!session) return showToast(L('trialSignIn'));
    const r = await startTrial();
    if (r.ok && r.endsAt) showToast(L('trialOn', new Date(r.endsAt).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long' })));
    else if (r.error === 'used') showToast(L('trialUsed'));
    else showToast(L('soon'));
  };
  // Egypt pays in pounds, everyone else in dollars
  const egypt = getLocales()[0]?.regionCode === 'EG';
  const egp = (v: string) => (lang === 'ar' ? `${v} ج.م` : `EGP ${v}`);
  const himaPrice = egypt ? egp('4,500') : '$199';
  const himaMonth = egypt ? egp('1,500') : '$66';

  const tab = (id: 'hima' | 'self') => {
    const on = pack === id;
    return (
      <Press style={{ flex: 1 }} onPress={() => setPack(id)} accessibilityLabel={L(id)}>
        <View style={{ borderRadius: 999, paddingVertical: sc(10), alignItems: 'center', backgroundColor: on ? c.lime : 'transparent' }}>
          <Txt w={800} size={12.5} color={on ? c.onLime : c.muted}>
            {L(id)}
          </Txt>
        </View>
      </Press>
    );
  };

  const priceCard = (on: boolean, onPress: (() => void) | undefined, title: string, sub: string, price: string, per: string, note?: string, badge?: string) => (
    <Press onPress={onPress}>
      <View>
        <Card padV={12} padH={14} style={{ borderWidth: 2 }} border={on ? c.limeText : 'transparent'}>
          <Row between>
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {title}
              </Txt>
              <Txt size={11} muted>
                {n(sub)}
              </Txt>
              {note ? (
                <Txt size={11} lime>
                  {n(note)}
                </Txt>
              ) : null}
            </View>
            <View>
              <Txt v="num" size={18} align="end">
                {n(price)}
              </Txt>
              <Txt size={11} muted align="end">
                {per}
              </Txt>
            </View>
          </Row>
        </Card>
        {badge ? (
          <View style={{ position: 'absolute', top: -sc(9), [d.end]: sc(12), backgroundColor: c.lime, borderRadius: 999, paddingVertical: sc(3), paddingHorizontal: sc(9) }}>
            <Txt w={700} size={10} color={c.onLime}>
              {n(badge)}
            </Txt>
          </View>
        ) : null}
      </View>
    </Press>
  );

  const hima = pack === 'hima';
  const features = hima ? (['h1', 'h2', 'h3', 'h4'] as const) : (['s1', 's2', 's3', 's4'] as const);

  return (
    <Screen
      gap={12}
      footer={
        <View style={{ gap: sc(10) }}>
          <Btn title={hima ? L('joinHima') : L(plan === 'yearly' ? 'trial' : 'subMonthly')} onPress={hima || plan !== 'yearly' ? () => showToast(L('soon')) : trial} />
          <Txt size={9.5} muted align="center" style={{ lineHeight: sc(14) }}>
            {hima ? L('fineHima') : `${L('fineSelf')} ${L('trialNote')}`}
          </Txt>
          <Press onPress={() => router.push('/legal' as never)}>
            <Txt size={10.5} w={600} muted align="center" style={{ textDecorationLine: 'underline' }}>
              {L('terms')}
            </Txt>
          </Press>
        </View>
      }
    >
      <Row between style={{ marginTop: sc(8) }}>
        <IconBtn name="close" onPress={goBack} label="close" />
        {hima ? (
          <View />
        ) : (
          <Press onPress={() => showToast(L('soon'))}>
            <Txt size={11} muted>
              {L('restore')}
            </Txt>
          </Press>
        )}
      </Row>

      <Rise i={0} style={{ alignItems: 'center', gap: sc(8), marginTop: sc(2) }}>
        <Logo kind="mark" height={28} />
        <Txt v="display" size={28} align="center">
          {L('title')}
        </Txt>
      </Rise>

      {/* the two packages */}
      <View style={{ flexDirection: d.row, padding: 4, borderRadius: 999, backgroundColor: c.panel2 }}>
        {tab('hima')}
        {tab('self')}
      </View>

      <Rise key={pack} i={1} style={{ gap: sc(10) }}>
        <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
          {hima ? L('himaSub') : L('selfSub')}
        </Txt>
        {features.map((k) => (
          <Row key={k}>
            <Icon name="check" size={sc(16)} color={c.limeText} />
            <Txt w={700} size={13} style={{ flex: 1 }}>
              {L(k)}
            </Txt>
          </Row>
        ))}
      </Rise>

      <View style={{ gap: sc(12), marginTop: sc(6) }}>
        {hima ? (
          priceCard(true, undefined, L('months3'), L('himaEq', himaMonth), himaPrice, L('per3'))
        ) : (
          <>
            {priceCard(plan === 'yearly', () => setPlan('yearly'), L('yearly'), L('yearlyD', '$49.99'), '$49.99', L('perYear'), L('yearlyEq', '$4.17'), L('save'))}
            {priceCard(plan === 'monthly', () => setPlan('monthly'), L('monthly'), L('monthlyD'), '$7.99', L('perMonth'))}
          </>
        )}
      </View>
    </Screen>
  );
}
