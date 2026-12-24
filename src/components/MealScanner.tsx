// Full-screen meal photo scan (owner, Dec 24): for eating out or any plate without a label. The person takes one
// photo from above and answers two quick taps (oil, where it's from). BBH AI works it out on the phone itself
// (src/lib/mealScan.ts): each food with its grams, calories and macros. Nothing is sent anywhere, so there is no
// permission screen. The result opens as an editable list in "I ate something else", so any food or amount can be
// fixed before it counts. Tips on how to take the photo are shown over the camera.
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { scanMeal, type Scan, type ScanError, type ScanHints } from '../lib/mealScan';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, IconBtn, Row, success } from './ui';

const INK = '#030A0D';
const LIME = '#D4FF3F';
const GLASS = 'rgba(3,10,13,0.72)';

type Step = 'shoot' | 'ask' | 'busy';

export function MealScanner({ onDone, onClose }: { onDone: (s: Scan) => void; onClose: () => void }) {
  const { lang } = useApp();
  const ar = lang === 'ar';
  const tr = (en: string, a: string) => (ar ? a : en);
  const insets = useSafeAreaInsets();
  const [permission, ask] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [step, setStep] = useState<Step>('shoot');
  const [shot, setShot] = useState('');
  const [tips, setTips] = useState(true);
  const [oil, setOil] = useState<NonNullable<ScanHints['oil']>>('unknown');
  const [place, setPlace] = useState<NonNullable<ScanHints['place']>>('restaurant');
  const [problem, setProblem] = useState('');
  const allowed = !!permission?.granted;
  const blocked = !!permission && !permission.granted && !permission.canAskAgain;

  const got = (uri: string) => {
    setProblem('');
    setTips(false);
    setShot(uri);
    setStep('ask');
  };
  const shoot = async () => {
    if (!cam.current) return;
    const pic = await cam.current.takePictureAsync({ quality: 0.85 }).catch(() => null);
    if (pic?.uri) got(pic.uri);
  };
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 }).catch(() => null);
    if (res && !res.canceled && res.assets[0]) got(res.assets[0].uri);
  };

  const WHY: Record<ScanError, [string, string]> = {
    not_ready: ['BBH AI is still getting ready on your phone. Try again in a minute, or search the food below.', 'لا يزال BBH AI يستعدّ على هاتفك. حاول بعد دقيقة، أو ابحث عن الطعام بالأسفل.'],
    failed: ['Something went wrong. Try again.', 'حدث خطأ ما. حاول مرة أخرى.'],
  };
  const run = async () => {
    setStep('busy');
    setProblem('');
    const r = await scanMeal(shot, { oil, place, lang });
    if ('error' in r) {
      setProblem(tr(...WHY[r.error]));
      setStep('ask');
      return;
    }
    const s = r.scan;
    if (!s.photo_ok || !s.items.length) {
      // a photo the AI can't judge: say how to take a better one and go back to the camera
      setProblem((ar ? s.retake_tip_ar : s.retake_tip_en) || tr('We could not see the food well. Take it again from above, with the whole plate in the circle.', 'لم نتمكّن من رؤية الطعام جيداً. صوّره مرة أخرى من الأعلى والطبق كاملاً داخل الدائرة.'));
      setShot('');
      setStep('shoot');
      return;
    }
    success();
    onDone(s);
  };

  const TIPS: [string, string][] = [
    ['From straight above, about 40 cm away (a bent arm).', 'من الأعلى مباشرة، على بُعد 40 سم تقريباً (ذراع مثنيّة).'],
    ['The whole plate inside the circle, in good light, no flash.', 'الطبق كاملاً داخل الدائرة، في إضاءة جيدة، ومن دون فلاش.'],
    ['Put your fork or spoon beside the plate: it shows the size.', 'ضع الشوكة أو الملعقة بجانب الطبق، فهي تُظهر الحجم.'],
    ['Spread the food so nothing hides under something else. Open a sandwich or wrap.', 'وزّع الطعام بحيث لا يختفي شيء تحت شيء آخر، وافتح الساندويتش أو الراب.'],
  ];

  const choices = <T extends string>(value: T, set: (v: T) => void, options: [T, string, string][]) => (
    <Row gap={6} style={{ flexWrap: 'wrap' }}>
      {options.map(([v, en, a]) => {
        const on = v === value;
        return (
          <Pressable key={v} onPress={() => set(v)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ paddingVertical: sc(8), paddingHorizontal: sc(12), borderRadius: sc(18), backgroundColor: on ? LIME : 'rgba(255,255,255,0.1)' }}>
            <Txt w={700} size={12.5} color={on ? INK : '#FFFFFF'}>
              {ar ? a : en}
            </Txt>
          </Pressable>
        );
      })}
    </Row>
  );

  const camera = step === 'shoot';
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, zIndex: 40 }}>
      {allowed && camera ? <CameraView ref={cam} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} facing="back" /> : null}
      <View style={{ flex: 1, paddingTop: insets.top + sc(6), paddingBottom: insets.bottom + sc(14), paddingHorizontal: sc(18) }}>
        <Row between>
          <Txt v="display" size={20} color="#FFFFFF">
            {tr('Snap your plate', 'صوّر طبقك')}
          </Txt>
          <IconBtn name="close" onPress={onClose} label={tr('Close', 'إغلاق')} />
        </Row>

        {camera ? (
          <>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: sc(12) }}>
              {allowed ? (
                <>
                  {/* the plate guide: a circle the plate should fill */}
                  <View style={{ width: '82%', aspectRatio: 1, borderRadius: 999, borderWidth: 2, borderColor: LIME, borderStyle: 'dashed' }} />
                  <View style={{ backgroundColor: GLASS, borderRadius: sc(12), paddingVertical: sc(8), paddingHorizontal: sc(12), maxWidth: '92%' }}>
                    <Txt w={700} size={12.5} color={problem ? LIME : '#FFFFFF'} align="center">
                      {problem || tr('Fill the circle with the plate, from straight above', 'املأ الدائرة بالطبق، من الأعلى مباشرة')}
                    </Txt>
                  </View>
                </>
              ) : (
                <View style={{ gap: sc(12), alignItems: 'center', paddingHorizontal: sc(8) }}>
                  <Txt w={700} size={14} color="#FFFFFF" align="center" style={{ lineHeight: sc(21) }}>
                    {blocked
                      ? tr('The camera is turned off for this app. Turn it on in Settings, or pick a photo of your plate.', 'الكاميرا مغلقة لهذا التطبيق. فعّلها من الإعدادات أو اختر صورة لطبقك.')
                      : tr('Allow the camera to photograph your meal.', 'اسمح باستخدام الكاميرا لتصوير وجبتك.')}
                  </Txt>
                  {permission ? <Btn small title={blocked && Platform.OS !== 'web' ? tr('Open Settings', 'فتح الإعدادات') : tr('Allow camera', 'السماح بالكاميرا')} onPress={() => (blocked && Platform.OS !== 'web' ? Linking.openSettings() : ask())} /> : null}
                </View>
              )}
            </View>

            {tips ? (
              <Pressable onPress={() => setTips(false)} style={{ backgroundColor: GLASS, borderRadius: sc(16), padding: sc(14), gap: sc(6), marginBottom: sc(12) }}>
                <Txt w={800} size={13} color={LIME}>
                  {tr('For the closest numbers', 'للحصول على أدقّ الأرقام')}
                </Txt>
                {TIPS.map(([en, a], i) => (
                  <Txt key={i} size={12} color="#FFFFFF" style={{ lineHeight: sc(18) }}>
                    {`${i + 1}. ${ar ? a : en}`}
                  </Txt>
                ))}
              </Pressable>
            ) : null}

            <View style={{ alignItems: 'center', gap: sc(12) }}>
              {allowed ? (
                <Pressable onPress={shoot} accessibilityLabel={tr('Take the photo', 'التقط الصورة')} style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: LIME }} />
                </Pressable>
              ) : null}
              <Row gap={18}>
                <Pressable onPress={pick} hitSlop={8}>
                  <Txt w={700} size={12.5} color="#FFFFFF" style={{ textDecorationLine: 'underline' }}>
                    {tr('Pick a photo', 'اختر صورة')}
                  </Txt>
                </Pressable>
                {!tips ? (
                  <Pressable onPress={() => setTips(true)} hitSlop={8}>
                    <Txt w={700} size={12.5} color="#FFFFFF" style={{ textDecorationLine: 'underline' }}>
                      {tr('Photo tips', 'نصائح التصوير')}
                    </Txt>
                  </Pressable>
                ) : null}
              </Row>
            </View>
          </>
        ) : (
          <ScrollView contentContainerStyle={{ gap: sc(16), paddingVertical: sc(16) }} keyboardShouldPersistTaps="handled">
            {shot ? <Image source={{ uri: shot }} style={{ width: '100%', aspectRatio: 1, borderRadius: sc(14) }} /> : null}
            <View style={{ gap: sc(8) }}>
              <Txt w={800} size={14} color="#FFFFFF">
                {tr('Oil, butter or ghee in it?', 'هل فيه زيت أو زبدة أو سمن؟')}
              </Txt>
              {choices(oil, setOil, [
                  ['none', 'None', 'لا'],
                  ['little', 'A little', 'قليل'],
                  ['lots', 'A lot / fried', 'كثير / مقلي'],
                  ['unknown', 'Not sure', 'لا أعرف'],
                ])}
            </View>
            <View style={{ gap: sc(8) }}>
              <Txt w={800} size={14} color="#FFFFFF">
                {tr('Where is it from?', 'من أين الوجبة؟')}
              </Txt>
              {choices(place, setPlace, [
                  ['restaurant', 'Restaurant', 'مطعم'],
                  ['delivery', 'Delivery', 'توصيل'],
                  ['home', 'Home', 'البيت'],
                ])}
            </View>
            {problem ? (
              <Txt w={700} size={12.5} color={LIME}>
                {problem}
              </Txt>
            ) : null}
            {step === 'busy' ? (
              <View style={{ alignItems: 'center', gap: sc(10), paddingVertical: sc(8) }}>
                <ActivityIndicator color={LIME} />
                <Txt w={700} size={12.5} color="#FFFFFF" align="center">
                  {tr('BBH AI is measuring your plate on your phone… a few seconds', 'يقيس BBH AI طبقك على هاتفك… ثوانٍ قليلة')}
                </Txt>
              </View>
            ) : (
              <>
                <Btn title={tr('Get the numbers', 'احسب القيم')} onPress={() => run()} />
                <Pressable
                  onPress={() => {
                    setShot('');
                    setStep('shoot');
                  }}
                  hitSlop={8}
                >
                  <Txt w={700} size={12.5} color="#FFFFFF" align="center" style={{ textDecorationLine: 'underline' }}>
                    {tr('Take the photo again', 'أعد التصوير')}
                  </Txt>
                </Pressable>
              </>
            )}
          </ScrollView>
        )}
      </View>
    </View>
  );
}
