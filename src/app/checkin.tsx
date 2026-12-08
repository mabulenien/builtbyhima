import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Figure, FIGURE_BG } from '../components/Figure';
import { NumField } from '../components/NumField';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, Divider, IconBtn, Pill, Press, Rise, Row, success } from '../components/ui';
import { navyBodyFat } from '../data/bodyfat';
import { useInbody } from '../data/inbody';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp } from '../state/app';
import { PhotoPos, useData } from '../state/data';
import { sc } from '../theme/scale';

// 07 · Weekly check-in: weight, measurements, Navy body fat, 3 photos, week ratings
export default function CheckIn() {
  const app = useApp();
  const { c, t, n, set, showToast, sex, height, checkinDay, coached } = app;
  const data = useData();
  const prev = data.checkins[data.checkins.length - 1];
  const prevWeight = data.weights[data.weights.length - 1];
  const [weight, setWeight] = useState(prevWeight ?? app.weight);
  const [waist, setWaist] = useState(prev?.waist_cm ? Number(prev.waist_cm) : sex === 'female' ? 78 : 88);
  const [neck, setNeck] = useState(prev?.neck_cm ? Number(prev.neck_cm) : sex === 'female' ? 33 : 38);
  const [hips, setHips] = useState(prev?.hips_cm ? Number(prev.hips_cm) : 98);
  const [photos, setPhotos] = useState<Partial<Record<PhotoPos, string>>>({});
  const [scores, setScores] = useState({ energy: 3, sleep: 3, hunger: 3, stress: 3 });
  const [busy, setBusy] = useState(false);

  const navyBf = navyBodyFat({ sex, height, waist, neck, hips });
  // a real InBody scan from the last 7 days is the other way to get body fat
  const ib = useInbody(data.session?.user.id ?? null);
  const lastScan = ib.sample ? undefined : ib.scans[ib.scans.length - 1];
  const [now] = useState(() => Date.now());
  const scanAge = lastScan ? (now - Date.parse(`${lastScan.scan_date}T12:00:00`)) / 86400000 : Infinity;
  const inbodyBf = lastScan?.pbf != null && scanAge <= 7 ? Number(lastScan.pbf) : null;
  const [useScan, setUseScan] = useState(true);
  const fromScan = inbodyBf != null && useScan;
  const bf = fromScan ? inbodyBf! : navyBf;
  const prevBf = prev?.body_fat_pct ?? null;
  const dw = weight - prevWeight;
  const arrow = (v: number) => (v <= 0 ? '▼' : '▲');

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
    setBusy(true);
    const err = await data.addCheckin(
      {
        weight_kg: Math.round(weight * 10) / 10,
        waist_cm: waist,
        neck_cm: neck,
        hips_cm: sex === 'female' ? hips : null,
        body_fat_pct: Math.round(bf * 10) / 10,
        ...scores,
      },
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
        lastCheckin: { weight, bf },
        messages: [...app.messages, { id: `ci${Date.now()}`, from: 'me', text: t('ci.chat', { w: weight.toFixed(1), bf: bf.toFixed(1) }) }],
      });
      if (!err) showToast(t('ci.sent'));
    } else {
      // on their own: it is saved privately and the app gives the feedback
      set({ weight, lastCheckin: { weight, bf } });
      const diff = Math.abs(dw).toFixed(1);
      if (!err) showToast(t(Math.abs(dw) < 0.05 ? 'ci.fbSame' : dw < 0 ? 'ci.fbDown' : 'ci.fbUp', { n: diff }));
    }
    goBack();
  };

  const photoTile = (key: 'front' | 'side' | 'back', label: StringKey) => {
    const uri = photos[key];
    const on = !!uri;
    return (
      <Press
        key={key}
        style={{ flex: 1 }}
        accessibilityLabel={t(label)}
        // tap takes (or retakes) the photo; holding a photo removes it
        onPress={() => takePhoto(key)}
        onLongPress={
          on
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
          {t('ci.title', { day: t(`dayFull.${checkinDay}` as StringKey) })}
        </Txt>
        <Txt size={11} muted style={{ minWidth: sc(38) }} align="end">
          {t('ci.week', { n: data.program.week })}
        </Txt>
      </Row>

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
            <Txt size={11} lime={dw <= 0} color={dw > 0 ? c.orange : undefined}>
              {arrow(dw)} {t('ci.thisWeek', { n: Math.abs(dw).toFixed(1) })}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t(fromScan ? 'ci.bfScan' : 'ci.bf')}</Label>
            <Txt v="num" size={22} style={{ marginTop: sc(2) }}>
              {n(bf.toFixed(1))}
              <Txt size={11} muted>
                {' '}
                %
              </Txt>
            </Txt>
            {prevBf != null ? (
              <Txt size={11} lime={bf - prevBf <= 0} color={bf - prevBf > 0 ? c.orange : undefined}>
                {arrow(bf - prevBf)} {n(Math.abs(bf - prevBf).toFixed(1))}
              </Txt>
            ) : null}
            <Row gap={4} style={{ marginTop: sc(6) }}>
              <Press
                onPress={() => setUseScan(false)}
                accessibilityLabel={t('ci.useNavy')}
                style={{ paddingHorizontal: sc(8), paddingVertical: sc(3), borderRadius: sc(99), backgroundColor: !fromScan ? c.fg : c.panel2 }}
              >
                <Txt size={9.5} w={800} color={!fromScan ? c.bg : c.muted}>
                  {t('ci.navyShort')}
                </Txt>
              </Press>
              <Press
                onPress={() => (inbodyBf != null ? setUseScan(true) : router.push('/inbody?start=1' as never))}
                accessibilityLabel={t(inbodyBf != null ? 'ci.useScan' : 'ci.addScan')}
                style={{ flexDirection: 'row', alignItems: 'center', gap: sc(3), paddingHorizontal: sc(8), paddingVertical: sc(3), borderRadius: sc(99), backgroundColor: fromScan ? c.lime : c.panel2 }}
              >
                <Icon name="scan" size={sc(11)} color={fromScan ? c.onLime : c.muted} />
                <Txt size={9.5} w={800} color={fromScan ? c.onLime : c.muted}>
                  InBody
                </Txt>
              </Press>
            </Row>
          </Card>
        </Row>
      </Rise>

      <Rise i={1}>
        <Card padV={4} padH={12}>
          <Measure label={t('ci.waist')} value={waist} onChange={setWaist} />
          <Divider />
          <Measure label={t('ci.neck')} value={neck} onChange={setNeck} />
          {sex === 'female' ? (
            <>
              <Divider />
              <Measure label={t('ci.hips')} value={hips} onChange={setHips} />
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
                <Press key={v} onPress={() => setScores({ ...scores, [k]: v })} accessibilityLabel={`${k} ${v}`}>
                  <View style={{ paddingVertical: sc(7) }}>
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

function Measure({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const { t } = useApp();
  return (
    <Row between style={{ paddingVertical: sc(6) }}>
      <Txt size={13} muted>
        {label} · {t('common.cm')}
      </Txt>
      <NumField label={label} value={value} step={0.5} min={20} max={200} size={15} onChange={onChange} />
    </Row>
  );
}
