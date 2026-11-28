import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Share, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { Icon } from '../../components/Icon';
import { Mannequin } from '../../components/Mannequin';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Rise, Row } from '../../components/ui';
import { weights as sampleWeights } from '../../data/sample';
import { useApp } from '../../state/app';
import { sc } from '../../theme/scale';

// 08 · Progress: weight curve, distance to goal, before/after slider, share card
export default function Progress() {
  const { c, t, n, lang, lastCheckin, goalWeight, showToast } = useApp();
  const weights = useMemo(() => {
    const w = [...sampleWeights];
    if (lastCheckin) w[w.length - 1] = lastCheckin.weight;
    return w;
  }, [lastCheckin]);
  const current = weights[weights.length - 1];
  const lost = weights[0] - current;
  const toGoal = Math.max(0, current - goalWeight);

  // chart geometry (same proportions as the mockup)
  const W = 290;
  const H = 112;
  const top = Math.ceil(Math.max(...weights)) + 1;
  const bottom = Math.floor(Math.min(goalWeight, ...weights)) - 1;
  const x = (i: number) => 24 + (i * (W - 42)) / (weights.length - 1);
  const y = (w: number) => 10 + ((top - w) / (top - bottom)) * 84;
  const pts = weights.map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ');
  const area = `M${weights.map((w, i) => `${x(i).toFixed(1)} ${y(w).toFixed(1)}`).join(' L')} L${x(weights.length - 1)} 94 L${x(0)} 94 Z`;
  const font = lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_500Medium';
  const mid = (top + bottom) / 2;

  const share = async () => {
    try {
      await Share.share({ message: t('pr.shareText', { n: lost.toFixed(1) }) });
    } catch {
      showToast(t('common.soon'));
    }
  };

  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Row gap={10}>
            <IconBtn name="back" mirror onPress={() => router.navigate('/(tabs)')} label={t('common.back')} />
            <Txt v="display" size={26}>
              {t('pr.title')}
            </Txt>
          </Row>
          <Pill big>{t('pr.weeks')}</Pill>
        </Row>
      </Rise>

      <Rise i={1}>
        <Card>
          <Row between align="flex-start">
            <View>
              <Label>{t('pr.weight')}</Label>
              <Txt v="num" size={26}>
                {n(current.toFixed(1))}{' '}
                <Txt size={11} muted>
                  {t('common.kg')}
                </Txt>
              </Txt>
            </View>
            <View>
              <Txt v="num" size={18} lime align="end">
                {n(`-${lost.toFixed(1)}`)} {t('common.kg')}
              </Txt>
              <Txt size={11} muted align="end">
                {t('pr.toGoal', { n: toGoal.toFixed(1) })}
              </Txt>
            </View>
          </Row>
          <Svg width="100%" height={sc(118)} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: sc(6) }}>
            <G stroke={c.line} strokeWidth={1}>
              <Line x1="24" y1="10" x2="282" y2="10" />
              <Line x1="24" y1="52" x2="282" y2="52" />
              <Line x1="24" y1="94" x2="282" y2="94" />
            </G>
            <G fill={c.muted} fontSize={8} fontFamily={font}>
              <SvgText x="0" y="13">{n(top)}</SvgText>
              <SvgText x="0" y="55">{n(mid % 1 ? mid.toFixed(1) : mid)}</SvgText>
              <SvgText x="0" y="97">{n(bottom)}</SvgText>
            </G>
            <Line x1="24" y1={y(goalWeight)} x2="282" y2={y(goalWeight)} stroke={c.limeText} strokeDasharray="3 4" opacity={0.5} />
            <SvgText x="282" y={y(goalWeight) - 3} fill={c.limeText} fontSize={8} fontFamily={font} textAnchor="end">
              {t('pr.goal', { n: goalWeight })}
            </SvgText>
            <Path d={area} fill={c.lime} opacity={c.mode === 'dark' ? 0.1 : 0.25} />
            <Polyline points={pts} fill="none" stroke={c.limeText} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(weights.length - 1)} cy={y(current)} r={4.5} fill={c.limeText} stroke={c.panel} strokeWidth={2} />
            <G fill={c.muted} fontSize={8} fontFamily={font} textAnchor="middle">
              {[0, 2, 4, 7].map((i) => (
                <SvgText key={i} x={x(i)} y="108">
                  {lang === 'ar' ? `أ${n(i + 1)}` : `W${i + 1}`}
                </SvgText>
              ))}
            </G>
          </Svg>
        </Card>
      </Rise>

      <Rise i={2}>
        <Card pad={10}>
          <Row between>
            <Label>{t('pr.ba')}</Label>
            <Txt size={11} muted>
              {t('pr.baWeeks')}
            </Txt>
          </Row>
          <BeforeAfter />
        </Card>
      </Rise>

      <Rise i={3}>
        <Row gap={8} align="stretch">
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t('pr.waist')}</Label>
            <Txt v="num" size={18} lime>
              {n('-6')} {t('common.cm')}
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t('pr.bf')}</Label>
            <Txt v="num" size={18} lime>
              {n('-3.1')} %
            </Txt>
          </Card>
          <Card pad={10} style={{ flex: 1 }}>
            <Label>{t('pr.logged')}</Label>
            <Txt v="num" size={18}>
              {n('8/8')}
            </Txt>
          </Card>
        </Row>
      </Rise>

      <Rise i={4}>
        <Btn glow icon="share" title={t('pr.share')} onPress={share} />
      </Rise>
    </Screen>
  );
}

/** Drag the lime handle to compare week 1 with week 8 (placeholder figures until real photos exist). */
function BeforeAfter() {
  const { c, lang, n } = useApp();
  const [width, setWidth] = useState(0);
  const [pos, setPos] = useState(0.5);
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef(0);
  const h = sc(130);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => move(e.nativeEvent.pageX),
        onPanResponderMove: (e) => move(e.nativeEvent.pageX),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width],
  );
  function move(pageX: number) {
    if (!width) return;
    setPos(Math.min(0.92, Math.max(0.08, (pageX - left.current) / width)));
  }

  const xPx = pos * width;
  const wk = (i: number) => (lang === 'ar' ? `أ${n(i)}` : `W${i}`);
  return (
    <View
      ref={box}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        box.current?.measureInWindow((px: number) => {
          left.current = px;
        });
      }}
      {...pan.panHandlers}
      style={{ height: h, borderRadius: sc(12), overflow: 'hidden', marginTop: sc(8), backgroundColor: c.panel2 }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: sc(6), alignItems: 'center' }}>
        <Mannequin height={sc(118)} opacity={0.7} scaleX={1.18} />
      </View>
      <Pill style={{ position: 'absolute', left: sc(6), top: sc(6), backgroundColor: c.panel }}>{wk(1)}</Pill>

      <View style={{ position: 'absolute', left: xPx, right: 0, top: 0, bottom: 0, overflow: 'hidden', backgroundColor: c.mode === 'dark' ? '#20251A' : '#E3F0B0' }}>
        <View style={{ position: 'absolute', left: -xPx, width, top: sc(6), alignItems: 'center' }}>
          <Mannequin height={sc(118)} colors={{ abs: c.mode === 'dark' ? '#6E8420' : '#A9C93A', quads: c.mode === 'dark' ? '#5F7320' : '#B7D64A' }} />
        </View>
        <Pill lime style={{ position: 'absolute', right: sc(6), top: sc(6) }}>
          {wk(8)}
        </Pill>
      </View>

      <View style={{ position: 'absolute', left: xPx - 1.5, top: 0, bottom: 0, width: 3, backgroundColor: c.lime }} />
      <View
        style={{
          position: 'absolute',
          left: xPx - sc(15),
          top: h / 2 - sc(15),
          width: sc(30),
          height: sc(30),
          borderRadius: sc(15),
          backgroundColor: c.lime,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="swap" size={sc(15)} color={c.onLime} strokeWidth={2.4} />
      </View>
    </View>
  );
}
