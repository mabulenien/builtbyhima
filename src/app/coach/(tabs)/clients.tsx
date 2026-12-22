import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, HScroll } from '../../../components/Build';
import { ClientCard, FlagLine, Initials, shortDate, useWhen } from '../../../components/CoachUI';
import { ActionBtn, DashHeader, DashPage, Panel, Tag, useWide, LoadError } from '../../../components/Dash';
import { Icon } from '../../../components/Icon';
import { SelfUsers, useSelfUsers } from '../../../components/SelfUsers';
import { Txt } from '../../../components/Txt';
import { Bar, Card, Pill, Press, Row, Seg } from '../../../components/ui';
import { adherence, ClientRow, daysSince, endedOn, expired, flags, matchesClient, needsYou, pkg, status, wipeOn } from '../../../data/coach';
import { byClient, lastPaid, money, paidForCurrent, Payment } from '../../../data/money';
import { useK } from '../../../i18n/coach';
import { useApp, useDir, useUI } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

type Filter = 'all' | 'attention' | 'ok' | 'ending' | 'unpaid';
type Sort = 'status' | 'name' | 'pkg' | 'change' | 'training' | 'checkin' | 'paid';

// Coach · Clients: everyone, searchable. Phone: cards. Computer: a sortable table.
export default function CoachClients() {
  const { c, n, lang, set } = useApp();
  const d = useDir();
  const k = useK();
  const wide = useWide();
  const { rows, payments, loaded, demo, refresh } = useCoach();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<{ by: Sort; up: boolean }>({ by: 'status', up: true });
  const [view, setView] = useState<'active' | 'expired' | 'self'>('active');
  // opened from Today on one list ("?view=self"): shown once, then the switch is the coach's again
  const { view: asked } = useLocalSearchParams<{ view?: string }>();
  useEffect(() => {
    if (asked !== 'self') return;
    setView('self');
    router.setParams({ view: undefined });
  }, [asked]);
  const self = useSelfUsers();
  const loadSelf = self.load;
  useFocusEffect(
    useCallback(() => {
      refresh();
      loadSelf();
    }, [refresh, loadSelf]),
  );
  const pays = useMemo(() => byClient(payments), [payments]);

  const groups = useMemo(() => {
    // expired memberships (stopped, or the last day has passed) sit in their own list
    const everyone = rows.map((r) => ({ r, s: status(flags(r)), p: pkg(r), need: needsYou(r), past: expired(r) }));
    const st = everyone.filter((x) => !x.past);
    return {
      past: everyone.filter((x) => x.past),
      all: st,
      // the same test as Today's "Needs you", so both counts agree
      attention: st.filter((x) => x.need),
      ok: st.filter((x) => !x.need),
      ending: st.filter((x) => x.p.state === 'ending'),
      // package running or ended, but no payment recorded since it started
      unpaid: st.filter((x) => x.p.state !== 'none' && !paidForCurrent(x.r, pays[x.r.id])),
    };
  }, [rows, pays]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const order = { attention: 0, todo: 1, ok: 2 };
    const delta = (r: ClientRow) => (r.last_weight != null && r.start_weight_kg != null ? r.last_weight - r.start_weight_kg : 0);
    const key: Record<Sort, (x: { r: ClientRow; s: keyof typeof order; p: ReturnType<typeof pkg> }) => number | string> = {
      status: (x) => order[x.s],
      name: (x) => x.r.full_name.toLowerCase(),
      pkg: (x) => (x.p.state === 'none' ? 9999 : x.p.state === 'ended' ? -1 : x.p.daysLeft),
      change: (x) => delta(x.r),
      training: (x) => adherence(x.r) ?? -1,
      checkin: (x) => (x.r.last_checkin ? daysSince(x.r.last_checkin) : 9999),
      paid: (x) => lastPaid(pays[x.r.id])?.paid_on ?? '',
    };
    return (view === 'expired' ? groups.past : groups[filter])
      .filter((x) => !needle || matchesClient(x.r, needle))
      .sort((a, b) => {
        const ka = key[sort.by](a);
        const kb = key[sort.by](b);
        const cmp = ka < kb ? -1 : ka > kb ? 1 : a.r.full_name.localeCompare(b.r.full_name);
        return sort.up ? cmp : -cmp;
      })
      .map((x) => x.r);
  }, [groups, filter, q, sort, pays, view]);
  const sortChip = (by: Sort, label: string) => (
    <Chip key={by} label={sort.by === by ? `${label} ${sort.up ? '▲' : '▼'}` : label} on={sort.by === by} onPress={() => setSort((s) => ({ by, up: s.by === by ? !s.up : true }))} />
  );
  const viewSeg = (
    <Seg
      tight={!wide}
      value={view}
      onChange={setView}
      options={[
        { value: 'active', label: k('viewActive', { n: n(groups.all.length) }) },
        { value: 'expired', label: k('viewExpired', { n: n(groups.past.length) }) },
        { value: 'self', label: k('viewSelf', { n: n(self.people?.length ?? 0) }) },
      ]}
    />
  );
  const expiredNote = (r: ClientRow) => {
    const end = endedOn(r);
    const wipe = wipeOn(r);
    const left = wipe ? -daysSince(wipe) : null;
    return (
      <View style={{ paddingHorizontal: sc(12), gap: sc(2) }}>
        {end ? (
          <Txt size={11} muted>
            {k('endedOn', { d: shortDate(end, lang) })}
          </Txt>
        ) : null}
        <Txt size={11} w={600} color={r.files_cleared_at ? c.muted : left != null && left <= 7 ? c.red : c.orange}>
          {r.files_cleared_at ? k('wiped') : left != null && left > 0 ? k('wipeSoon', { n: n(left) }) : wipe ? k('wipeOn', { d: shortDate(wipe, lang) }) : ''}
        </Txt>
      </View>
    );
  };

  const chip = (id: Filter, label: string) => <Chip key={id} label={`${label} · ${n(groups[id].length)}`} on={filter === id} onPress={() => setFilter(id)} />;
  const chips = [chip('all', k('fAll')), chip('attention', k('fAttention')), chip('ok', k('fOnTrack')), chip('ending', k('fEndingSoon')), chip('unpaid', k('fUnpaid'))];

  const search = (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), borderRadius: sc(16), borderWidth: 1, borderColor: q ? c.limeText : c.line, backgroundColor: c.panel2, paddingHorizontal: sc(12), minWidth: wide ? 280 : undefined, flex: wide ? undefined : undefined }}>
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
        style={{ flex: 1, minWidth: 0, color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(wide ? 9 : 11), textAlign: d.start }}
      />
      {q ? (
        <Press onPress={() => setQ('')} accessibilityLabel="clear">
          <Icon name="close" size={sc(15)} color={c.muted} />
        </Press>
      ) : null}
    </View>
  );

  return (
    <DashPage gap={12}>
      <DashHeader
        title={k('tabClients')}
        kicker={rows.length ? k('clientsKicker', { n: n(rows.length), a: n(groups.attention.length) }) : undefined}
        right={wide ? <>{search}<ActionBtn icon="plus" label={k('addByEmail')} plain onPress={() => router.push('/coach/activate' as never)} /><ActionBtn icon="plus" label={k('recordPayment')} onPress={() => router.push('/coach/payment' as never)} /></> : demo ? <Pill onPress={() => set({ coachDemo: false })}>{k('sampleHide')}</Pill> : <Pill onPress={() => router.push('/coach/activate' as never)}>{k('addByEmail')}</Pill>}
      />
      <LoadError />

      {rows.length || self.people?.length ? viewSeg : null}
      {view === 'self' ? (
        <>
          {wide ? null : search}
          <SelfUsers people={self.people} failed={self.failed} retry={self.load} query={q} />
        </>
      ) : rows.length ? (
        <>
          {wide ? null : search}
          {view === 'expired' ? null : wide ? <View style={{ flexDirection: d.row, gap: sc(7), flexWrap: 'wrap' }}>{chips}</View> : <HScroll>{chips}</HScroll>}
          {wide || view === 'expired' ? null : (
            <HScroll>
              <Txt size={11.5} muted style={{ alignSelf: 'center' }}>
                {k('sortBy')}
              </Txt>
              {sortChip('status', k('colStatus'))}
              {sortChip('name', k('colClient'))}
              {sortChip('pkg', k('colPackage'))}
              {sortChip('checkin', k('colCheckin'))}
              {sortChip('change', k('colWeight'))}
              {sortChip('training', k('colTraining'))}
              {sortChip('paid', k('colPaid'))}
            </HScroll>
          )}
          {view === 'expired' ? (
            <Txt size={11.5} muted style={{ lineHeight: sc(17) }}>
              {k('expiredD')}
            </Txt>
          ) : null}
          {wide && view === 'active' ? (
            shown.length ? <ClientTable rows={shown} pays={pays} sort={sort} onSort={(by) => setSort((s) => ({ by, up: s.by === by ? !s.up : true }))} /> : null
          ) : (
            <View style={{ gap: sc(8) }}>
              {shown.map((r) =>
                view === 'expired' ? (
                  <View key={r.id} style={{ gap: sc(6) }}>
                    <ClientCard row={r} onPress={() => router.push(`/coach/client/${r.id}` as never)} />
                    {expiredNote(r)}
                  </View>
                ) : (
                  <ClientCard key={r.id} row={r} onPress={() => router.push(`/coach/client/${r.id}` as never)} />
                ),
              )}
            </View>
          )}
          {shown.length === 0 ? (
            <Txt size={12.5} muted align="center" style={{ paddingVertical: sc(24) }}>
              {view === 'expired' && !q ? k('noExpired') : k('noMatch')}
            </Txt>
          ) : null}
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
    </DashPage>
  );
}

const COLS: { id: Sort; label: Parameters<ReturnType<typeof useK>>[0]; flex: number }[] = [
  { id: 'name', label: 'colClient', flex: 2.3 },
  { id: 'status', label: 'colStatus', flex: 2.2 },
  { id: 'pkg', label: 'colPackage', flex: 1.7 },
  { id: 'change', label: 'colWeight', flex: 1.3 },
  { id: 'training', label: 'colTraining', flex: 1.2 },
  { id: 'checkin', label: 'colCheckin', flex: 1.1 },
  { id: 'paid', label: 'colPaid', flex: 1.4 },
];

/** The computer's client table: one line per client, click a column title to sort. */
function ClientTable({ rows, pays, sort, onSort }: { rows: ClientRow[]; pays: Record<string, Payment[]>; sort: { by: Sort; up: boolean }; onSort: (s: Sort) => void }) {
  const { c, n, lang } = useUI();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const goalText = { fat: k('goalFat'), muscle: k('goalMuscle'), fit: k('goalFit') };
  return (
    <Panel flush pad={0}>
      <View style={{ flexDirection: d.row, paddingHorizontal: 18, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.line, backgroundColor: c.panel2, gap: 12 }}>
        {COLS.map((col) => (
          <Press key={col.id} haptic={false} onPress={() => onSort(col.id)} style={{ flex: col.flex }} accessibilityLabel={k(col.label)}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: 4 }}>
              <Txt w={700} size={10.5} color={sort.by === col.id ? c.fg : c.muted} upper={lang !== 'ar'} style={{ letterSpacing: lang === 'ar' ? 0 : 0.6 }}>
                {k(col.label)}
              </Txt>
              {sort.by === col.id ? (
                <Txt size={9} w={700} latin>
                  {sort.up ? '▲' : '▼'}
                </Txt>
              ) : null}
            </View>
          </Press>
        ))}
      </View>
      {rows.map((r, i) => {
        const f = flags(r);
        const st = status(f);
        const p = pkg(r);
        const ad = adherence(r);
        const delta = r.last_weight != null && r.start_weight_kg != null ? Math.round((r.last_weight - r.start_weight_kg) * 10) / 10 : null;
        const last = lastPaid(pays[r.id]);
        const pending = (pays[r.id] ?? []).find((x) => x.status === 'pending');
        const paidThis = paidForCurrent(r, pays[r.id]);
        return (
          <Press key={r.id} haptic={false} onPress={() => router.push(`/coach/client/${r.id}` as never)} accessibilityLabel={r.full_name}>
            <View style={{ flexDirection: d.row, alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12, gap: 12, borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
              <View style={{ flex: 2.3, flexDirection: d.row, alignItems: 'center', gap: 10, minWidth: 0 }}>
                <Initials uid={r.id} name={r.full_name} size={34} tone={st === 'attention' ? 'red' : st === 'todo' ? 'lime' : 'ok'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt w={700} size={13} numberOfLines={1}>
                    {r.full_name || k('noName')}
                  </Txt>
                  <Txt size={11} muted numberOfLines={1}>
                    {r.goal ? goalText[r.goal] : r.email ?? ''}
                  </Txt>
                </View>
              </View>
              <View style={{ flex: 2.2, minWidth: 0, gap: 2 }}>
                {f.length ? f.slice(0, 2).map((x) => <FlagLine key={x.kind} flag={x} />) : <Tag text={k('fOnTrack')} tone="lime" />}
              </View>
              <View style={{ flex: 1.7, gap: 5, minWidth: 0 }}>
                <Txt size={11.5} w={600} color={p.state === 'ended' ? c.red : p.state === 'ending' ? c.orange : c.fg} numberOfLines={1}>
                  {p.state === 'none' ? k('noPackage') : p.state === 'ended' ? k('ended') : p.startsIn ? k('renewedStarts', { n: n(p.startsIn) }) : k('weekOf', { w: n(p.week), t: n(p.weeks) }) + ' · ' + k('daysLeft', { n: n(p.daysLeft) })}
                </Txt>
                {p.state !== 'none' && !p.startsIn ? <Bar value={p.pct} height={4} color={p.state === 'ended' ? c.red : p.state === 'ending' ? c.orange : undefined} delay={0} /> : null}
              </View>
              <View style={{ flex: 1.3 }}>
                <Txt size={12.5} w={700}>
                  {r.last_weight != null ? `${n(r.last_weight)} ${k('kg')}` : '–'}
                </Txt>
                <Txt size={11} muted>
                  {delta == null ? ' ' : `⁦${delta > 0 ? '+' : ''}${n(delta)}⁩ ${k('kg')}`}
                </Txt>
              </View>
              <View style={{ flex: 1.2 }}>
                <Txt size={12.5} w={700} color={ad != null && ad < 0.5 ? c.red : c.fg}>
                  {ad == null ? '–' : `⁦${n(Math.round(ad * 100))}%⁩`}
                </Txt>
                <Txt size={11} muted>
                  {ad == null ? ' ' : `⁦${n(r.trained_7d)}/${n(r.planned_days ?? 0)}⁩ ${k('days')}`}
                </Txt>
              </View>
              <View style={{ flex: 1.1 }}>
                <Txt size={12} w={600}>
                  {when.ago(r.last_checkin)}
                </Txt>
                {r.to_review ? <Tag text={k('statReview')} tone="lime" /> : null}
              </View>
              <View style={{ flex: 1.4, gap: 2 }}>
                {pending ? (
                  <Tag text={k('pending')} tone="orange" />
                ) : last ? (
                  <>
                    <Txt size={12.5} w={700} latin>
                      {money(last.amount, last.currency, n)}
                    </Txt>
                    <Txt size={11} muted={!!paidThis} color={paidThis ? undefined : c.orange}>
                      {paidThis ? n(shortDate(last.paid_on, lang)) : k('notPaidThis')}
                    </Txt>
                  </>
                ) : p.state === 'none' ? (
                  <Txt size={12} muted>
                    –
                  </Txt>
                ) : (
                  <Tag text={k('unpaid')} tone="red" />
                )}
              </View>
            </View>
          </Press>
        );
      })}
    </Panel>
  );
}
