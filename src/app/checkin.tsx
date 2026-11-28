import React, { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Mannequin } from '../components/Mannequin';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, Divider, IconBtn, Pill, Press, Rise, Row, success } from '../components/ui';
import { navyBodyFat } from '../data/bodyfat';
import { goBack } from '../data/nav';
import { profileSample, weights } from '../data/sample';
import { StringKey } from '../i18n/strings';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// 07 · Weekly check-in: weight, measurements, Navy body fat, 3 photos, week ratings
export default function CheckIn() {
  const app = useApp();
  const { c, t, n, set, showToast, sex, height, checkinDay } = app;
  const prevWeight = weights[weights.length - 2];
  const [weightText, setWeightText] = useState((app.lastCheckin?.weight ?? app.weight).toFixed(1));
  const weight = Math.min(300, Math.max(20, parseFloat(weightText.replace(',', '.')) || 0));
  const setWeight = (v: number) => setWeightText(v.toFixed(1));
  const [waist, setWaist] = useState(84);
  const [neck, setNeck] = useState(38);
  const [hips, setHips] = useState(98);
  const [photos, setPhotos] = useState({ front: true, side: true, back: false });
  const [scores, setScores] = useState({ energy: 4, sleep: 3, hunger: 2, stress: 2 });

  const bf = navyBodyFat({ sex, height, waist, neck, hips });
  const prevBf = navyBodyFat({ sex, height, waist: waist + 1.5, neck, hips: hips + 0.5 });
  const dw = weight - prevWeight;
  const arrow = (v: number) => (v <= 0 ? '▼' : '▲');

  const send = () => {
    success();
    set({
      weight,
      lastCheckin: { weight, bf },
      messages: [...app.messages, { id: `ci${Date.now()}`, from: 'me', text: t('ci.chat', { w: weight.toFixed(1), bf: bf.toFixed(1) }) }],
    });
    showToast(t('ci.sent'));
    goBack();
  };

  const photoTile = (key: 'front' | 'side' | 'back', label: StringKey) => {
    const on = photos[key];
    return (
      <Press
        key={key}
        style={{ flex: 1 }}
        onPress={() => {
          setPhotos({ ...photos, [key]: !on });
          if (!on) showToast(t('ci.photoSoon'));
        }}
      >
        <View
          style={{
            height: sc(96),
            borderRadius: sc(14),
            backgroundColor: on ? c.panel2 : 'transparent',
            borderWidth: on ? 1 : 1.5,
            borderStyle: on ? 'solid' : 'dashed',
            borderColor: on ? c.limeText : c.line,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {on ? (
            <>
              <Mannequin height={sc(84)} opacity={0.85} scaleX={key === 'side' ? 0.55 : 1} />
              <Pill lime icon="check" style={{ position: 'absolute', left: sc(5), bottom: sc(5) }}>
                {t(label)}
              </Pill>
            </>
          ) : (
            <>
              <Icon name="cam" size={sc(22)} color={c.muted} />
              <Txt size={11} muted align="center">
                {t(label)}
              </Txt>
            </>
          )}
        </View>
      </Press>
    );
  };

  return (
    <Screen footer={<Btn title={t('ci.send')} onPress={send} />}>
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <Txt v="display" size={17}>
          {t('ci.title', { day: t(`dayFull.${checkinDay}` as StringKey) })}
        </Txt>
        <Txt size={11} muted style={{ minWidth: sc(38) }} align="end">
          {t('ci.week', { n: profileSample.week })}
        </Txt>
      </Row>

      <Rise i={0}>
        <Row gap={8} align="stretch">
          <Card pad={10} style={{ flex: 1 }}>
            <Row between gap={4}>
              <Label>{t('ci.weight')}</Label>
              <Row gap={4}>
                <Mini sign="−" onPress={() => setWeight(Math.round((weight - 0.1) * 10) / 10)} />
                <Mini sign="+" onPress={() => setWeight(Math.round((weight + 0.1) * 10) / 10)} />
              </Row>
            </Row>
            <Row gap={4} align="baseline">
              <TextInput
                value={weightText}
                onChangeText={setWeightText}
                onBlur={() => setWeight(weight)}
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={5}
                accessibilityLabel={t('ci.weight')}
                style={{ fontFamily: 'Oswald_600SemiBold', fontSize: sc(22), color: c.fg, minWidth: sc(58), padding: 0, borderBottomWidth: 1, borderBottomColor: c.line }}
              />
              <Txt size={11} muted>
                {t('common.kg')}
              </Txt>
            </Row>
            <Txt size={11} lime={dw <= 0} color={dw > 0 ? c.orange : undefined}>
              {arrow(dw)} {t('ci.thisWeek', { n: Math.abs(dw).toFixed(1) })}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t('ci.bf')}</Label>
            <Txt v="num" size={22} style={{ marginTop: sc(2) }}>
              {n(bf.toFixed(1))}
              <Txt size={11} muted>
                {' '}
                %
              </Txt>
            </Txt>
            <Txt size={11} lime>
              {arrow(bf - prevBf)} {n(Math.abs(bf - prevBf).toFixed(1))}
            </Txt>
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
        {t('ci.note')}
      </Txt>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('ci.photos')}</Label>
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

function Mini({ sign, onPress }: { sign: string; onPress: () => void }) {
  const { c } = useApp();
  return (
    <Press onPress={onPress} accessibilityLabel={sign}>
      <View style={{ width: sc(30), height: sc(30), borderRadius: sc(15), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" latin size={14} align="center">
          {sign}
        </Txt>
      </View>
    </Press>
  );
}

function Measure({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const { n, t } = useApp();
  return (
    <Row between style={{ paddingVertical: sc(6) }}>
      <Txt size={13} muted>
        {label}
      </Txt>
      <Row gap={8}>
        <Mini sign="−" onPress={() => onChange(value - 0.5)} />
        <Txt v="num" size={14} align="center" style={{ minWidth: sc(58) }}>
          {n(value % 1 ? value.toFixed(1) : value)} {t('common.cm')}
        </Txt>
        <Mini sign="+" onPress={() => onChange(value + 0.5)} />
      </Row>
    </Row>
  );
}
