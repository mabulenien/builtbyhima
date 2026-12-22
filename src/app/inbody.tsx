import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, Platform, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { Icon, IconName } from '../components/Icon';
import { Mannequin } from '../components/Mannequin';
import { Screen } from '../components/Screen';
import { iso, Label, signedIso, Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Pill, Press, Rise, Ring, Row, success } from '../components/ui';
import { deleteScan, emptyScan, FIELDS, localDay, FieldKey, InbodyScan, pbfRange, RANGES, readSheet, saveScan, ScanFields, unitLabel, useInbody, VISCERAL_OK } from '../data/inbody';
import { goBack } from '../data/nav';
import { useL } from '../i18n/local';
import { useApp, useDir, useUI } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { latinDigits } from '../lib/digits';

const W = {
  title: ['InBody', 'InBody'],
  sub: ['Your body composition, scan by scan', 'تركيب جسمك، فحصاً بعد فحص'],
  scan: ['Scan InBody', 'امسح InBody'],
  how: ['How do you have your result?', 'كيف لديك النتيجة؟'],
  cam: ['Take a photo of the paper sheet', 'صوّر الورقة المطبوعة'],
  camD: ['Lay it flat, in good light, the whole page in the frame', 'ضعها مسطّحة في إضاءة جيدة والصفحة كاملة في الإطار'],
  pdf: ['Upload the PDF', 'ارفع ملف PDF'],
  pdfD: ['The file the gym or the InBody app sent you', 'الملف الذي أرسله لك النادي أو تطبيق InBody'],
  lib: ['Choose a photo', 'اختر صورة'],
  libD: ['A screenshot or a photo you already took', 'لقطة شاشة أو صورة التقطتها من قبل'],
  manual: ['Type the numbers myself', 'سأكتب الأرقام بنفسي'],
  reading: ['Reading your sheet', 'نقرأ نتيجتك'],
  readingD: ['Finding muscle, fat and water. This takes a few seconds.', 'نستخرج العضلات والدهون والماء. يستغرق ذلك ثوانٍ.'],
  check: ['Check the numbers', 'راجع الأرقام'],
  checkD: ['Fix anything that was read wrong, then save.', 'صحّح أي رقم قُرئ خطأً، ثم احفظ.'],
  typeD: ['Type what is on your sheet. Leave empty what is not there.', 'اكتب ما في ورقتك واترك الخانة فارغة إن لم يوجد.'],
  date: ['Scan date', 'تاريخ الفحص'],
  save: ['Save scan', 'احفظ الفحص'],
  saved: ['Scan saved', 'حُفظ الفحص'],
  cancel: ['Cancel', 'إلغاء'],
  latest: ['Latest scan', 'آخر فحص'],
  vs: ['vs {x}', 'مقارنة بـ {x}'],
  score: ['score', 'التقييم'],
  musclefat: ['Muscle vs fat', 'العضلات مقابل الدهون'],
  muscle: ['Muscle', 'العضلات'],
  fat: ['Fat', 'الدهون'],
  seg: ['Lean mass by body part', 'الكتلة الخالية من الدهون لكل جزء'],
  ra: ['R arm', 'الذراع ي'],
  la: ['L arm', 'الذراع س'],
  trunk: ['Trunk', 'الجذع'],
  rl: ['R leg', 'الساق ي'],
  ll: ['L leg', 'الساق س'],
  history: ['All scans', 'كل الفحوص'],
  sample: ['Sample: your own scans will show here', 'مثال: ستظهر فحوصك هنا'],
  healthy: ['Healthy {x}', 'الطبيعي {x}'],
  vOk: ['10 or less is healthy', '10 أو أقل طبيعي'],
  noReader: ['Reading the sheet works in the BBH app on your phone. Type the numbers for now.', 'قراءة النتيجة تعمل في تطبيق BBH على هاتفك. اكتب الأرقام الآن.'],
  scanned: ['This PDF is a picture of the page. Take a photo of it instead, or type the numbers.', 'ملف PDF هذا صورة للصفحة. صوّره بالكاميرا بدلاً من ذلك أو اكتب الأرقام.'],
  foundN: ['We found {x} of 9 numbers', 'وجدنا {x} من 9 أرقام'],
  foundD: ['Read on your phone. Check each one against your sheet and fill any empty box.', 'قُرئت على هاتفك. طابق كل رقم مع ورقتك واملأ أي خانة فارغة.'],
  private: ['Read on your phone. The file is never uploaded.', 'تُقرأ على هاتفك ولا يُرفع الملف أبداً.'],
  notInbody: ['That does not look like an InBody sheet. Try again or type the numbers.', 'لا يبدو هذا نتيجة InBody. حاول مجدداً أو اكتب الأرقام.'],
  failed: ['Could not read it. Try a clearer photo, or type the numbers.', 'تعذّرت القراءة. جرّب صورة أوضح أو اكتب الأرقام.'],
  signIn: ['Sign in to save your scans.', 'سجّل الدخول لحفظ فحوصك.'],
  needOne: ['Fill at least weight or muscle.', 'املأ الوزن أو العضلات على الأقل.'],
  badDate: ['Write the date like 2026-12-07.', 'اكتب التاريخ بهذه الصيغة 2026-12-07.'],
  range: ['{x}: this number looks wrong. Check it against your sheet.', '{x}: يبدو هذا الرقم غير صحيح. راجعه مع ورقتك.'],
  pdfWeb: ['PDF', 'PDF'],
  photo: ['Photo', 'صورة'],
  typed: ['Typed', 'يدوي'],
} as const;

type Step = 'home' | 'pick' | 'reading' | 'review';

export default function InBody() {
  const { c, n, lang, sex, showToast } = useApp();
  const d = useDir();
  const L = useL(W);
  const { session } = useData();
  const uid = session?.user.id ?? null;
  const { scans, sample, reload } = useInbody(uid);
  const { start } = useLocalSearchParams<{ start?: string }>();
  const [step, setStep] = useState<Step>(start ? 'pick' : 'home');
  const [draft, setDraft] = useState<ScanFields>(emptyScan());
  const [source, setSource] = useState<InbodyScan['source']>('manual');
  const [typed, setTyped] = useState(false);

  const latest = scans[scans.length - 1];
  const prev = scans[scans.length - 2];
  const fmtDate = (s: string) =>
    new Date(`${s}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  // --- getting the sheet: read on the phone, free, nothing uploaded ---
  const [found, setFound] = useState<number | null>(null);
  async function read(kind: 'pdf' | 'photo', uri: string) {
    setSource(kind);
    setStep('reading');
    const [r] = await Promise.all([readSheet(kind, uri), new Promise((ok) => setTimeout(ok, 900))]);
    if (r.scan) {
      setDraft(r.scan);
      setFound(r.found ?? null);
      setTyped(false);
      setStep('review');
      success();
      return;
    }
    const msg: Record<string, keyof typeof W> = { unavailable: 'noReader', scanned: 'scanned', not_inbody: 'notInbody' };
    showToast(L(msg[r.error ?? ''] ?? 'failed'));
    setDraft(emptyScan());
    setFound(null);
    setTyped(true);
    setStep('review');
  }
  async function fromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    const res = perm.granted
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    read('photo', res.assets[0].uri);
  }
  async function fromLibrary() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    read('photo', res.assets[0].uri);
  }
  async function fromPdf() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    read('pdf', res.assets[0].uri);
  }

  // a scan saved by mistake (wrong person, wrong numbers) can be taken out again
  function remove(s: InbodyScan) {
    if (sample || !uid) return;
    const ar = lang === 'ar';
    Alert.alert(ar ? 'حذف هذا الفحص؟' : 'Delete this scan?', ar ? 'سيُحذف هذا الفحص من سجلك نهائيًا.' : 'It will be removed from your history for good.', [
      { text: ar ? 'إلغاء' : 'Cancel', style: 'cancel' },
      {
        text: ar ? 'حذف' : 'Delete',
        style: 'destructive',
        onPress: async () => {
          const err = await deleteScan(s.id);
          if (err) return showToast(L('failed'));
          success();
          showToast(ar ? 'حُذف الفحص.' : 'Scan deleted.');
          reload();
        },
      },
    ]);
  }

  async function save() {
    if (!uid) return showToast(L('signIn'));
    if (draft.weight_kg == null && draft.smm_kg == null) return showToast(L('needOne'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.scan_date) || Number.isNaN(Date.parse(draft.scan_date))) return showToast(L('badDate'));
    // a scan can't be from the future (or from before InBody scans were a thing): say so, don't save it
    if (draft.scan_date > localDay())
      return showToast(lang === 'ar' ? 'تاريخ الفحص لا يمكن أن يكون في المستقبل.' : "The scan date can't be in the future.");
    if (draft.scan_date < '2000-01-01') return showToast(L('badDate'));
    // a typo (or a lost decimal point) must not be saved: every number has to be in a sensible range
    const ok = (v: number | null, [lo, hi]: [number, number]) => v == null || (v >= lo && v <= hi);
    for (const f of FIELDS) if (!ok(draft[f.key] as number | null, RANGES[f.key])) return showToast(L('range', { x: lang === 'ar' ? f.ar : f.en }));
    for (const v of Object.values(draft.segmental ?? {})) if (!ok(v, RANGES.segment)) return showToast(L('range', { x: L('seg') }));
    const err = await saveScan(uid, draft, typed ? 'manual' : source);
    if (err) return showToast(L('failed'));
    success();
    showToast(L('saved'));
    setStep('home');
    reload();
  }

  if (step === 'reading') return <Reading />;
  if (step === 'review') return <Review draft={draft} setDraft={setDraft} typed={typed} found={found} onSave={save} onCancel={() => setStep('home')} />;

  return (
    <Screen
      footer={
        step === 'pick' ? undefined : (
          <View style={{ paddingHorizontal: sc(18) }}>
            <Btn glow icon="scan" title={L('scan')} onPress={() => setStep('pick')} />
          </View>
        )
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={step === 'pick' ? () => setStep('home') : goBack} />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={26} latin>
              {L('title')}
            </Txt>
            <Txt size={11} muted>
              {L('sub')}
            </Txt>
          </View>
        </Row>
      </Rise>

      {step === 'pick' ? (
        <>
          <Rise i={1}>
            <Txt w={800} size={17} style={{ marginTop: sc(6) }}>
              {L('how')}
            </Txt>
          </Rise>
          <Rise i={2}>
            <Option icon="cam" title={L('cam')} sub={L('camD')} onPress={fromCamera} primary />
          </Rise>
          <Rise i={3}>
            <Option icon="file" title={L('pdf')} sub={L('pdfD')} onPress={fromPdf} />
          </Rise>
          <Rise i={4}>
            <Option icon="image" title={L('lib')} sub={L('libD')} onPress={fromLibrary} />
          </Rise>
          <Rise i={5}>
            <Press
              onPress={() => {
                setDraft(emptyScan());
                setTyped(true);
                setStep('review');
              }}
            >
              <Txt w={700} size={12.5} lime align="center" style={{ paddingVertical: sc(10) }}>
                {L('manual')}
              </Txt>
            </Press>
          </Rise>
          <Rise i={6}>
            <Row gap={6} style={{ justifyContent: 'center' }}>
              <Icon name="lock" size={sc(12)} color={c.muted} />
              <Txt size={10.5} muted>
                {L('private')}
              </Txt>
            </Row>
          </Rise>
        </>
      ) : latest ? (
        <>
          {sample ? (
            <Rise i={1}>
              <Pill icon="spark">{L('sample')}</Pill>
            </Rise>
          ) : null}
          <Rise i={1}>
            <Card highlight>
              <Row gap={14}>
                <Ring size={sc(92)} stroke={sc(10)} value={(latest.score ?? 0) / 100}>
                  <Txt v="num" size={28} align="center">
                    {latest.score != null ? n(latest.score) : '–'}
                  </Txt>
                  <Txt size={9} muted align="center" style={{ marginTop: -3 }}>
                    {L('score')}
                  </Txt>
                </Ring>
                <View style={{ flex: 1, gap: sc(3) }}>
                  <Label lime>{L('latest')}</Label>
                  <Txt v="display" size={20}>
                    {fmtDate(latest.scan_date)}
                  </Txt>
                  {prev ? (
                    <Txt size={11} muted>
                      {L('vs', { x: fmtDate(prev.scan_date) })}
                    </Txt>
                  ) : null}
                  <Row gap={6} style={{ marginTop: sc(4), flexWrap: 'wrap' }}>
                    <Delta scan={latest} prev={prev} k="smm_kg" />
                    <Delta scan={latest} prev={prev} k="body_fat_kg" />
                  </Row>
                </View>
              </Row>
            </Card>
          </Rise>

          <Rise i={2}>
            <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8) }}>
              {/* a scan with only the weight on it still shows its weight */}
              {((latest.smm_kg == null && latest.weight_kg != null ? ['weight_kg', 'pbf', 'body_fat_kg', 'visceral_level'] : ['smm_kg', 'pbf', 'body_fat_kg', 'visceral_level']) as FieldKey[]).map((k) => (
                <Tile key={k} k={k} scan={latest} prev={prev} sex={sex} />
              ))}
            </View>
          </Rise>

          {scans.length > 1 ? (
            <Rise i={3}>
              <Card>
                <Row between>
                  <Label>{L('musclefat')}</Label>
                  <Row gap={10}>
                    <Legend color={c.limeText} text={L('muscle')} />
                    <Legend color={c.orange} text={L('fat')} />
                  </Row>
                </Row>
                <Trend scans={scans} />
              </Card>
            </Rise>
          ) : null}

          {latest.segmental ? (
            <Rise i={4}>
              <Card>
                <Label>{L('seg')}</Label>
                <Segments scan={latest} />
              </Card>
            </Rise>
          ) : null}

          <Rise i={5}>
            <Card>
              <Label>{L('history')}</Label>
              <View style={{ marginTop: sc(6) }}>
                {[...scans].reverse().map((s, i) => (
                  <View key={s.id} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9), borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                    <View style={{ width: sc(32), height: sc(32), borderRadius: sc(10), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={s.source === 'pdf' ? 'file' : s.source === 'photo' ? 'cam' : 'plus'} size={sc(15)} color={c.muted} />
                    </View>
                    {/* the date keeps one line (it was squeezed into "28 Ju n 20 26"); the numbers sit in their own column */}
                    <View style={{ flex: 1, minWidth: sc(100) }}>
                      <Txt w={700} size={13} numberOfLines={1}>
                        {fmtDate(s.scan_date)}
                      </Txt>
                      <Txt size={10.5} muted numberOfLines={1}>
                        {L(s.source === 'pdf' ? 'pdfWeb' : s.source === 'photo' ? 'photo' : 'typed')}
                      </Txt>
                    </View>
                    <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                      <Txt v="num" size={14} numberOfLines={1}>
                        {s.smm_kg != null ? `${n(s.smm_kg.toFixed(1))}` : s.weight_kg != null ? `${n(s.weight_kg.toFixed(1))}` : '–'}
                        <Txt size={10} muted>
                          {' '}
                          {s.smm_kg == null && s.weight_kg != null ? unitLabel('kg', lang) : lang === 'ar' ? 'كجم عضل' : 'kg muscle'}
                        </Txt>
                      </Txt>
                      <Txt size={10.5} muted numberOfLines={1}>
                        {s.pbf != null ? (lang === 'ar' ? `دهون ${n(s.pbf.toFixed(1))}%` : `${n(s.pbf.toFixed(1))}% fat`) : ''}
                      </Txt>
                    </View>
                    {sample ? null : (
                      <IconBtn name="trash" onPress={() => remove(s)} label={lang === 'ar' ? 'حذف الفحص' : 'Delete scan'} />
                    )}
                  </View>
                ))}
              </View>
            </Card>
          </Rise>
        </>
      ) : null}
    </Screen>
  );
}

function Option({ icon, title, sub, onPress, primary }: { icon: IconName; title: string; sub: string; onPress: () => void; primary?: boolean }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <Card onPress={onPress} highlight={primary}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12) }}>
        <View style={{ width: sc(46), height: sc(46), borderRadius: sc(15), backgroundColor: primary ? c.lime : c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={sc(21)} color={primary ? c.onLime : c.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={14}>
            {title}
          </Txt>
          <Txt size={11} muted style={{ marginTop: 2 }}>
            {sub}
          </Txt>
        </View>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(15)} color={c.muted} />
        </View>
      </View>
    </Card>
  );
}

/** Small "+0.6 kg muscle" chip; lime when it moved the good way. */
function Delta({ scan, prev, k }: { scan: InbodyScan; prev?: InbodyScan; k: FieldKey }) {
  const { c, n, lang } = useUI();
  const f = FIELDS.find((x) => x.key === k)!;
  const a = scan[k];
  const b = prev?.[k];
  if (a == null || b == null) return null;
  const diff = Number(a) - Number(b);
  const good = f.better === 'none' ? null : f.better === 'up' ? diff >= 0 : diff <= 0;
  const name = lang === 'ar' ? f.ar : f.en.toLowerCase();
  return (
    <View style={{ borderRadius: 999, paddingVertical: sc(3), paddingHorizontal: sc(9), backgroundColor: good ? c.limeSoft : 'rgba(252,147,31,0.16)' }}>
      <Txt w={700} size={10.5} color={good ? c.limeText : c.orange}>
        {signedIso(diff, f.digits, unitLabel(f.unit, lang))} {name}
      </Txt>
    </View>
  );
}

function Tile({ k, scan, prev, sex }: { k: FieldKey; scan: InbodyScan; prev?: InbodyScan; sex: 'male' | 'female' }) {
  const { c, n, lang } = useUI();
  const L = useL(W);
  const f = FIELDS.find((x) => x.key === k)!;
  const v = scan[k];
  const p = prev?.[k];
  const diff = v != null && p != null ? Number(v) - Number(p) : null;
  const good = diff == null || f.better === 'none' ? null : f.better === 'up' ? diff >= 0 : diff <= 0;
  const r = pbfRange(sex);
  const note = k === 'pbf' ? L('healthy', { x: iso(`${r.lo}–${r.hi}%`) }) : k === 'visceral_level' ? L('vOk') : null;
  const warn = (k === 'pbf' && v != null && Number(v) > r.hi) || (k === 'visceral_level' && v != null && Number(v) > VISCERAL_OK);
  return (
    <Card pad={12} style={{ flexBasis: '48%', flexGrow: 1 }}>
      <Txt size={11} muted>
        {lang === 'ar' ? f.ar : f.en}
      </Txt>
      <Row gap={4} align="flex-end" style={{ marginTop: sc(2) }}>
        <Txt v="num" size={26} color={warn ? c.orange : undefined}>
          {v != null ? n(Number(v).toFixed(f.digits)) : '–'}
        </Txt>
        <Txt size={11} muted style={{ marginBottom: sc(5) }}>
          {unitLabel(f.unit, lang)}
        </Txt>
      </Row>
      {diff != null ? (
        <Txt w={700} size={10.5} color={good == null ? c.muted : good ? c.limeText : c.orange}>
          {signedIso(diff, f.digits)}
        </Txt>
      ) : null}
      {note ? (
        <Txt size={9.5} muted style={{ marginTop: sc(2) }}>
          {note}
        </Txt>
      ) : null}
    </Card>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <Row gap={4}>
      <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: color }} />
      <Txt size={10.5} muted>
        {text}
      </Txt>
    </Row>
  );
}

/** Muscle (lime) and fat mass (orange) over the scans. */
function Trend({ scans }: { scans: InbodyScan[] }) {
  const { c, n, lang, rtl } = useUI();
  const pts = scans.filter((s) => s.smm_kg != null || s.body_fat_kg != null);
  const Wd = 300;
  const H = 120;
  const all = pts.flatMap((s) => [s.smm_kg, s.body_fat_kg].filter((v): v is number => v != null));
  const top = Math.ceil(Math.max(...all)) + 2;
  const bot = Math.max(0, Math.floor(Math.min(...all)) - 2);
  const x = (i: number) => {
    const v = 16 + (i * (Wd - 32)) / Math.max(1, pts.length - 1);
    return rtl ? Wd - v : v;
  };
  const y = (v: number) => 12 + ((top - v) / (top - bot)) * (H - 34);
  const line = (k: 'smm_kg' | 'body_fat_kg') =>
    pts
      .map((s, i) => (s[k] != null ? `${x(i).toFixed(1)},${y(s[k] as number).toFixed(1)}` : null))
      .filter(Boolean)
      .join(' ');
  const font = lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_500Medium';
  return (
    <Svg width="100%" height={sc(128)} viewBox={`0 0 ${Wd} ${H}`} style={{ marginTop: sc(8) }}>
      <Line x1="8" y1={H - 22} x2={Wd - 8} y2={H - 22} stroke={c.line} />
      <Polyline points={line('smm_kg')} fill="none" stroke={c.limeText} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={line('body_fat_kg')} fill="none" stroke={c.orange} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((s, i) => (
        <React.Fragment key={s.id}>
          {s.smm_kg != null ? <Circle cx={x(i)} cy={y(s.smm_kg)} r={3.5} fill={c.limeText} /> : null}
          {s.body_fat_kg != null ? <Circle cx={x(i)} cy={y(s.body_fat_kg)} r={3.5} fill={c.orange} /> : null}
          {i === pts.length - 1 && s.smm_kg != null ? (
            <SvgText x={x(i)} y={y(s.smm_kg) - 8} fill={c.limeText} fontSize={9} fontFamily={font} textAnchor="middle">
              {n(s.smm_kg.toFixed(1))}
            </SvgText>
          ) : null}
          {i === pts.length - 1 && s.body_fat_kg != null ? (
            <SvgText x={x(i)} y={y(s.body_fat_kg) + 14} fill={c.orange} fontSize={9} fontFamily={font} textAnchor="middle">
              {n(s.body_fat_kg.toFixed(1))}
            </SvgText>
          ) : null}
          <SvgText x={x(i)} y={H - 8} fill={c.muted} fontSize={8} fontFamily={font} textAnchor="middle">
            {new Date(`${s.scan_date}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' })}
          </SvgText>
        </React.Fragment>
      ))}
    </Svg>
  );
}

/** The character with lean mass at each arm, leg and the trunk. */
function Segments({ scan }: { scan: InbodyScan }) {
  const { c, n, lang } = useUI();
  const L = useL(W);
  const s = scan.segmental!;
  const kg = unitLabel('kg', lang);
  // the figure faces us, so the person's right arm is on our left
  const tag = (label: string, v: number | null, pos: { left?: string; right?: string; top: string }) => (
    <View style={{ position: 'absolute', top: pos.top as never, left: pos.left as never, right: pos.right as never, alignItems: pos.left ? 'flex-start' : 'flex-end' }}>
      <Txt size={10} muted latin={lang !== 'ar'}>
        {label}
      </Txt>
      <Txt v="num" size={16}>
        {v != null ? n(v.toFixed(1)) : '–'}
        <Txt size={9.5} muted>
          {' '}
          {kg}
        </Txt>
      </Txt>
    </View>
  );
  return (
    <View style={{ height: sc(190), marginTop: sc(6), alignItems: 'center', justifyContent: 'center' }}>
      <Mannequin bare height={sc(180)} opacity={0.9} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        {tag(L('ra'), s.right_arm, { left: '2%', top: '22%' })}
        {tag(L('la'), s.left_arm, { right: '2%', top: '22%' })}
        {tag(L('trunk'), s.trunk, { left: '2%', top: '50%' })}
        {tag(L('rl'), s.right_leg, { left: '2%', top: '76%' })}
        {tag(L('ll'), s.left_leg, { right: '2%', top: '76%' })}
      </View>
    </View>
  );
}

/** While the server reads the sheet: a page with a lime line sweeping over it. */
function Reading() {
  const { c } = useUI();
  const L = useL(W);
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  const h = sc(200);
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: sc(22) }}>
        <View style={{ width: sc(150), height: h, borderRadius: sc(14), backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, overflow: 'hidden', padding: sc(16), gap: sc(9) }}>
          {[0.9, 0.6, 0.75, 0.5, 0.85, 0.4, 0.7, 0.55, 0.8].map((w, i) => (
            <View key={i} style={{ height: sc(7), width: `${w * 100}%`, borderRadius: 4, backgroundColor: i % 3 === 1 ? c.limeSoft : c.panel2 }} />
          ))}
          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: 3,
              // a thin line on a light card: the darker text lime in light mode
              backgroundColor: c.limeText,
              shadowColor: c.limeText,
              shadowOpacity: 0.9,
              shadowRadius: 10,
              transform: [{ translateY: sweep.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }],
            }}
          />
        </View>
        <View style={{ alignItems: 'center', gap: sc(6), paddingHorizontal: sc(30) }}>
          <Txt v="display" size={22} align="center">
            {L('reading')}
          </Txt>
          <Txt size={12} muted align="center">
            {L('readingD')}
          </Txt>
        </View>
      </View>
    </Screen>
  );
}

/** Check (or type) the numbers before saving. */
function Review({ draft, setDraft, typed, found, onSave, onCancel }: { draft: ScanFields; setDraft: (s: ScanFields) => void; typed: boolean; found: number | null; onSave: () => void; onCancel: () => void }) {
  const { c, lang } = useUI();
  const d = useDir();
  const L = useL(W);
  const rows = useMemo(() => FIELDS, []);
  const segKeys: [keyof NonNullable<ScanFields['segmental']>, keyof typeof W][] = [
    ['right_arm', 'ra'],
    ['left_arm', 'la'],
    ['trunk', 'trunk'],
    ['right_leg', 'rl'],
    ['left_leg', 'll'],
  ];
  // the text typed in each box is kept as typed ("70." / "٢٢٫٤"), so a decimal point is never lost;
  // the number behind it is read from that text (NaN when it is not a number, which Save refuses)
  const [texts, setTexts] = useState<Record<string, string>>({});
  const box = (key: string, value: number | null, onChange: (v: number | null) => void, label: string) => (
    <TextInput
      value={texts[key] ?? (value == null ? '' : String(value))}
      onChangeText={(t) => {
        setTexts((x) => ({ ...x, [key]: t }));
        const v = latinDigits(t).replace(/\s/g, '');
        onChange(v === '' ? null : /^\d*\.?\d*$/.test(v) && v !== '.' ? Number(v) : Number.NaN);
      }}
      keyboardType="decimal-pad"
      placeholder="–"
      placeholderTextColor={c.muted}
      accessibilityLabel={label}
      style={{ fontFamily: 'Oswald_600SemiBold', fontSize: sc(18), color: c.fg, width: sc(86), textAlign: 'center', paddingVertical: sc(6), borderRadius: sc(10), borderWidth: 1, borderColor: (found != null && value == null) || (value != null && Number.isNaN(value)) ? c.orange : c.line, backgroundColor: c.panel2 }}
    />
  );
  // the one button that stays on top of the keyboard
  const main = (
    <Btn icon="check" title={L('save')} onPress={onSave} />
  );
  return (
    <Screen
      typingFooter={main}
      footer={
        <View style={{ paddingHorizontal: sc(18), gap: sc(8) }}>
          {main}
          <Btn ghost title={L('cancel')} onPress={onCancel} />
        </View>
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={onCancel} />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={24}>
              {L('check')}
            </Txt>
            <Txt size={11} muted>
              {L(typed ? 'typeD' : 'checkD')}
            </Txt>
          </View>
        </Row>
      </Rise>
      {found != null ? (
        <Rise i={1}>
          <Card highlight>
            <Row gap={12}>
              <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={sc(20)} color={c.onLime} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={800} size={14}>
                  {L('foundN', { x: String(found) })}
                </Txt>
                <Txt size={11} muted>
                  {L('foundD')}
                </Txt>
              </View>
            </Row>
          </Card>
        </Rise>
      ) : null}
      <Rise i={1}>
        <Card>
          <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', paddingVertical: sc(6) }}>
            <Txt w={700} size={13}>
              {L('date')}
            </Txt>
            <TextInput
              value={draft.scan_date}
              onChangeText={(t) => setDraft({ ...draft, scan_date: latinDigits(t).replace(/[^0-9-]/g, '').slice(0, 10) })}
              placeholder="2026-12-07"
              placeholderTextColor={c.muted}
              style={{ fontFamily: 'Oswald_600SemiBold', fontSize: sc(16), color: c.fg, width: sc(120), textAlign: 'center', paddingVertical: sc(6), borderRadius: sc(10), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2 }}
            />
          </View>
          {rows.map((f) => (
            <View key={f.key} style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', paddingVertical: sc(6), borderTopWidth: 1, borderTopColor: c.line }}>
              <View>
                <Txt w={700} size={13}>
                  {lang === 'ar' ? f.ar : f.en}
                </Txt>
                {f.unit ? (
                  <Txt size={10} muted>
                    {unitLabel(f.unit, lang)}
                  </Txt>
                ) : null}
              </View>
              {box(f.key, draft[f.key] as number | null, (v) => setDraft({ ...draft, [f.key]: v }), lang === 'ar' ? f.ar : f.en)}
            </View>
          ))}
        </Card>
      </Rise>
      <Rise i={2}>
        <Card>
          <Label>{L('seg')}</Label>
          {segKeys.map(([k, lab]) => (
            <View key={k} style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', paddingVertical: sc(6) }}>
              <Txt w={700} size={13}>
                {L(lab)}
              </Txt>
              {box(`seg.${k}`, draft.segmental?.[k] ?? null, (v) => {
                const base = draft.segmental ?? { right_arm: null, left_arm: null, trunk: null, right_leg: null, left_leg: null };
                setDraft({ ...draft, segmental: { ...base, [k]: v } });
              }, L(lab))}
            </View>
          ))}
        </Card>
      </Rise>
    </Screen>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
