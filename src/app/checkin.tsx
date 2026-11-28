import React, { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '../components/Icon';
import { Figure, FIGURE_BG } from '../components/Figure';
import { NumField } from '../components/NumField';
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
  const { c, t, n, set, showToast, sex, height, checkinDay, coached } = app;
  const prevWeight = weights[weights.length - 2];
  const [weight, setWeight] = useState(app.lastCheckin?.weight ?? app.weight);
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
    if (coached) {
      // Hima's clients: the check-in goes to him in the chat
      set({
        weight,
        lastCheckin: { weight, bf },
        messages: [...app.messages, { id: `ci${Date.now()}`, from: 'me', text: t('ci.chat', { w: weight.toFixed(1), bf: bf.toFixed(1) }) }],
      });
      showToast(t('ci.sent'));
    } else {
      // on their own: it is saved privately and the app gives the feedback
      set({ weight, lastCheckin: { weight, bf } });
      const diff = Math.abs(dw).toFixed(1);
      showToast(t(Math.abs(dw) < 0.05 ? 'ci.fbSame' : dw < 0 ? 'ci.fbDown' : 'ci.fbUp', { n: diff }));
    }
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
          <Figure view={key} height={sc(88)} opacity={on ? 1 : 0.45} />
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
    <Screen footer={<Btn title={t(coached ? 'ci.send' : 'ci.save')} onPress={send} />}>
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
