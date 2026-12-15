import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Chip, HScroll } from '../../../components/Build';
import { Initials } from '../../../components/CoachUI';
import { DashHeader, DashPage, Empty, Kpi, Panel, Sparkline, Tag, TileGrid, useWide, useXL, LoadError } from '../../../components/Dash';
import { Txt } from '../../../components/Txt';
import { Bar, Press, Rise, Row } from '../../../components/ui';
import { adherence, ClientRow, daysSince } from '../../../data/coach';
import { goalProgress, GoalProgress } from '../../../data/progress';
import { useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

type SortBy = 'goal' | 'lost' | 'gained' | 'training' | 'bf';

// Coach · Progress: every client's results side by side, best first.
export default function CoachProgress() {
  const { n } = useApp();
  const d = useDir();
  const k = useK();
  const wide = useWide();
  const xl = useXL();
  const { rows, weights, loaded, refresh } = useCoach();
  const [by, setBy] = useState<SortBy>('goal');
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const all = useMemo(() => rows.filter((r) => r.onboarded).map((r) => ({ r, g: goalProgress(r, weights[r.id]) })), [rows, weights]);
  const sorted = useMemo(() => {
    const key: Record<SortBy, (x: { r: ClientRow; g: GoalProgress }) => number> = {
      goal: (x) => -(x.g.pct ?? -1),
      lost: (x) => x.g.kg ?? 999,
      gained: (x) => -(x.g.kg ?? -999),
      training: (x) => -(adherence(x.r) ?? -1),
      bf: (x) => x.g.bf ?? 999,
    };
    return [...all].sort((a, b) => key[by](a) - key[by](b));
  }, [all, by]);

  const lost = all.reduce((a, x) => a + (x.g.kg != null && x.g.kg < 0 && x.r.goal !== 'muscle' ? -x.g.kg : 0), 0);
  const gained = all.reduce((a, x) => a + (x.g.kg != null && x.g.kg > 0 && x.r.goal === 'muscle' ? x.g.kg : 0), 0);
  const withGoal = all.filter((x) => x.g.pct != null);
  const avgGoal = withGoal.length ? withGoal.reduce((a, x) => a + (x.g.pct ?? 0), 0) / withGoal.length : null;
  const bfs = all.filter((x) => x.g.bf != null);
  const avgBf = bfs.length ? bfs.reduce((a, x) => a + (x.g.bf ?? 0), 0) / bfs.length : null;
  const wrong = all.filter((x) => x.g.wrongWay).length;
  const weekIn = all.filter((x) => x.r.last_checkin && daysSince(x.r.last_checkin) < 7).length;

  const chips: [SortBy, string][] = [
    ['goal', k('sortGoal')],
    ['lost', k('sortLost')],
    ['gained', k('sortGained')],
    ['bf', k('sortBf')],
    ['training', k('sortTraining')],
  ];

  return (
    <DashPage gap={12}>
      <DashHeader title={k('tabProgress')} kicker={k('progressKicker')} />
      <LoadError />
      {all.length ? (
        <>
          <Rise i={1}>
            <TileGrid per={4} phone={2}>
              <Kpi icon="trend" label={k('kpiGoal')} value={avgGoal == null ? '–' : `⁦${n(Math.round(avgGoal * 100))}%⁩`} sub={k('kpiGoalSub', { n: n(withGoal.length) })} tone="lime" />
              <Kpi icon="scale" label={k('kpiLost')} value={`${n(Math.round(lost * 10) / 10)} ${k('kg')}`} sub={gained ? k('kpiGainedSub', { n: n(Math.round(gained * 10) / 10) }) : k('kpiLostSub')} />
              <Kpi icon="fire" label={k('kpiBf')} value={avgBf == null ? '–' : `⁦${avgBf > 0 ? '+' : ''}${n(Math.round(avgBf * 10) / 10)}⁩`} sub={k('kpiBfSub')} tone={avgBf != null && avgBf > 0 ? 'red' : undefined} />
              <Kpi icon="bell" label={k('kpiWrong')} value={n(wrong)} sub={k('kpiWrongSub', { a: n(weekIn), b: n(all.length) })} tone={wrong ? 'red' : undefined} />
            </TileGrid>
          </Rise>
          {wide ? <View style={{ flexDirection: d.row, gap: sc(7), flexWrap: 'wrap' }}>{chips.map(([id, l]) => <Chip key={id} label={l} on={by === id} onPress={() => setBy(id)} />)}</View> : <HScroll>{chips.map(([id, l]) => <Chip key={id} label={l} on={by === id} onPress={() => setBy(id)} />)}</HScroll>}
          <Rise i={2}>
            <TileGrid per={xl ? 4 : 3} phone={1} gap={12}>
              {sorted.map(({ r, g }, i) => (
                <ProgressCard key={r.id} row={r} g={g} rank={i + 1} />
              ))}
            </TileGrid>
          </Rise>
        </>
      ) : loaded ? (
        <Panel>
          <Empty icon="trend" title={k('noProgressYet')} body={k('noProgressD')} />
        </Panel>
      ) : null}
    </DashPage>
  );
}

function ProgressCard({ row, g, rank }: { row: ClientRow; g: GoalProgress; rank: number }) {
  const { c, n } = useApp();
  const d = useDir();
  const k = useK();
  const ad = adherence(row);
  const goalText = { fat: k('goalFat'), muscle: k('goalMuscle'), fit: k('goalFit') };
  const stat = (label: string, value: string, color?: string) => (
    <View style={{ flex: 1, gap: 1 }}>
      <Txt size={10} muted numberOfLines={1}>
        {label}
      </Txt>
      <Txt size={12.5} w={700} color={color} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
  const signed = (v: number | null, unit: string) => (v == null ? '–' : `⁦${v > 0 ? '+' : ''}${n(v)}⁩ ${unit}`);
  return (
    <Press onPress={() => router.push(`/coach/client/${row.id}` as never)} accessibilityLabel={row.full_name}>
      <View style={{ borderRadius: sc(20), backgroundColor: c.panel, borderWidth: 1, borderColor: g.wrongWay ? 'rgba(255,90,90,0.35)' : c.cardBorder, padding: sc(14), gap: sc(12) }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
          <Initials uid={row.id} name={row.full_name} size={38} tone={g.wrongWay ? 'red' : 'ok'} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w={800} size={13.5} numberOfLines={1}>
              {row.full_name}
            </Txt>
            <Txt size={11} muted numberOfLines={1}>
              {row.goal ? goalText[row.goal] : ''}
              {row.checkins ? ` · ${k('nCheckins', { n: n(row.checkins) })}` : ''}
            </Txt>
          </View>
          <Txt v="num" size={13} muted>
            {`#${n(rank)}`}
          </Txt>
        </View>
        <View style={{ flexDirection: d.row, alignItems: 'flex-end', gap: sc(12) }}>
          <View style={{ gap: sc(2) }}>
            <Txt v="num" size={28} color={g.wrongWay ? c.red : c.limeText}>
              {g.pct == null ? '–' : `⁦${n(Math.round(g.pct * 100))}%⁩`}
            </Txt>
            <Txt size={10.5} muted>
              {k('toGoalWay')}
            </Txt>
          </View>
          <View style={{ flex: 1 }}>{g.line.length > 1 ? <Sparkline points={g.line} height={44} color={g.wrongWay ? c.red : undefined} /> : null}</View>
        </View>
        <View style={{ gap: sc(5) }}>
          <Bar value={g.pct ?? 0} height={5} color={g.wrongWay ? c.red : undefined} delay={0} />
          <Row between>
            <Txt size={10.5} muted>
              {g.start != null ? `${n(g.start)} ${k('kg')}` : '–'}
            </Txt>
            <Txt size={10.5} w={700}>
              {g.now != null ? `${n(g.now)} ${k('kg')}` : '–'}
            </Txt>
            <Txt size={10.5} muted>
              {g.goal != null ? `${k('goalShort')} ${n(g.goal)}` : '–'}
            </Txt>
          </Row>
        </View>
        <View style={{ flexDirection: d.row, gap: sc(8), borderTopWidth: 1, borderColor: c.line, paddingTop: sc(10) }}>
          {stat(k('change'), signed(g.kg, k('kg')), g.wrongWay ? c.red : undefined)}
          {stat(k('bodyFat'), signed(g.bf, '%'))}
          {stat(k('waist'), signed(g.waist, k('cm')))}
          {stat(k('training'), ad == null ? '–' : `⁦${n(Math.round(ad * 100))}%⁩`, ad != null && ad < 0.5 ? c.red : undefined)}
        </View>
        {g.wrongWay ? <Tag text={k('wrongWay')} tone="red" /> : null}
      </View>
    </Press>
  );
}
