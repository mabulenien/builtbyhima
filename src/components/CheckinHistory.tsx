import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { StringKey } from '../i18n/strings';
import { useApp } from '../state/app';
import { Checkin, PhotoPos, useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Label, Txt } from './Txt';
import { Card, Press, Row } from './ui';

const POS: PhotoPos[] = ['front', 'side', 'back'];

/** Check-in screen (owner Dec 21): the last check-in stays on show until the next check-in day,
 * with its numbers and photos, the next check-in date, and every past check-in by date (tap one to see it). */
export function CheckinHistory() {
  const { c, t, n, lang, checkinDay } = useApp();
  const { checkins, photoUrl } = useData();
  const ar = lang === 'ar';
  const [pick, setPick] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [got, setGot] = useState<{ k: string; u: Partial<Record<PhotoPos, string>> }>({ k: '', u: {} });
  const last = checkins[checkins.length - 1];
  const shown: Checkin | undefined = checkins.find((x) => x.id === pick) ?? last;
  const f = shown?.photo_front;
  const s = shown?.photo_side;
  const b = shown?.photo_back;
  useEffect(() => {
    let live = true;
    const paths: Partial<Record<PhotoPos, string | null>> = { front: f, side: s, back: b };
    Promise.all(POS.map((p) => (paths[p] ? photoUrl(paths[p]!) : Promise.resolve(null)))).then((r) => {
      if (live) setGot({ k: `${f}|${s}|${b}`, u: { front: r[0] ?? undefined, side: r[1] ?? undefined, back: r[2] ?? undefined } });
    });
    return () => {
      live = false;
    };
  }, [f, s, b, photoUrl]);
  // only the photos of the check-in on show (never the last one's while the next loads)
  const urls = got.k === `${f}|${s}|${b}` ? got.u : {};
  if (!last || !shown) return null;

  const fmt = (d: string, long?: boolean) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  // the next check-in: the next planned check-in day after the last one (a week on if it was done on that day)
  const lastDate = new Date(`${last.checkin_date}T12:00:00`);
  const lastIdx = (lastDate.getDay() + 1) % 7; // 0 = Saturday, like checkinDay
  const ahead = (checkinDay - lastIdx + 7) % 7 || 7;
  const next = new Date(lastDate.getTime() + ahead * 86400000);
  const nextStr = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  const isLast = shown.id === last.id;
  const num = (v: number | null | undefined, unit: string) => (v != null ? `${n(Number(v).toFixed(1))} ${unit}` : '–');
  const hasPhotos = (x: Checkin) => !!(x.photo_front || x.photo_side || x.photo_back);
  const anyUrl = POS.some((p) => urls[p]);

  return (
    <Card pad={12}>
      <Row between>
        <Label>{isLast ? (ar ? 'آخر متابعة' : 'Last check-in') : ar ? 'متابعة سابقة' : 'Past check-in'}</Label>
        <Txt size={11} w={700}>
          {fmt(shown.checkin_date, true)}
        </Txt>
      </Row>
      <Row gap={8} style={{ marginTop: sc(8) }}>
        {[
          [ar ? 'الوزن' : 'Weight', num(shown.weight_kg, t('common.kg'))],
          [ar ? 'الخصر' : 'Waist', num(shown.waist_cm, t('common.cm'))],
          [ar ? 'الدهون' : 'Body fat', num(shown.body_fat_pct, '%')],
        ].map(([k, v]) => (
          <View key={k} style={{ flex: 1 }}>
            <Txt size={10.5} muted>
              {k}
            </Txt>
            <Txt v="num" size={16} numberOfLines={1} adjustsFontSizeToFit>
              {v}
            </Txt>
          </View>
        ))}
      </Row>
      {hasPhotos(shown) ? (
        <Row gap={6} style={{ marginTop: sc(10) }}>
          {POS.map((p) => (
            <View key={p} style={{ flex: 1, height: sc(96), borderRadius: sc(10), overflow: 'hidden', backgroundColor: '#030A0D', alignItems: 'center', justifyContent: 'center' }}>
              {urls[p] ? <Image source={{ uri: urls[p] }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} resizeMode="cover" /> : anyUrl ? <Txt size={10} color="#8A8F87">–</Txt> : null}
            </View>
          ))}
        </Row>
      ) : (
        <Txt size={11} muted style={{ marginTop: sc(8) }}>
          {ar ? 'لا توجد صور محفوظة لهذه المتابعة.' : 'No photos kept for this check-in.'}
        </Txt>
      )}
      <Row gap={6} style={{ marginTop: sc(10), alignItems: 'center' }}>
        <Icon name="calendar" size={sc(13)} color={c.limeText} />
        <Txt size={11.5} style={{ flex: 1 }}>
          {ar ? 'المتابعة القادمة: ' : 'Next check-in: '}
          <Txt size={11.5} w={800}>
            {`${t(`dayFull.${checkinDay}` as StringKey)} ${fmt(nextStr)}`}
          </Txt>
        </Txt>
      </Row>
      {checkins.length > 1 ? (
        <>
          <Press onPress={() => setOpen(!open)} accessibilityLabel={ar ? 'كل المتابعات' : 'All check-ins'} style={{ minHeight: 44, justifyContent: 'center', marginTop: sc(4) }}>
            <Row between>
              <Txt size={12} w={800} lime>
                {ar ? `كل المتابعات (${n(checkins.length)})` : `All check-ins (${checkins.length})`}
              </Txt>
              <Txt size={12} w={800} lime>
                {open ? '▴' : '▾'}
              </Txt>
            </Row>
          </Press>
          {open
            ? [...checkins].reverse().map((x) => (
                <Press key={x.id} onPress={() => setPick(x.id)} accessibilityLabel={fmt(x.checkin_date)}>
                  <Row between style={{ minHeight: 40, borderTopWidth: 1, borderColor: c.line, alignItems: 'center' }}>
                    <Row gap={6} style={{ alignItems: 'center' }}>
                      {hasPhotos(x) ? <Icon name="cam" size={sc(12)} color={c.muted} /> : <View style={{ width: sc(12) }} />}
                      <Txt size={12} w={x.id === shown.id ? 800 : 500} lime={x.id === shown.id}>
                        {fmt(x.checkin_date)}
                      </Txt>
                    </Row>
                    <Txt size={11.5} muted>
                      {[num(x.weight_kg, t('common.kg')), x.waist_cm != null ? num(x.waist_cm, t('common.cm')) : null, x.body_fat_pct != null ? num(x.body_fat_pct, '%') : null].filter(Boolean).join(' · ')}
                    </Txt>
                  </Row>
                </Press>
              ))
            : null}
        </>
      ) : null}
    </Card>
  );
}
