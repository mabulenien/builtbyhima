// Coach · one client: recovery from their watch or ring (sleep, resting heart rate, HRV, steps,
// synced from Apple Health / Health Connect into health_samples) and their "Make it up" slips.
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { addDays, Slip, slipMissed, ymd } from '../data/coach';
import { CoachKey, useK } from '../i18n/coach';
import { supabase } from '../lib/supabase';
import { useApp, useDir } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { shortDate } from './CoachUI';
import { Label, Txt } from './Txt';
import { Card } from './ui';

type Kind = 'sleep_min' | 'resting_hr' | 'hrv' | 'steps';
type Day = { day: string } & Partial<Record<Kind, number>>;

const KINDS: Kind[] = ['sleep_min', 'resting_hr', 'hrv', 'steps'];

/** A believable sample week for the demo clients (a short night two days ago). */
function sampleDays(seed: string): Day[] {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const t = ymd(new Date());
  return Array.from({ length: 7 }, (_, i) => {
    const short = i === 4;
    return {
      day: addDays(t, i - 6),
      sleep_min: Math.round((short ? 330 : 400) + r() * 80),
      resting_hr: Math.round((short ? 63 : 57) + r() * 4),
      hrv: Math.round((short ? 38 : 52) + r() * 10),
      steps: Math.round(5500 + r() * 6000),
    };
  });
}

/** Last value against the average of the days before it: good / fair / low (null = not enough data). */
export function recovery(days: Day[]): 'good' | 'ok' | 'low' | null {
  const has = (k: Kind) => days.filter((d) => d[k] != null);
  const hrv = has('hrv');
  const rhr = has('resting_hr');
  if (hrv.length < 3 && rhr.length < 3) return null;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  let score = 0;
  if (hrv.length >= 3) {
    const last = hrv[hrv.length - 1].hrv!;
    const base = avg(hrv.slice(0, -1).map((d) => d.hrv!));
    score += last >= base * 0.95 ? 1 : last < base * 0.85 ? -1 : 0;
  }
  if (rhr.length >= 3) {
    const last = rhr[rhr.length - 1].resting_hr!;
    const base = avg(rhr.slice(0, -1).map((d) => d.resting_hr!));
    score += last <= base + 2 ? 1 : last > base + 5 ? -1 : 0;
  }
  const sl = has('sleep_min');
  if (sl.length && sl[sl.length - 1].sleep_min! < 360) score -= 1;
  return score >= 1 ? 'good' : score <= -1 ? 'low' : 'ok';
}

export function ClientTracking({ clientId }: { clientId: string }) {
  const { c, n, lang } = useApp();
  const d = useDir();
  const k = useK();
  const { demo, slips } = useCoach();
  const [loaded, setDays] = useState<Day[] | null>(null);
  const sample = useMemo(() => (demo ? sampleDays(clientId) : null), [demo, clientId]);
  const days = sample ?? loaded;

  useEffect(() => {
    if (demo) return;
    let live = true;
    const since = new Date(`${addDays(ymd(new Date()), -7)}T00:00:00`).toISOString();
    supabase
      .from('health_samples')
      .select('kind, value, start_at')
      .eq('client_id', clientId)
      .in('kind', KINDS)
      .gte('start_at', since)
      .order('start_at')
      .then(
        ({ data }) => {
          if (!live) return;
          const by = new Map<string, Day>();
          for (const x of (data ?? []) as { kind: Kind; value: number; start_at: string }[]) {
            const day = ymd(new Date(x.start_at));
            const row = by.get(day) ?? { day };
            row[x.kind] = Number(x.value);
            by.set(day, row);
          }
          setDays([...by.values()].sort((a, b) => (a.day < b.day ? -1 : 1)));
        },
        () => live && setDays([]),
      );
    return () => {
      live = false;
    };
  }, [clientId, demo]);

  const mine = slips.filter((s) => s.client_id === clientId);
  const last = (key: Kind) => [...(days ?? [])].reverse().find((x) => x[key] != null)?.[key] ?? null;
  const sleep = last('sleep_min');
  const rhr = last('resting_hr');
  const hrv = last('hrv');
  const steps = last('steps');
  const rec = days ? recovery(days) : null;
  const recColor = rec === 'good' ? c.limeText : rec === 'low' ? c.red : c.orange;
  const anyBody = sleep != null || rhr != null || hrv != null;
  const maxSleep = Math.max(1, ...(days ?? []).map((x) => x.sleep_min ?? 0));

  const tile = (label: string, value: string) => (
    <View style={{ flex: 1, minWidth: sc(70) }}>
      <Txt size={10} muted>
        {label}
      </Txt>
      <Txt size={15} w={800}>
        {value}
      </Txt>
    </View>
  );

  const slipLabel: Record<Slip['slip'], CoachKey> = { workout: 'slipWorkout', food: 'slipFood', both: 'slipBoth' };

  return (
    <View style={{ gap: sc(8) }}>
      <Label>{k('trackTitle')}</Label>
      <Card>
        {days == null ? null : !anyBody && steps == null ? (
          <Txt size={11.5} muted style={{ lineHeight: sc(17) }}>
            {k('trackNone')}
          </Txt>
        ) : (
          <View style={{ gap: sc(12) }}>
            {rec ? (
              <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
                <View style={{ width: sc(10), height: sc(10), borderRadius: sc(5), backgroundColor: recColor }} />
                <Txt w={800} size={13.5}>
                  {k('trackRecovery')}: <Txt w={800} size={13.5} color={recColor}>{k(rec === 'good' ? 'recGood' : rec === 'low' ? 'recLow' : 'recOk')}</Txt>
                </Txt>
              </View>
            ) : null}
            <View style={{ flexDirection: d.row, gap: sc(8), flexWrap: 'wrap' }}>
              {tile(k('trackSleep'), sleep != null ? k('hours', { n: n(Math.round((sleep / 60) * 10) / 10) }) : '–')}
              {tile(k('trackRhr'), rhr != null ? `${n(rhr)} ${k('bpm')}` : '–')}
              {tile(k('trackHrv'), hrv != null ? `${n(hrv)} ${k('ms')}` : '–')}
              {tile(k('trackSteps'), steps != null ? n(Math.round(steps).toLocaleString('en-US')) : '–')}
            </View>
            {/* 7 nights of sleep: a tall bar is a long night */}
            {days && days.some((x) => x.sleep_min) ? (
              <View style={{ flexDirection: d.row, alignItems: 'flex-end', gap: sc(6), height: sc(48) }}>
                {days.map((x) => (
                  <View key={x.day} style={{ flex: 1, alignItems: 'center', gap: sc(3) }}>
                    <View style={{ width: '100%', height: sc(34) * ((x.sleep_min ?? 0) / maxSleep), minHeight: 2, borderRadius: sc(4), backgroundColor: (x.sleep_min ?? 0) < 360 ? c.orange : c.limeText, opacity: x.sleep_min ? 1 : 0.2 }} />
                    <Txt size={9} muted>
                      {n(shortDate(x.day, lang).split(' ')[0])}
                    </Txt>
                  </View>
                ))}
              </View>
            ) : null}
            <Txt size={10.5} muted>
              {k('trackD')}
              {rec ? ` · ${k('recWhy')}` : ''}
            </Txt>
          </View>
        )}
      </Card>

      <Label>{k('slipsTitle')}</Label>
      <Card>
        {mine.length ? (
          <View style={{ gap: sc(10) }}>
            {mine.slice(0, 6).map((s) => {
              const missed = slipMissed(s);
              const color = s.done ? c.limeText : missed ? c.red : c.orange;
              return (
                <View key={s.made} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
                  <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: color }} />
                  <View style={{ flex: 1 }}>
                    <Txt size={12.5} w={700}>
                      {k(slipLabel[s.slip])} · {n(shortDate(s.made, lang))}
                    </Txt>
                    <Txt size={11} muted>
                      {k(`mu_${s.pick}` as CoachKey)}
                      {s.spun ? ` (${k('slipWheel')})` : ''}
                    </Txt>
                  </View>
                  <Txt size={11.5} w={700} color={color}>
                    {s.done ? k('slipDone') : missed ? k('slipMissed') : k('slipOpen')}
                  </Txt>
                </View>
              );
            })}
          </View>
        ) : (
          <Txt size={11.5} muted>
            {k('slipsNone')}
          </Txt>
        )}
        <Txt size={10.5} muted style={{ marginTop: sc(8) }}>
          {k('slipsD')}
        </Txt>
      </Card>
    </View>
  );
}

