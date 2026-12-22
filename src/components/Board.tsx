// Coach · Today: the to-do list by job, and what happened (owner, Dec 22: nothing may be missed).
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { byDay, FeedItem, Job, JobItem } from '../data/board';
import type { Currency } from '../data/money';
import { money } from '../data/money';
import { CoachKey, useK } from '../i18n/coach';
import { useDir, useUI } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { FlagLine, Initials, shortDate, useWhen } from './CoachUI';
import { Empty, Panel, Tag, useWide } from './Dash';
import { Icon, IconName } from './Icon';
import { Txt } from './Txt';
import { Divider, Pill, Press } from './ui';

const GROUPS: { id: Job['group']; label: CoachKey }[] = [
  { id: 'answer', label: 'gAnswer' },
  { id: 'slipping', label: 'gSlipping' },
  { id: 'money', label: 'gMoney' },
  { id: 'know', label: 'gKnow' },
];

/** Every job with somebody in it, grouped; tap one to see who. The jobs with nobody are named at the end. */
export function JobList({ jobs }: { jobs: Job[] }) {
  const { c, n } = useUI();
  const d = useDir();
  const k = useK();
  const [open, setOpen] = useState<string | null>(null);
  const waiting = jobs.filter((j) => j.items.length);
  const clear = jobs.filter((j) => !j.items.length);
  const toneOf = (g: Job['group']) => (g === 'slipping' ? c.red : g === 'answer' ? c.limeText : g === 'money' ? c.orange : c.muted);

  return (
    <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(12) }}>
      {waiting.length ? null : <Empty icon="check" title={k('allClear')} body={k('allClearD')} />}
      {GROUPS.map((g) => {
        const list = waiting.filter((j) => j.group === g.id);
        if (!list.length) return null;
        return (
          <View key={g.id} style={{ paddingBottom: sc(6) }}>
            <Txt size={11} w={700} color={toneOf(g.id)} style={{ paddingTop: sc(6), paddingBottom: sc(2) }}>
              {k(g.label)}
            </Txt>
            {list.map((j, i) => {
              const on = open === j.id;
              const names = j.items.map((x) => x.title.split(' ')[0]).filter(Boolean);
              return (
                <View key={j.id}>
                  {i > 0 ? <Divider /> : null}
                  <Press onPress={() => setOpen(on ? null : j.id)} accessibilityLabel={k(j.label)} haptic={false}>
                    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9), minHeight: sc(48) }}>
                      <View style={{ width: sc(30), height: sc(30), borderRadius: sc(10), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name={j.icon} size={sc(15)} color={toneOf(g.id)} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Txt w={700} size={13}>
                          {k(j.label)}
                        </Txt>
                        {names.length && !on ? (
                          <Txt size={11} muted numberOfLines={1}>
                            {names.slice(0, 3).join(d.row === 'row-reverse' ? '، ' : ', ')}
                            {names.length > 3 ? ` +${n(names.length - 3)}` : ''}
                          </Txt>
                        ) : null}
                      </View>
                      <Txt v="num" size={17} color={toneOf(g.id)}>
                        {n(j.items.length)}
                      </Txt>
                      <View style={{ transform: [{ rotate: on ? '-90deg' : '90deg' }] }}>
                        <Icon name="chev" size={sc(12)} color={c.muted} />
                      </View>
                    </View>
                  </Press>
                  {on ? (
                    <View style={{ borderRadius: sc(14), backgroundColor: c.panel2, paddingHorizontal: sc(10), marginBottom: sc(8) }}>
                      {j.items.map((x, m) => (
                        <View key={x.key}>
                          {m > 0 ? <Divider /> : null}
                          <Who item={x} />
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        );
      })}
      {clear.length ? (
        <View style={{ flexDirection: d.row, gap: sc(8), paddingTop: sc(8), borderTopWidth: 1, borderColor: c.line }}>
          <Icon name="check" size={sc(14)} color={c.limeText} />
          <Txt size={11} muted style={{ flex: 1, lineHeight: sc(17) }}>
            <Txt size={11} w={700}>
              {k('jobsClear')}
            </Txt>
            {`: ${clear.map((j) => k(j.label)).join(' · ')}`}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

function Who({ item }: { item: JobItem }) {
  const { c, n, lang } = useUI();
  const wide = useWide();
  const d = useDir();
  const k = useK();
  const { replyOk } = useCoach();
  const t = item.text;
  const done = item.clear ? (
    <Pill big style={{ backgroundColor: c.panel }} onPress={() => replyOk(item.clear!.id)}>{k('noReply')}</Pill>
  ) : null;
  return (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
      <Press style={{ flex: 1 }} onPress={() => (item.go ? router.push(item.go as never) : null)} accessibilityLabel={item.title || (t ? k(t.key) : '')}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9) }}>
          {item.title ? <Initials uid={item.uid} name={item.title} size={30} /> : null}
          <View style={{ flex: 1, minWidth: 0, gap: sc(2) }}>
            {item.title ? (
              <Txt w={700} size={12.5} numberOfLines={1}>
                {item.title}
              </Txt>
            ) : null}
            {item.flag ? <FlagLine flag={item.flag} /> : null}
            {t ? (
              <Txt size={11.5} muted>
                {k(t.key, { ...(t.n != null ? { n: n(t.n) } : {}), ...(t.d ? { d: n(shortDate(t.d, lang)) } : {}) })}
              </Txt>
            ) : null}
            {/* a phone has no room for it beside the text */}
            {done && !wide ? <View style={{ flexDirection: d.row, paddingTop: sc(6) }}>{done}</View> : null}
          </View>
          {item.go && !item.clear ? (
            <View style={{ transform: d.mirror }}>
              <Icon name="chev" size={sc(13)} color={c.muted} />
            </View>
          ) : null}
        </View>
      </Press>
      {wide ? done : null}
    </View>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const EV_ICON: Record<FeedItem['kind'], IconName> = { join: 'me', checkin: 'scale', msg: 'coach', workout: 'train', pay: 'wallet', sub: 'wallet', cancel: 'close', refund: 'refresh', inbody: 'scan', slip: 'refresh', post: 'image' };

/** What happened in the last 14 days, by day, newest first. */
export function FeedPanel({ feed, first }: { feed: FeedItem[]; first: number }) {
  const { c, n } = useUI();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const [more, setMore] = useState(0);
  const max = first + more;

  const amount = (x: FeedItem) => (x.amount != null && x.cur ? (x.amount % 1 ? `\u2066${n(x.amount)} ${x.cur}\u2069` : money(Number(x.amount), x.cur as Currency, n)) : '');
  const say = (x: FeedItem): string => {
    const [what] = (x.txt ?? '').split('|');
    switch (x.kind) {
      case 'join':
        return k(x.coached ? 'evJoin' : 'evJoinSelf');
      case 'checkin':
        return k('evCheckin', { n: n(x.n ?? 0) });
      case 'msg':
        return x.n === 1 ? k('evMsg1') : k('evMsg', { n: n(x.n ?? 0) });
      case 'workout':
        return k('evWorkout', { n: n(x.n ?? 0) });
      case 'pay':
        return k(what === 'refunded' ? 'evPayBack' : what === 'pending' ? 'evPending' : 'evPay', { v: amount(x) });
      case 'sub':
        return Number(x.amount) === 0 ? k('evTrial') : `${k(what.endsWith('yearly') ? 'evSubYear' : 'evSubMonth')} · ${amount(x)}`;
      case 'cancel':
        return k('evCancel');
      case 'refund':
        return k('evRefund');
      case 'inbody':
        return x.n == null ? k('evInbody0') : k('evInbody', { n: n(x.n) });
      case 'slip':
        return k('evSlip');
      case 'post':
        return k('evPost');
    }
  };
  const isTest = (x: FeedItem) => x.txt === 'test' || !!x.txt?.endsWith('|test');
  const go = (x: FeedItem) => {
    if (!x.coached) return router.push('/coach/clients?view=self' as never);
    if (!x.id) return router.push('/coach/payments' as never);
    if (x.kind === 'msg') return router.push(`/coach/chat/${x.id}` as never);
    if (x.kind === 'checkin' && x.txt) return router.push(`/coach/checkin/${x.txt}?client=${x.id}` as never);
    router.push(`/coach/client/${x.id}` as never);
  };
  const color = (x: FeedItem) => (x.kind === 'cancel' || x.kind === 'refund' ? c.red : x.kind === 'pay' || x.kind === 'sub' ? c.limeText : c.muted);

  return (
    <Panel title={k('feedTitle')} flush>
      <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(6) }}>
        {feed.length ? null : <Empty icon="clock" title={k('feedNone')} />}
        {byDay(feed.slice(0, max)).map((g) => (
          <View key={g.day}>
            <Txt size={10.5} w={700} muted style={{ paddingTop: sc(6), paddingBottom: sc(2) }}>
              {cap(when.day(g.items[0].at))}
            </Txt>
            {g.items.map((x, i) => (
              <Press key={`${x.at}${x.kind}${x.id}${i}`} onPress={() => go(x)} accessibilityLabel={`${x.name ?? ''} ${say(x)}`} haptic={false}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(7) }}>
                  <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={EV_ICON[x.kind]} size={sc(13)} color={color(x)} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt w={700} size={12.5} numberOfLines={1}>
                      {x.name || k(x.id ? 'noName' : 'formerClient')}
                    </Txt>
                    <Txt size={11.5} muted>
                      {say(x)}
                    </Txt>
                  </View>
                  {isTest(x) ? <Tag text={k('feedTest')} tone="soft" /> : null}
                  <Txt size={10.5} muted>
                    {when.clock(x.at)}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>
        ))}
        {feed.length > max ? (
          <Press onPress={() => setMore((m) => m + 15)}>
            <Txt size={12} w={700} lime align="center" style={{ paddingVertical: sc(10) }}>
              {k('feedMore')}
            </Txt>
          </Press>
        ) : null}
      </View>
    </Panel>
  );
}
