// Coach · the people using "Coach yourself": name, email and what they pay for (owner, Dec 22).
// Nothing about their training, food, body or photos: they train on their own, not with Hima.
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { ymd } from '../data/coach';
import { Face, faceOf } from '../data/faces';
import { useK } from '../i18n/coach';
import { supabase } from '../lib/supabase';
import { useDir, useUI } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { Initials, shortDate } from './CoachUI';
import { Tag } from './Dash';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Avatar, Card, Pill, Press } from './ui';

type SelfRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar: string | null;
  joined_at: string;
  free_until: string | null;
  product_id: string | null;
  price: number | null;
  currency: string | null;
  environment: string | null;
  purchased_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  auto_renew: boolean | null;
};
export type SelfPerson = SelfRow & { face: Face | null };

/** monthly / yearly = paying now; trial = Apple's free days; free = Hima gave access; ended = paid before; none = never paid */
export function selfPlan(p: SelfRow, now = Date.now()): { state: 'paid' | 'trial' | 'free' | 'ended' | 'none'; period: 'monthly' | 'yearly' | null } {
  const period = p.product_id?.endsWith('.yearly') ? 'yearly' : p.product_id?.endsWith('.monthly') ? 'monthly' : null;
  if (period && !p.revoked_at && p.expires_at && Date.parse(p.expires_at) > now) return { state: p.price === 0 ? 'trial' : 'paid', period };
  if (p.free_until && p.free_until >= ymd(new Date(now))) return { state: 'free', period: null };
  return { state: period ? 'ended' : 'none', period };
}

const inDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const demoPeople = (): SelfPerson[] => {
  const base = { avatar: null, free_until: null, environment: 'Production', revoked_at: null, face: null };
  return [
    { ...base, id: 's1', full_name: 'Karim Adel', email: 'karim@example.com', joined_at: inDays(-3), product_id: 'self.yearly', price: 39.99, currency: 'USD', purchased_at: inDays(-3), expires_at: inDays(362), auto_renew: true },
    { ...base, id: 's2', full_name: 'Lina Haddad', email: 'lina@example.com', joined_at: inDays(-12), product_id: 'self.monthly', price: 6.99, currency: 'USD', purchased_at: inDays(-12), expires_at: inDays(18), auto_renew: false },
    { ...base, id: 's3', full_name: 'Omar Said', email: 'omar@example.com', joined_at: inDays(-2), product_id: 'self.yearly', price: 0, currency: 'USD', purchased_at: inDays(-2), expires_at: inDays(5), auto_renew: true },
    { ...base, id: 's4', full_name: 'Mona Fathy', email: 'mona@example.com', joined_at: inDays(-1), product_id: null, price: null, currency: null, purchased_at: null, expires_at: null, auto_renew: null },
  ];
};

/** The list, loaded once for both the count on the switch and the cards. */
export function useSelfUsers() {
  const { demo } = useCoach();
  const [people, setPeople] = useState<SelfPerson[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    if (demo) return setPeople(demoPeople());
    const { data, error } = await supabase.rpc('coach_self_clients');
    setFailed(!!error);
    if (error) return;
    const rows = (data ?? []) as SelfRow[];
    setPeople(await Promise.all(rows.map(async (r) => ({ ...r, price: r.price == null ? null : Number(r.price), face: await faceOf(r.avatar).catch(() => null) }))));
  }, [demo]);
  useEffect(() => {
    load();
  }, [load]);
  return { people, failed, load };
}

export function SelfUsers({ people, failed, retry, query = '' }: { people: SelfPerson[] | null; failed: boolean; retry: () => void; query?: string }) {
  const { c, n, lang } = useUI();
  const d = useDir();
  const k = useK();
  const [open, setOpen] = useState<string | null>(null);

  if (!people)
    return failed ? (
      <Card>
        <Txt size={12.5} muted>
          {k('selfFail')}
        </Txt>
        <View style={{ flexDirection: d.row, marginTop: sc(8) }}>
          <Pill onPress={retry}>{k('selfRetry')}</Pill>
        </View>
      </Card>
    ) : null;

  const needle = query.trim().toLowerCase();
  const shown = people.filter((p) => !needle || `${p.full_name ?? ''} ${p.email ?? ''}`.toLowerCase().includes(needle));
  const paying = people.filter((p) => selfPlan(p).state === 'paid');
  const count = (period: 'monthly' | 'yearly') => n(paying.filter((p) => selfPlan(p).period === period).length);

  return (
    <View style={{ gap: sc(8) }}>
      <Txt size={12} muted>
        {people.length ? k('selfSum', { m: count('monthly'), y: count('yearly') }) : k('selfNone')}
      </Txt>
      {people.length && !shown.length ? (
        <Txt size={12.5} muted align="center" style={{ paddingVertical: sc(24) }}>
          {k('noMatch')}
        </Txt>
      ) : null}
      {shown.map((p) => {
        const { state, period } = selfPlan(p);
        const per = period ? k(period === 'yearly' ? 'selfYearly' : 'selfMonthly') : '';
        const label = state === 'paid' ? per : state === 'trial' ? k('selfTrial', { p: per }) : state === 'free' ? k('selfFree') : state === 'ended' ? k('selfEnded', { p: per }) : k('selfNotPaid');
        const on = open === p.id;
        // another year is written out, so a yearly renewal never looks like today's date
        const day = (s: string) => {
          const y = new Date(s).getFullYear();
          return n(`${shortDate(ymd(new Date(s)), lang)}${y === new Date().getFullYear() ? '' : ` ${y}`}`);
        };
        const lines: [string, string][] = [[k('selfJoined'), day(p.joined_at)]];
        if (period && p.price != null && p.currency) lines.push([k('selfPrice'), p.price === 0 ? k('selfZero') : `\u2066${n(p.price)} ${p.currency}\u2069`]);
        if (p.purchased_at) lines.push([k('selfLast'), day(p.purchased_at)]);
        if (p.expires_at) lines.push([k(state === 'ended' ? 'selfEndedOn' : p.auto_renew ? 'selfRenews' : 'selfEnds'), day(p.expires_at)]);
        if (state === 'free' && p.free_until) lines.push([k('selfFreeTo'), day(`${p.free_until}T12:00:00`)]);
        return (
          <Card key={p.id} pad={12} onPress={() => setOpen(on ? null : p.id)}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
              {p.face ? <Avatar size={40} of="male" id={p.face.id ?? null} uri={p.face.uri ?? null} /> : <Initials name={p.full_name || '?'} size={40} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt w={700} size={13.5} numberOfLines={1}>
                  {p.full_name || k('noName')}
                </Txt>
                <Txt size={11.5} muted numberOfLines={1}>
                  {p.email ?? ''}
                </Txt>
                <View style={{ flexDirection: d.row, marginTop: sc(5) }}>
                  <Tag text={label} tone={state === 'paid' ? 'lime' : 'orange'} />
                </View>
              </View>
              <View style={{ transform: [{ rotate: on ? '-90deg' : '90deg' }] }}>
                <Icon name="chev" size={sc(13)} color={c.muted} />
              </View>
            </View>
            {on ? (
              <View style={{ marginTop: sc(10), paddingTop: sc(10), borderTopWidth: 1, borderColor: c.line, gap: sc(6) }}>
                {lines.map(([a, b]) => (
                  <View key={a} style={{ flexDirection: d.row, justifyContent: 'space-between', gap: sc(10) }}>
                    <Txt size={12} muted>
                      {a}
                    </Txt>
                    <Txt size={12} w={700}>
                      {b}
                    </Txt>
                  </View>
                ))}
                {p.environment === 'Sandbox' && period ? (
                  <Txt size={11.5} color={c.orange}>
                    {k('selfTest')}
                  </Txt>
                ) : null}
                {p.email ? (
                  <View style={{ flexDirection: d.row, marginTop: sc(4) }}>
                    <Pill onPress={() => Linking.openURL(`mailto:${p.email}`).catch(() => {})}>{k('selfMail')}</Pill>
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}
