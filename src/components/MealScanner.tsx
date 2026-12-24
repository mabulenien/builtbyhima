// Full-screen meal photo scan (owner, Dec 24): for eating out or any plate without a label. The person takes one
// photo from above (and, for better accuracy, one from the side), answers two quick taps (oil, where it's from),
// and the AI sends back each food with its grams, calories and macros. The result opens as an editable list in
// "I ate something else", so any amount can be fixed before it counts. Tips on how to take the photo are shown
// over the camera, because the photo decides how close the estimate gets to a kitchen scale.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../lib/supabase';
import { scanMeal, type Scan, type ScanError, type ScanHints } from '../lib/mealScan';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, IconBtn, Row, success } from './ui';

const INK = '#030A0D';
const LIME = '#D4FF3F';
const GLASS = 'rgba(3,10,13,0.72)';

type Step = 'shoot' | 'side' | 'ask' | 'consent' | 'busy';

// App Store rule 5.1.2(i): before a photo goes to an outside AI company, say what is sent and to whom, and ask once.
const consentKey = async () => `bbh:aiConsent:meal:${(await supabase.auth.getSession()).data.session?.user.id ?? 'anon'}`;

export function MealScanner({ onDone, onClose }: { onDone: (s: Scan) => void; onClose: () => void }) {
  const { lang } = useApp();
  const ar = lang === 'ar';
  const tr = (en: string, a: string) => (ar ? a : en);
  const insets = useSafeAreaInsets();
  const [permission, ask] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [step, setStep] = useState<Step>('shoot');
  const [shots, setShots] = useState<string[]>([]);
  const [tips, setTips] = useState(true);
  const [oil, setOil] = useState<NonNullable<ScanHints['oil']>>('unknown');
  const [place, setPlace] = useState<NonNullable<ScanHints['place']>>('restaurant');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const allowed = !!permission?.granted;
  const blocked = !!permission && !permission.granted && !permission.canAskAgain;

  const got = (uri: string) => {
    setProblem('');
    setTips(false);
    if (step === 'side') {
      setShots((s) => [s[0], uri]);
      setStep('ask');
    } else {
      setShots([uri]);
      setStep('side');
    }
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
    not_ready: ['The meal scan is being switched on. Try again soon, or search the food below.', 'مسح الوجبة قيد التفعيل. جرّب لاحقاً، أو ابحث عن الطعام بالأسفل.'],
    not_allowed: ['The meal scan comes with Coach yourself and Hima coaching. Search the food below for now.', 'مسح الوجبة متاح مع «درّب نفسك» وتدريب حيما. ابحث عن الطعام بالأسفل الآن.'],
    limit: ["You've used today's meal scans. Search the food below, or scan again tomorrow.", 'استخدمت عمليات مسح اليوم. ابحث عن الطعام بالأسفل، أو امسح غداً.'],
    offline: ['No connection. Check the internet and try again.', 'لا يوجد اتصال. تحقّق من الإنترنت وحاول مرة أخرى.'],
    auth: ['Sign in again to use the meal scan.', 'سجّل الدخول مرة أخرى لاستخدام مسح الوجبة.'],
    failed: ['Something went wrong. Try again.', 'حدث خطأ ما. حاول مرة أخرى.'],
  };
  const run = async (agreed = false) => {
    if (!agreed && (await AsyncStorage.getItem(await consentKey()).catch(() => null)) !== '1') return setStep('consent');
    if (agreed) await AsyncStorage.setItem(await consentKey(), '1').catch(() => {});
    setStep('busy');
    setProblem('');
    const r = await scanMeal(shots, { oil, place, note, lang });
    if ('error' in r) {
      setProblem(tr(...WHY[r.error]));
      setStep('ask');
      return;
    }
    const s = r.scan;
    if (!s.photo_ok || !s.items.length) {
      // a photo the AI can't judge: say how to take a better one and go back to the camera
      setProblem((ar ? s.retake_tip_ar : s.retake_tip_en) || tr('We could not see the food well. Take it again from above, with the whole plate in the circle.', 'لم نتمكّن من رؤية الطعام جيداً. صوّره مرة أخرى من الأعلى والطبق كاملاً داخل الدائرة.'));
      setShots([]);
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
    ['Then one more photo from the side, for how high the food is.', 'ثم صورة أخرى من الجانب، لمعرفة ارتفاع الطعام.'],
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

  const camera = step === 'shoot' || step === 'side';
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, zIndex: 40 }}>
      {allowed && camera ? <CameraView ref={cam} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} facing="back" /> : null}
      <View style={{ flex: 1, paddingTop: insets.top + sc(6), paddingBottom: insets.bottom + sc(14), paddingHorizontal: sc(18) }}>
        <Row between>
          <Txt v="display" size={20} color="#FFFFFF">
            {step === 'side' ? tr('Now from the side', 'الآن من الجانب') : tr('Snap your plate', 'صوّر طبقك')}
          </Txt>
          <IconBtn name="close" onPress={onClose} label={tr('Close', 'إغلاق')} />
        </Row>

        {camera ? (
          <>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: sc(12) }}>
              {allowed ? (
                <>
                  {step === 'shoot' ? (
                    // the plate guide: a circle the plate should fill
                    <View style={{ width: '82%', aspectRatio: 1, borderRadius: 999, borderWidth: 2, borderColor: LIME, borderStyle: 'dashed' }} />
                  ) : (
                    // side view: a low, wide frame at plate height
                    <View style={{ width: '88%', aspectRatio: 1.9, borderRadius: sc(20), borderWidth: 2, borderColor: LIME, borderStyle: 'dashed' }} />
                  )}
                  <View style={{ backgroundColor: GLASS, borderRadius: sc(12), paddingVertical: sc(8), paddingHorizontal: sc(12), maxWidth: '92%' }}>
                    <Txt w={700} size={12.5} color={problem ? LIME : '#FFFFFF'} align="center">
                      {problem ||
                        (step === 'side'
                          ? tr('Hold the phone at plate height, about 40 cm away, so we can see how high the food is.', 'أمسك الهاتف بمستوى الطبق، على بُعد 40 سم تقريباً، لنرى ارتفاع الطعام.')
                          : tr('Fill the circle with the plate, from straight above', 'املأ الدائرة بالطبق، من الأعلى مباشرة'))}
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

            {tips && step === 'shoot' ? (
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
                {step === 'side' ? (
                  <Pressable onPress={() => setStep('ask')} hitSlop={8}>
                    <Txt w={700} size={12.5} color="#FFFFFF" style={{ textDecorationLine: 'underline' }}>
                      {tr('Skip the side photo', 'تخطَّ صورة الجانب')}
                    </Txt>
                  </Pressable>
                ) : !tips ? (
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
            <Row gap={8}>
              {shots.map((u) => (
                <Image key={u} source={{ uri: u }} style={{ flex: 1, aspectRatio: 1, borderRadius: sc(14) }} />
              ))}
            </Row>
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
            <TextInput
              value={note}
              onChangeText={setNote}
              maxLength={200}
              placeholder={tr('Anything we can’t see? (e.g. rice cooked in butter, 2 tbsp tahini) - optional', 'شيء لا يظهر في الصورة؟ (مثل: أرز بالزبدة، ملعقتا طحينة) - اختياري')}
              placeholderTextColor="rgba(255,255,255,0.5)"
              multiline
              style={{ color: '#FFFFFF', fontFamily: ar ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(13.5), minHeight: sc(64), padding: sc(12), borderRadius: sc(12), backgroundColor: 'rgba(255,255,255,0.08)', textAlign: ar ? 'right' : 'left', textAlignVertical: 'top' }}
            />
            {problem ? (
              <Txt w={700} size={12.5} color={LIME}>
                {problem}
              </Txt>
            ) : null}
            {step === 'busy' ? (
              <View style={{ alignItems: 'center', gap: sc(10), paddingVertical: sc(8) }}>
                <ActivityIndicator color={LIME} />
                <Txt w={700} size={12.5} color="#FFFFFF" align="center">
                  {tr('BBH AI is measuring your plate… about 20 seconds', 'يقيس BBH AI طبقك الآن… نحو 20 ثانية')}
                </Txt>
              </View>
            ) : (
              <>
                {step === 'consent' ? (
                  <View style={{ gap: sc(10), padding: sc(14), borderRadius: sc(16), backgroundColor: 'rgba(255,255,255,0.08)' }}>
                    <Txt w={800} size={14} color={LIME}>
                      {tr('Before your first scan', 'قبل أول مسح')}
                    </Txt>
                    <Txt size={12.5} color="#FFFFFF" style={{ lineHeight: sc(19) }}>
                      {tr(
                        'To estimate your meal, BBH AI sends the photo of your meal and your answers above (oil, where it is from, your note) to Anthropic, the AI company that runs it. Nothing else is sent: no name, email or body data. The photo is not kept by BBH and is used only to answer you.',
                        'لتقدير وجبتك، يرسل BBH AI صورة وجبتك وإجاباتك أعلاه (الزيت، مصدر الوجبة، ملاحظتك) إلى شركة Anthropic، شركة الذكاء الاصطناعي التي تشغّله. لا يُرسل شيء آخر: لا اسم ولا بريد ولا بيانات جسم. لا تحتفظ BBH بالصورة، وتُستخدم فقط للرد عليك.',
                      )}
                    </Txt>
                    <Btn title={tr('Allow and scan', 'أوافق، امسح')} onPress={() => run(true)} />
                    <Pressable onPress={onClose} hitSlop={8}>
                      <Txt w={700} size={12.5} color="#FFFFFF" align="center" style={{ textDecorationLine: 'underline' }}>
                        {tr('Not now', 'ليس الآن')}
                      </Txt>
                    </Pressable>
                  </View>
                ) : (
                  <Btn title={tr('Get the numbers', 'احسب القيم')} onPress={() => run()} />
                )}
                <Pressable
                  onPress={() => {
                    setShots([]);
                    setStep('shoot');
                  }}
                  hitSlop={8}
                >
                  <Txt w={700} size={12.5} color="#FFFFFF" align="center" style={{ textDecorationLine: 'underline' }}>
                    {tr('Take the photos again', 'أعد التصوير')}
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
