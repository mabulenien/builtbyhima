import * as ImagePicker from 'expo-image-picker';
import { Visual } from '../components/Visual';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, TextInput, View } from 'react-native';

import { CheckinHistory } from '../components/CheckinHistory';
import { Icon } from '../components/Icon';
import { Figure, FIGURE_BG } from '../components/Figure';
import { NumField } from '../components/NumField';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, Divider, IconBtn, Press, Rise, Row, Toggle, success } from '../components/ui';
import { navyBodyFat } from '../data/bodyfat';
import { useInbody } from '../data/inbody';
import { goBack } from '../data/nav';
import { latinDigits } from '../lib/digits';
import { StringKey } from '../i18n/strings';
import { useApp, useUI } from '../state/app';
import { NewCheckin, PhotoPos, useData } from '../state/data';
import { sc } from '../theme/scale';

// 07 · Weekly check-in: weight, measurements, Navy body fat, 3 photos, week ratings
export default function CheckIn() {
  const app = useApp();
  const { c, t, n, set, showToast, sex, height, checkinDay, isCoach } = app;
  // the coach's own check-in is just saved for him (nobody to send it to)
  const coached = app.coached && !isCoach;
  const data = useData();
  const [shareOn, setShareOn] = useState(data.profile?.share_photos === true);
  // a check-in already sent today is corrected, not replaced: its numbers are filled in, and the
  // comparison is with the check-in before it
  const d0 = new Date();
  const todayStr = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const last = data.checkins[data.checkins.length - 1];
  const todays = last?.checkin_date === todayStr ? last : undefined;
  const prev = todays ? data.checkins[data.checkins.length - 2] : last;
  const prevWeight = todays ? data.weights[data.weights.length - 2] : data.weights[data.weights.length - 1];
  const [weight, setWeight] = useState(todays?.weight_kg ?? prevWeight ?? app.weight);
  // measurements start empty (last week's numbers are only shown as a hint): only what is typed is saved
  const [waist, setWaist] = useState<number | null>(todays?.waist_cm != null ? Number(todays.waist_cm) : null);
  const [neck, setNeck] = useState<number | null>(todays?.neck_cm != null ? Number(todays.neck_cm) : null);
  const [hips, setHips] = useState<number | null>(todays?.hips_cm != null ? Number(todays.hips_cm) : null);
  const [photos, setPhotos] = useState<Partial<Record<PhotoPos, string>>>({});
  // today's check-in already has photos: they show in the tiles (a new one replaces it; none taken keeps them)
  const [saved, setSaved] = useState<Partial<Record<PhotoPos, string>>>({});
  const tf = todays?.photo_front;
  const ts = todays?.photo_side;
  const tb = todays?.photo_back;
  const { photoUrl } = data;
  useEffect(() => {
    let live = true;
    Promise.all([tf, ts, tb].map((x) => (x ? photoUrl(x) : Promise.resolve(null)))).then(([a, b, c2]) => {
      if (live) setSaved({ front: a ?? undefined, side: b ?? undefined, back: c2 ?? undefined });
    });
    return () => {
      live = false;
    };
  }, [tf, ts, tb, photoUrl]);
  const [scores, setScores] = useState({ energy: 3, sleep: 3, hunger: 3, stress: 3 });
  const [busy, setBusy] = useState(false);
  // measurements typed outside 20–200 cm: shown under the box, and the check-in waits until they are fixed
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const markBad = (k: string) => (b: boolean) => setBad((x) => (x[k] === b ? x : { ...x, [k]: b }));

  // the Navy estimate needs every measurement typed in; without them there is no body fat from it
  // (the neck must be smaller than the waist, or the formula gives nonsense)
  const neckTooBig = waist != null && neck != null && neck >= waist;
  const navyBf = waist != null && neck != null && !neckTooBig && (sex !== 'female' || hips != null) ? navyBodyFat({ sex, height, waist, neck, hips: hips ?? 0 }) : null;
  const ar = app.lang === 'ar';
  // the first check-in has no last week to compare with
  const first = !prev;
  const same = Math.abs(weight - prevWeight) < 0.05;
  // today's day name (day.0 = Saturday), so a check-in on another day is not titled with the planned day
  const todayIdx = (new Date().getDay() + 1) % 7;
  // a real InBody scan from the last 7 days is the other way to get body fat
  const ib = useInbody(data.session?.user.id ?? null);
  const lastScan = ib.sample ? undefined : ib.scans[ib.scans.length - 1];
  const [now] = useState(() => Date.now());
  const scanAge = lastScan ? (now - Date.parse(`${lastScan.scan_date}T12:00:00`)) / 86400000 : Infinity;
  const inbodyBf = lastScan?.pbf != null && scanAge <= 7 ? Number(lastScan.pbf) : null;
  const [useScan, setUseScan] = useState(true);
  const fromScan = inbodyBf != null && useScan;
  const bf: number | null = fromScan ? inbodyBf! : navyBf;
  const prevBf = prev?.body_fat_pct ?? null;
  const dw = weight - prevWeight;
  const arrow = (v: number) => (Math.abs(v) < 0.05 ? '' : v < 0 ? '▼ ' : '▲ ');

  const takePhoto = async (key: PhotoPos) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      let res: ImagePicker.ImagePickerResult;
      if (perm.granted) res = await ImagePicker.launchCameraAsync(opts);
      else if (!perm.canAskAgain) {
        // camera blocked: let them pick one they already took
        showToast(t('ci.camDenied'));
        res = await ImagePicker.launchImageLibraryAsync(opts);
      } else return;
      if (!res.canceled && res.assets[0]) setPhotos((p) => ({ ...p, [key]: res.assets[0].uri }));
    } catch {
      // no camera (simulator, web): pick from the photo library instead
      const res = await ImagePicker.launchImageLibraryAsync(opts).catch(() => null);
      if (res && !res.canceled && res.assets[0]) setPhotos((p) => ({ ...p, [key]: res.assets[0].uri }));
    }
  };

  const send = async () => {
    if (busy) return;
    if (Object.values(bad).some(Boolean)) return showToast(ar ? 'صحّح القياسات المظللة أولًا.' : 'Fix the measurements marked in orange first.');
    setBusy(true);
    const err = await data.addCheckin(
      // empty measurements and body fat are saved as nothing (the columns allow null)
      {
        weight_kg: Math.round(weight * 10) / 10,
        waist_cm: waist,
        neck_cm: neck,
        hips_cm: sex === 'female' ? hips : null,
        body_fat_pct: bf != null ? Math.round(bf * 10) / 10 : (todays?.body_fat_pct ?? null),
        ...scores,
      } as unknown as NewCheckin,
      photos,
    );
    setBusy(false);
    if (err && err !== 'photo_failed') return showToast(t('ci.saveFail'));
    success();
    if (err === 'photo_failed') showToast(t('ci.photoFail'));
    if (coached) {
      // Hima's clients: the check-in goes to him in the chat
      set({
        weight,
        lastCheckin: { weight, bf: bf ?? app.lastCheckin?.bf ?? 0 },
        messages: [...app.messages, { id: `ci${Date.now()}`, from: 'me', text: bf != null ? t('ci.chat', { w: weight.toFixed(1), bf: bf.toFixed(1) }) : t('ci.chatW', { w: weight.toFixed(1) }) }],
      });
      if (!err) showToast(t('ci.sent'));
    } else {
      // on their own: it is saved privately and the app gives the feedback
      set({ weight, lastCheckin: { weight, bf: bf ?? app.lastCheckin?.bf ?? 0 } });
      const diff = Math.abs(dw).toFixed(1);
      if (!err) showToast(first ? t('ci.saved') : t(same ? 'ci.fbSame' : dw < 0 ? 'ci.fbDown' : 'ci.fbUp', { n: diff }));
    }
    goBack();
  };

  const photoTile = (key: 'front' | 'side' | 'back', label: StringKey) => {
    const uri = photos[key] ?? saved[key];
    const on = !!uri;
    return (
      <Press
        key={key}
        style={{ flex: 1 }}
        accessibilityLabel={t(label)}
        // tap takes (or retakes) the photo; holding a photo removes it
        onPress={() => takePhoto(key)}
        onLongPress={
          photos[key]
            ? () => {
                setPhotos((p) => ({ ...p, [key]: undefined }));
                showToast(t('ci.photoRemove'));
              }
            : undefined
        }
      >
        <View
          style={{
            height: sc(124),
            borderRadius: sc(14),
            backgroundColor: FIGURE_BG,
            borderWidth: on ? 1.5 : 1,
            borderColor: on ? c.limeText : c.line,
            alignItems: 'center',
            paddingTop: sc(6),
            overflow: 'hidden',
          }}
        >
          {/* each tile shows how to stand for that photo */}
          {uri ? (
            <Image source={{ uri }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} resizeMode="cover" />
          ) : (
            <Figure view={key} height={sc(88)} opacity={0.45} />
          )}
          <View style={{ position: 'absolute', left: sc(5), right: sc(5), bottom: sc(5), flexDirection: 'row', justifyContent: 'center' }}>
            {/* fixed colours: the tile is always dark, in both themes */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: sc(4),
                paddingHorizontal: sc(8),
                paddingVertical: sc(3),
                borderRadius: 99,
                backgroundColor: on ? '#D4FF3F' : 'rgba(255,255,255,0.14)',
              }}
            >
              <Icon name={on ? 'check' : 'cam'} size={sc(10)} color={on ? '#030A0D' : '#F4F1EA'} />
              <Txt size={10} w={700} color={on ? '#030A0D' : '#F4F1EA'}>
                {t(label)}
              </Txt>
            </View>
          </View>
        </View>
      </Press>
    );
  };

  return (
    <Screen
      // extra room under the last row, so on small phones nothing ends right at the pinned button
      style={{ paddingBottom: sc(28) }}
      footer={
        busy ? (
          <View style={{ paddingVertical: sc(14), alignItems: 'center', gap: sc(6) }}>
            <ActivityIndicator color={c.limeText} />
            <Txt size={11} muted>
              {t('ci.saving')}
            </Txt>
          </View>
        ) : (
          <Btn title={t(coached ? 'ci.send' : 'ci.save')} onPress={send} />
        )
      }
    >
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <Txt v="display" size={17}>
          {t('ci.title', { day: t(`dayFull.${todayIdx}` as StringKey) })}
        </Txt>
        {/* the program week belongs to a coaching package; on your own there is none */}
        <Txt size={11} muted style={{ minWidth: sc(38) }} align="end">
          {coached ? t('ci.week', { n: data.program.week }) : ''}
        </Txt>
      </Row>

      {/* the last check-in stays on show until the next one, with every past check-in by date */}
      <CheckinHistory />

      {/* the very first check-in: say what it is for */}
      {first ? (
        <Card pad={10}>
          <Row gap={12}>
            <Visual name="checkin" ratio={4 / 5} radius={12} style={{ width: sc(84) }} />
            <Txt size={12} muted style={{ flex: 1, lineHeight: sc(18) }}>
              {ar
                ? 'أول تسجيل متابعة: وزنك وقياساتك وصورك اليوم هي نقطة البداية. كل أسبوع بعدها نقارن بها.'
                : 'Your first check-in: today\'s weight, measurements and photos are your starting point. Every week after is compared with them.'}
            </Txt>
          </Row>
        </Card>
      ) : null}

      <Rise i={0}>
        <Row gap={8} align="stretch">
          <Card pad={10} style={{ flex: 1 }}>
            <Row between gap={4}>
              <Label>{t('ci.weight')}</Label>
              <Txt size={11} muted>
                {t('common.kg')}
              </Txt>
            </Row>
            <View style={{ marginVertical: sc(6), alignItems: 'flex-start' }}>
              <NumField label={t('ci.weight')} value={weight} step={0.1} min={30} max={300} size={22} noButtons onChange={setWeight} />
            </View>
            {first ? null : (
              <Txt size={11} lime={!same && dw < 0} color={same ? c.muted : dw > 0 ? c.orange : undefined}>
                {arrow(dw)}
                {t('ci.thisWeek', { n: Math.abs(dw).toFixed(1) })}
              </Txt>
            )}
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t(fromScan ? 'ci.bfScan' : 'ci.bf')}</Label>
            <Txt v="num" size={22} style={{ marginTop: sc(2) }}>
              {bf != null ? n(bf.toFixed(1)) : '–'}
              <Txt size={11} muted>
                {' '}
                %
              </Txt>
            </Txt>
            {prevBf != null && bf != null ? (
              <Txt size={11} lime={bf - prevBf <= -0.05} color={bf - prevBf >= 0.05 ? c.orange : Math.abs(bf - prevBf) < 0.05 ? c.muted : undefined}>
                {arrow(bf - prevBf)}
                {n(Math.abs(bf - prevBf).toFixed(1))}
              </Txt>
            ) : null}
            <Row gap={4} style={{ marginTop: sc(2) }}>
              {/* each chip is small to look at but 44 pt tall to tap */}
              <Press onPress={() => setUseScan(false)} accessibilityLabel={t('ci.useNavy')} style={{ minHeight: 44, justifyContent: 'center' }}>
                <View style={{ paddingHorizontal: sc(10), paddingVertical: sc(5), borderRadius: sc(99), backgroundColor: !fromScan ? c.fg : c.panel2 }}>
                  <Txt size={9.5} w={800} color={!fromScan ? c.bg : c.muted}>
                    {t('ci.navyShort')}
                  </Txt>
                </View>
              </Press>
              <Press
                onPress={() => (inbodyBf != null ? setUseScan(true) : router.push('/inbody?start=1' as never))}
                accessibilityLabel={t(inbodyBf != null ? 'ci.useScan' : 'ci.addScan')}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(3), paddingHorizontal: sc(10), paddingVertical: sc(5), borderRadius: sc(99), backgroundColor: fromScan ? c.lime : c.panel2 }}>
                  <Icon name="scan" size={sc(11)} color={fromScan ? c.onLime : c.muted} />
                  <Txt size={9.5} w={800} color={fromScan ? c.onLime : c.muted}>
                    InBody
                  </Txt>
                </View>
              </Press>
            </Row>
          </Card>
        </Row>
      </Rise>

      <Rise i={1}>
        <Card padV={4} padH={12}>
          <Measure label={t('ci.waist')} value={waist} hint={prev?.waist_cm} onChange={setWaist} onBad={markBad('waist')} />
          <Divider />
          <Measure label={t('ci.neck')} value={neck} hint={prev?.neck_cm} onChange={setNeck} onBad={markBad('neck')} />
          {neckTooBig ? (
            <Txt size={11} color={c.orange} style={{ paddingBottom: sc(6) }}>
              {ar ? 'يجب أن يكون محيط الرقبة أصغر من محيط الخصر لحساب نسبة الدهون.' : 'Your neck must be smaller than your waist to work out body fat.'}
            </Txt>
          ) : null}
          {sex === 'female' ? (
            <>
              <Divider />
              <Measure label={t('ci.hips')} value={hips} hint={prev?.hips_cm} onChange={setHips} onBad={markBad('hips')} />
            </>
          ) : null}
        </Card>
      </Rise>

      <Txt size={10} muted>
        {t(fromScan ? 'ci.noteScan' : 'ci.note')}
      </Txt>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('ci.photos')}</Label>
        <Txt size={11} muted>
          {t('ci.photoHint')}
        </Txt>
        {/* owner rule: women's photos are never seen by the coach; men choose, and only on 1-on-1 */}
        <Row gap={8} style={{ alignItems: 'center' }}>
          <Icon name="lock" size={sc(13)} color={c.muted} />
          <Txt size={11} muted style={{ flex: 1 }}>
            {t(!coached ? 'ci.privSelf' : sex === 'male' ? 'ci.privM' : 'ci.privF')}
          </Txt>
        </Row>
        {coached && sex === 'male' ? (
          <Row between style={{ alignItems: 'center' }}>
            <Txt size={12}>{t('ci.shareM')}</Txt>
            <Toggle
              on={shareOn}
              label={t('ci.shareM')}
              onChange={async (v) => {
                setShareOn(v);
                if (await data.saveProfile({ share_photos: v })) {
                  setShareOn(!v);
                  showToast(t('auth.err.failed'));
                }
              }}
            />
          </Row>
        ) : null}
        <Row gap={8}>
          {photoTile('front', 'ci.front')}
          {photoTile('side', 'ci.side')}
          {photoTile('back', 'ci.backPhoto')}
        </Row>
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{t('ci.how')}</Label>
        {(['energy', 'sleep', 'hunger', 'stress'] as const).map((k) => (
          <Row key={k} between>
            <Txt size={12}>{t(`ci.${k}` as StringKey)}</Txt>
            <Row gap={4}>
              {[1, 2, 3, 4, 5].map((v) => (
                // a 44 pt tall target around each thin bar; the label is read out in the app's language
                <Press key={v} onPress={() => setScores({ ...scores, [k]: v })} accessibilityLabel={t('ci.rateA11y', { what: t(`ci.${k}` as StringKey), n: v })}>
                  <View style={{ minHeight: 44, minWidth: sc(30), justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ width: sc(26), height: sc(8), borderRadius: 4, backgroundColor: v <= scores[k] ? c.lime : c.line }} />
                  </View>
                </Press>
              ))}
            </Row>
          </Row>
        ))}
      </Rise>
    </Screen>
  );
}

/** A measurement box that starts empty: last week's number is only a grey hint; empty = not saved.
 * A number outside 20–200 cm is not saved, and the box says so under it. */
function Measure({ label, value, hint, onChange, onBad }: { label: string; value: number | null; hint?: number | null; onChange: (v: number | null) => void; onBad: (bad: boolean) => void }) {
  const { t, c, lang } = useUI();
  const [text, setText] = useState(value == null ? '' : String(value));
  const typed = parseFloat(latinDigits(text).replace(/[,٫]/g, '.').replace(/[^0-9.]/g, ''));
  const bad = text.trim() !== '' && !(Number.isFinite(typed) && typed >= 20 && typed <= 200);
  return (
    <View style={{ paddingVertical: sc(6), gap: sc(4) }}>
      <Row between>
        <Txt size={13} muted style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </Txt>
        {/* "cm" sits inside the box as a suffix, so a long label never wraps */}
        <View style={{ flexDirection: 'row', alignItems: 'center', width: sc(112), minHeight: 44, borderRadius: sc(10), borderWidth: 1, borderColor: bad ? c.orange : c.line, backgroundColor: c.panel2, paddingHorizontal: sc(8) }}>
          <TextInput
            value={text}
            onChangeText={(x) => {
              setText(x);
              const v = parseFloat(latinDigits(x).replace(/[,٫]/g, '.').replace(/[^0-9.]/g, ''));
              const ok = Number.isFinite(v) && v >= 20 && v <= 200;
              onChange(ok ? Math.round(v * 10) / 10 : null);
              onBad(x.trim() !== '' && !ok);
            }}
            placeholder={hint != null ? String(Number(hint)) : '–'}
            placeholderTextColor={c.muted}
            keyboardType="decimal-pad"
            returnKeyType="done"
            maxLength={5}
            accessibilityLabel={label}
            style={{ flex: 1, width: '100%', minWidth: 0, fontFamily: 'Oswald_600SemiBold', fontSize: sc(15), color: c.fg, minHeight: 44, textAlign: 'center' }}
          />
          <Txt size={11} muted>
            {t('common.cm')}
          </Txt>
        </View>
      </Row>
      {bad ? (
        <Txt size={11} color={c.orange}>
          {lang === 'ar' ? 'أدخل قياسًا من 20 إلى 200 سم.' : 'Enter a measurement between 20 and 200 cm.'}
        </Txt>
      ) : null}
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
