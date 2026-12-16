// Coach · the people using "Coach yourself": only their name and picture (owner, Dec 15).
// Nothing else about them is shown: they train on their own, not with Hima.
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Face, faceOf } from '../data/faces';
import { useK } from '../i18n/coach';
import { supabase } from '../lib/supabase';
import { useApp, useDir } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { Initials } from './CoachUI';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Avatar, Press } from './ui';

type Person = { id: string; full_name: string; face: Face | null };

export function SelfUsers({ wide }: { wide?: boolean }) {
  const { c, n } = useApp();
  const d = useDir();
  const k = useK();
  const { demo } = useCoach();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (demo) return setPeople([]);
    const { data, error } = await supabase.rpc('coach_self_users');
    if (error) return;
    const rows = (data ?? []) as { id: string; full_name: string; avatar: string | null }[];
    setPeople(await Promise.all(rows.map(async (r) => ({ id: r.id, full_name: r.full_name, face: await faceOf(r.avatar).catch(() => null) }))));
  }, [demo]);
  useEffect(() => {
    load();
  }, [load]);

  if (!people) return null;
  const size = wide ? 64 : 56;
  return (
    <View>
      <Press onPress={() => setOpen((v) => !v)} accessibilityLabel={k('selfUsers', { n: n(people.length) })}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), paddingVertical: sc(10) }}>
          <View style={{ flex: 1 }}>
            <Txt w={700} size={12.5}>
              {k('selfUsers', { n: n(people.length) })}
            </Txt>
            <Txt size={11} muted>
              {k('selfUsersD')}
            </Txt>
          </View>
          <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
            <Icon name="chev" size={sc(14)} color={c.muted} />
          </View>
        </View>
      </Press>
      {open ? (
        people.length ? (
          <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(14), paddingBottom: sc(8) }}>
            {people.map((p) => (
              <View key={p.id} style={{ width: sc(size + 28), alignItems: 'center', gap: sc(6) }}>
                {p.face ? <Avatar size={size} of="male" id={p.face.id ?? null} uri={p.face.uri ?? null} /> : <Initials name={p.full_name || '?'} size={size} />}
                <Txt size={11.5} w={600} align="center" numberOfLines={2}>
                  {p.full_name || k('noName')}
                </Txt>
              </View>
            ))}
          </View>
        ) : (
          <Txt size={12} muted style={{ paddingBottom: sc(8) }}>
            {k('selfNone')}
          </Txt>
        )
      ) : null}
    </View>
  );
}
