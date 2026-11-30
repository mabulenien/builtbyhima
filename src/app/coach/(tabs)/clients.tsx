import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, HScroll } from '../../../components/Build';
import { ClientCard } from '../../../components/CoachUI';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { Card, Pill, Press, Rise, Row } from '../../../components/ui';
import { flags, pkg, status } from '../../../data/coach';
import { useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

type Filter = 'all' | 'attention' | 'ok' | 'ending';

// Coach · Clients: everyone, searchable, with the ones who need attention on top.
export default function CoachClients() {
  const { c, n, lang, set } = useApp();
  const d = useDir();
  const k = useK();
  const { rows, loaded, demo, refresh } = useCoach();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const groups = useMemo(() => {
    const st = rows.map((r) => ({ r, s: status(flags(r)), p: pkg(r).state }));
    return {
      all: st,
      attention: st.filter((x) => x.s !== 'ok'),
      ok: st.filter((x) => x.s === 'ok'),
      ending: st.filter((x) => x.p === 'ending' || x.p === 'ended'),
    };
  }, [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const order = { attention: 0, todo: 1, ok: 2 };
    return groups[filter]
      .filter((x) => !needle || x.r.full_name.toLowerCase().includes(needle) || (x.r.email ?? '').toLowerCase().includes(needle))
      .sort((a, b) => order[a.s] - order[b.s] || a.r.full_name.localeCompare(b.r.full_name))
      .map((x) => x.r);
  }, [groups, filter, q]);

  const chip = (id: Filter, label: string) => <Chip key={id} label={`${label} · ${n(groups[id].length)}`} on={filter === id} onPress={() => setFilter(id)} />;

  return (
    <Screen tabs gap={12}>
      <Rise i={0}>
        <Row between>
          <Txt v="display" size={26}>
            {k('tabClients')}
          </Txt>
          {demo ? <Pill onPress={() => set({ coachDemo: false })}>{k('sampleHide')}</Pill> : null}
        </Row>
      </Rise>

      {rows.length ? (
        <>
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), borderRadius: sc(16), borderWidth: 1, borderColor: q ? c.limeText : c.line, backgroundColor: c.panel2, paddingHorizontal: sc(12) }}>
            <Icon name="search" size={sc(16)} color={c.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={k('search')}
              placeholderTextColor={c.muted}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel={k('search')}
              style={{ flex: 1, minWidth: 0, color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(11), textAlign: d.start }}
            />
            {q ? (
              <Press onPress={() => setQ('')} accessibilityLabel="clear">
                <Icon name="close" size={sc(15)} color={c.muted} />
              </Press>
            ) : null}
          </View>
          <HScroll>
            {chip('all', k('fAll'))}
            {chip('attention', k('fAttention'))}
            {chip('ok', k('fOnTrack'))}
            {chip('ending', k('fEndingSoon'))}
          </HScroll>
          <View style={{ gap: sc(8) }}>
            {shown.map((r) => (
              <ClientCard key={r.id} row={r} onPress={() => router.push(`/coach/client/${r.id}` as never)} />
            ))}
            {shown.length === 0 ? (
              <Txt size={12.5} muted align="center" style={{ paddingVertical: sc(24) }}>
                {k('noMatch')}
              </Txt>
            ) : null}
          </View>
        </>
      ) : loaded ? (
        <Card>
          <Txt w={700} size={13.5}>
            {k('noClients')}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(2), lineHeight: sc(18) }}>
            {k('noClientsD')}
          </Txt>
          <Row style={{ marginTop: sc(10) }}>
            <Pill lime big onPress={() => set({ coachDemo: true })}>
              {k('sampleShow')}
            </Pill>
          </Row>
        </Card>
      ) : null}
    </Screen>
  );
}
