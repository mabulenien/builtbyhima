import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { FIELDS, FieldKey, useInbody } from '../data/inbody';
import { useL } from '../i18n/local';
import { useApp, useDir } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Label, Txt } from './Txt';
import { Btn, Card, Pill, Row } from './ui';

const W = {
  title: ['InBody', 'InBody'],
  scan: ['Scan InBody', 'امسح InBody'],
  sub: ['Camera, PDF or photo. We read the numbers for you.', 'بالكاميرا أو PDF أو صورة. نقرأ الأرقام عنك.'],
  sample: ['Sample', 'مثال'],
  all: ['See all', 'عرض الكل'],
} as const;

/** Progress tab: the latest InBody numbers and the scan button. */
export function InbodyCard() {
  const { c, n, lang } = useApp();
  const d = useDir();
  const L = useL(W);
  const { session } = useData();
  const { scans, sample } = useInbody(session?.user.id ?? null);
  const last = scans[scans.length - 1];
  const prev = scans[scans.length - 2];
  const keys: FieldKey[] = ['smm_kg', 'pbf', 'visceral_level'];
  return (
    <Card onPress={() => router.push('/inbody' as never)}>
      <Row between>
        <Row gap={6}>
          <Icon name="scan" size={sc(15)} color={c.limeText} />
          <Label>{L('title')}</Label>
          {sample ? <Pill>{L('sample')}</Pill> : null}
        </Row>
        <Row gap={3}>
          <Txt size={11} w={700} lime>
            {L('all')}
          </Txt>
          <View style={{ transform: d.mirror }}>
            <Icon name="chev" size={sc(12)} color={c.limeText} />
          </View>
        </Row>
      </Row>
      {last ? (
        <View style={{ flexDirection: d.row, marginTop: sc(10) }}>
          {keys.map((k, i) => {
            const f = FIELDS.find((x) => x.key === k)!;
            const v = last[k];
            const p = prev?.[k];
            const diff = v != null && p != null ? Number(v) - Number(p) : null;
            const good = diff == null ? null : f.better === 'up' ? diff >= 0 : diff <= 0;
            return (
              <View key={k} style={{ flex: 1, paddingHorizontal: sc(6), borderLeftWidth: i && !d.rtl ? 1 : 0, borderRightWidth: i && d.rtl ? 1 : 0, borderColor: c.line }}>
                <Txt size={10.5} muted numberOfLines={1}>
                  {lang === 'ar' ? f.ar : f.en}
                </Txt>
                <Txt v="num" size={20}>
                  {v != null ? n(Number(v).toFixed(f.digits)) : '–'}
                  <Txt size={10} muted>
                    {f.unit === 'kg' ? (lang === 'ar' ? ' كجم' : ' kg') : f.unit === '%' ? '%' : ''}
                  </Txt>
                </Txt>
                {diff != null ? (
                  <Txt w={700} size={10.5} color={good ? c.limeText : c.orange}>
                    {n(`${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff).toFixed(f.digits)}`)}
                  </Txt>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
      <Btn small stretch icon="cam" title={L('scan')} style={{ marginTop: sc(12) }} onPress={() => router.push('/inbody?start=1' as never)} />
      <Txt size={10} muted align="center" style={{ marginTop: sc(6) }}>
        {L('sub')}
      </Txt>
    </Card>
  );
}
