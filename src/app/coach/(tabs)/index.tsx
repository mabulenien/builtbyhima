import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { FeedPanel, JobList } from '../../../components/Board';
import { PicturePrompt } from '../../../components/AvatarPicker';
import { FlagLine, Initials, shortDate } from '../../../components/CoachUI';
import { chatPreview } from '../../../components/Chat';
import { ActionBtn, BarChart, Cols, DashHeader, DashPage, Empty, Kpi, Panel, Tag, TileGrid, useWide, LoadError } from '../../../components/Dash';
import { Icon } from '../../../components/Icon';
import { useSelfUsers } from '../../../components/SelfUsers';
import { Txt } from '../../../components/Txt';
import { Bar, Card, Divider, IconBtn, Pill, Press, Rise, Row, Seg } from '../../../components/ui';
import { adherence, ClientRow, daysSince, Flag, flags, status, todo } from '../../../data/coach';
import { jobs as jobsOf } from '../../../data/board';
import { longDate } from '../../../data/date';
import { byClient, byMonth, change, currenciesOf, Currency, expected, money, MONTHS_AR, MONTHS_EN, monthToDate, monthTotal, renewals, renewalsIn } from '../../../data/money';
import { goalProgress } from '../../../data/progress';
import { selfPlan } from '../../../data/self';
import { useK } from '../../../i18n/coach';
import { useApp, useDir, useUI } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

/** Where a reason takes the coach: the chat for messages, the client page for the rest. */
export const openFlag = (row: ClientRow, flag: Flag) => router.push((flag.kind === 'unread' ? `/coach/chat/${row.id}` : `/coach/client/${row.id}`) as never);

// Coach · Overview: the numbers that matter, who needs the coach, money and progress at a glance.
export default function CoachToday() {
  const { c, n, lang, name, set } = useApp();
  const d = useDir();
  const k = useK();
  const wide = useWide();
  const { rows, payments, weights, loaded, loadError, demo, refresh, reports, refreshReports, board } = useCoach();
  const self = useSelfUsers();
  const loadSelf = self.load;
  const [listBy, setListBy] = useState<'job' | 'client'>('job');
  // nothing could be loaded: show only the error with a retry, never a business of zeros
  const failed = loadError && !loaded;
  // load once per focus. Both loaders are stable callbacks from the provider (useCallback on
  // the login only): a new function after each load re-ran this effect, an endless reload loop.
  useFocusEffect(
    useCallback(() => {
      refresh();
      refreshReports();
      loadSelf();
    }, [refresh, refreshReports, loadSelf]),
  );

  const curs = currenciesOf(payments);
  const [curPick, setCur] = useState<Currency | null>(null);
  const cur: Currency = curPick && curs.includes(curPick) ? curPick : curs[0] ?? 'EGP';
  const fmt = (v: number, compact = false) => money(v, cur, n, compact);
  const months = lang === 'ar' ? MONTHS_AR : MONTHS_EN;

  const list = todo(rows);
  const toReview = rows.reduce((a, r) => a + r.to_review, 0);
  const unread = rows.reduce((a, r) => a + r.unread, 0);
  const withPkg = useMemo(() => rows.filter((r) => r.package_start && r.package_weeks && daysSince(r.package_start) <= r.package_weeks * 7), [rows]);
  // "this week" is out of the active clients (the number on the Active clients tile)
  const active = useMemo(() => withPkg.filter((r) => r.onboarded), [withPkg]);
  const newThisMonth = rows.filter((r) => daysSince(r.created_at) < new Date().getDate()).length;
  const inWeek = active.filter((r) => r.last_checkin && daysSince(r.last_checkin) < 7).length;
  const withPlan = active.map(adherence).filter((x): x is number => x != null);
  const training = withPlan.length ? withPlan.reduce((a, x) => a + x, 0) / withPlan.length : 0;
  const onTrack = active.filter((r) => status(flags(r)) !== 'attention').length;
  const share = (a: number) => (active.length ? a / active.length : 0);

  const pays = useMemo(() => byClient(payments), [payments]);
  const jobs = useMemo(() => jobsOf({ rows, pays, payments, board, self: self.people ?? [], reports }), [rows, pays, payments, board, self.people, reports]);
  const openJobs = jobs.filter((j) => j.group !== 'know').reduce((a, j) => a + j.items.length, 0);
  // a TestFlight purchase is no money: such a person is only in the total
  const selfStates = (self.people ?? []).map((p) => (p.environment && p.environment !== 'Production' ? 'none' : selfPlan(p).state));
  const selfPaying = selfStates.filter((x) => x === 'paid').length;
  const thisMonth = monthTotal(payments, cur, 0);
  const lastMonth = monthTotal(payments, cur, 1);
  const chart = byMonth(payments, cur, 6);
  const dueAll = useMemo(() => renewals(rows, pays, 30), [rows, pays]);
  const due = renewalsIn(dueAll, cur, curs[0] ?? 'EGP');
  const dueMoney = expected(due)[cur] ?? 0;

  const top = useMemo(
    () =>
      active
        .map((r) => ({ r, g: goalProgress(r, weights[r.id]) }))
        .filter((x) => x.g.pct != null)
        .sort((a, b) => (b.g.pct ?? 0) - (a.g.pct ?? 0))
        .slice(0, 5),
    [active, weights],
  );

  const toClientView = () => {
    set({ coachMode: false });
    router.replace('/(tabs)');
  };

  const weekRow = (label: string, value: string, v: number) => (
    <View style={{ gap: sc(5) }}>
      <Row between>
        <Txt size={12}>{label}</Txt>
        <Txt size={12} w={700}>
          {value}
        </Txt>
      </Row>
      <Bar value={v} />
    </View>
  );

  const needsYou = (
    <Panel
      title={k('todoTitle')}
      right={
        <Row gap={8}>
          {wide && openJobs ? <Txt size={11} muted>{k('todoCount', { n: n(openJobs) })}</Txt> : null}
          <Seg tight options={[{ value: 'job' as const, label: k('byJob') }, { value: 'client' as const, label: k('byClientSeg') }]} value={listBy} onChange={setListBy} />
        </Row>
      }
      flush
    >
      {listBy === 'job' ? (
        loaded ? <JobList jobs={jobs} /> : null
      ) : list.length ? (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(4) }}>
          {list.slice(0, wide ? 9 : 7).map(({ row, flags: fl }, i) => (
            <View key={row.id}>
              {i > 0 ? <Divider /> : null}
              <Press onPress={() => openFlag(row, fl[0])} accessibilityLabel={row.full_name}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10) }}>
                  <Initials uid={row.id} name={row.full_name} size={36} tone={fl.some((x) => x.tone === 'red') ? 'red' : fl.some((x) => x.tone === 'lime') ? 'lime' : 'ok'} />
                  <View style={{ flex: 1, gap: sc(2) }}>
                    <Txt w={700} size={13.5}>
                      {row.full_name || k('noName')}
                    </Txt>
                    <View style={{ flexDirection: wide ? d.row : 'column', flexWrap: 'wrap', columnGap: sc(14), rowGap: sc(2) }}>
                      {fl.slice(0, 3).map((x) => (
                        <FlagLine key={x.kind} flag={x} />
                      ))}
                    </View>
                  </View>
                  <View style={{ transform: d.mirror }}>
                    <Icon name="chev" size={sc(14)} color={c.muted} />
                  </View>
                </View>
              </Press>
            </View>
          ))}
          {list.length > (wide ? 9 : 7) ? (
            <Press onPress={() => router.navigate('/coach/clients')}>
              <Txt size={12} w={700} lime align="center" style={{ paddingVertical: sc(10) }}>
                {k('seeAllN', { n: n(list.length) })}
              </Txt>
            </Press>
          ) : null}
        </View>
      ) : !loaded ? null : (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(10) }}>
          <Empty icon="check" title={k('allClear')} body={k('allClearD')} />
        </View>
      )}
    </Panel>
  );

  const revenue = (
    <Panel
      title={k('revenue6')}
      right={curs.length > 1 ? <Seg options={curs.map((x) => ({ value: x, label: x }))} value={cur} onChange={(v) => setCur(v)} /> : <Pill onPress={() => router.navigate('/coach/money')}>{k('openMoney')}</Pill>}
    >
      <Row gap={8} align="flex-end">
        <Txt v="num" size={22}>
          {fmt(thisMonth)}
        </Txt>
        <Txt size={11} muted style={{ paddingBottom: sc(3) }}>
          {k('thisMonthSoFar')}
        </Txt>
      </Row>
      <View style={{ marginTop: sc(8) }}>
        <BarChart values={chart.map((x) => x.total)} labels={chart.map((x) => months[x.month])} fmt={(v) => fmt(v)} height={150} />
      </View>
    </Panel>
  );

  const renewPanel = (
    <Panel title={k('renewSoon')} right={<Pill onPress={() => router.navigate('/coach/money')}>{k('seeAll')}</Pill>} flush>
      {due.length ? (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(6) }}>
          {due.slice(0, 5).map((x, i) => (
            <View key={x.row.id}>
              {i > 0 ? <Divider /> : null}
              <Press onPress={() => router.push(`/coach/client/${x.row.id}` as never)}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9) }}>
                  <Initials uid={x.row.id} name={x.row.full_name} size={30} />
                  <View style={{ flex: 1 }}>
                    <Txt w={700} size={12.5} numberOfLines={1}>
                      {x.row.full_name}
                    </Txt>
                    <Txt size={11} muted>
                      {x.overdue ? k('endedOn', { d: n(shortDate(x.endsOn, lang)) }) : x.daysLeft === 0 ? k('fEndsToday') : k('endsIn', { n: n(x.daysLeft) })}
                    </Txt>
                  </View>
                  {x.expect ? (
                    <Txt w={700} size={12} latin>
                      {money(x.expect.amount, x.expect.currency, n)}
                    </Txt>
                  ) : null}
                  <Tag text={x.overdue ? k('overdue') : k('due')} tone={x.overdue ? 'red' : 'orange'} />
                </View>
              </Press>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8) }}>
          <Empty icon="calendar" title={k('noRenewals')} />
        </View>
      )}
    </Panel>
  );

  const week = (
    <Panel title={k('thisWeek')}>
      <View style={{ gap: sc(12) }}>
        {weekRow(k('weekCheckins'), `⁦${n(inWeek)}/${n(active.length)}⁩`, share(inWeek))}
        {weekRow(k('weekTraining'), `⁦${n(Math.round(training * 100))}%⁩`, training)}
        {weekRow(k('weekOnTrack'), `⁦${n(onTrack)}/${n(active.length)}⁩`, share(onTrack))}
      </View>
    </Panel>
  );

  const leaders = (
    <Panel title={k('topProgress')} right={<Pill onPress={() => router.navigate('/coach/progress')}>{k('seeAll')}</Pill>} flush>
      {top.length ? (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8), gap: sc(10) }}>
          {top.map(({ r, g }, i) => (
            <Press key={r.id} onPress={() => router.push(`/coach/client/${r.id}` as never)}>
              <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
                <Txt v="num" size={14} muted style={{ width: sc(14) }}>
                  {n(i + 1)}
                </Txt>
                <Initials uid={r.id} name={r.full_name} size={28} />
                <View style={{ flex: 1, gap: sc(4) }}>
                  <Row between>
                    <Txt w={700} size={12.5} numberOfLines={1} style={{ flex: 1 }}>
                      {r.full_name}
                    </Txt>
                    <Txt w={700} size={12} lime>
                      {`⁦${n(Math.round((g.pct ?? 0) * 100))}%⁩`}
                    </Txt>
                  </Row>
                  <Bar value={g.pct ?? 0} height={5} />
                </View>
              </View>
            </Press>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(8) }}>
          <Empty icon="trend" title={k('noProgressYet')} />
        </View>
      )}
    </Panel>
  );

  return (
    <DashPage>
      <DashHeader
        kicker={n(longDate(new Date(), lang))}
        title={name.split(' ')[0] ? k('hello', { name: name.split(' ')[0] }) : k('helloCoach')}
        right={
          wide ? (
            <>
              <ActionBtn plain icon="users" label={k('tabClients')} onPress={() => router.navigate('/coach/clients')} />
              <ActionBtn icon="plus" label={k('recordPayment')} onPress={() => router.push('/coach/payment' as never)} />
            </>
          ) : (
            <>
              <IconBtn name="plus" onPress={() => router.push('/coach/payment' as never)} label={k('recordPayment')} />
              <IconBtn name="flag" onPress={() => router.push('/coach/reports' as never)} label={k('reportsNav')} />
              <IconBtn name="train" onPress={toClientView} label={k('myTraining')} />
              <IconBtn name="me" onPress={() => router.push('/profile')} label="profile" />
            </>
          )
        }
      />
      <LoadError />
      <PicturePrompt />
      {failed ? null : (
      <>

      {demo && !wide ? (
        <Rise i={0}>
          <Card pad={11} dashed>
            <Row gap={8}>
              <Txt size={11.5} muted style={{ flex: 1 }}>
                {k('sampleOn')}
              </Txt>
              <Pill onPress={() => set({ coachDemo: false })}>{k('sampleHide')}</Pill>
            </Row>
          </Card>
        </Rise>
      ) : null}

      {loaded && !rows.length ? (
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

      <Rise i={1}>
        <TileGrid per={6} phone={2}>
          <Kpi icon="users" label={k('kpiActive')} value={n(withPkg.length)} sub={k('kpiActiveSub', { n: n(rows.length), m: n(newThisMonth) })} onPress={() => router.navigate('/coach/clients')} />
          <Kpi icon="wallet" label={k('kpiMonth')} value={fmt(thisMonth, true)} sub={k('vsLastMonth', { v: fmt(lastMonth, true) })} delta={change(thisMonth, monthToDate(payments, cur, 1))} tone="lime" onPress={() => router.navigate('/coach/money')} />
          <Kpi icon="calendar" label={k('kpiRenew')} value={n(due.length)} sub={dueMoney ? k('kpiRenewSub', { v: fmt(dueMoney, true) }) : k('next30')} tone={due.some((x) => x.overdue) ? 'orange' : undefined} onPress={() => router.navigate('/coach/money')} />
          <Kpi icon="bell" label={k('kpiInbox')} value={n(toReview + unread)} sub={k('kpiInboxSub', { r: n(toReview), u: n(unread) })} tone={toReview + unread ? 'lime' : undefined} onPress={() => router.navigate(unread ? '/coach/chats' : '/coach/clients')} />
          <Kpi icon="trophy" label={k('kpiSelf')} value={n(selfPaying)} sub={k('kpiSelfSub', { t: n(selfStates.filter((x) => x === 'trial').length), a: n(selfStates.length) })} onPress={() => router.push('/coach/clients?view=self' as never)} />
          {wide ? <Kpi icon="fire" label={k('kpiTraining')} value={`⁦${n(Math.round(training * 100))}%⁩`} sub={k('kpiTrainingSub', { a: n(inWeek), b: n(active.length) })} tone={training && training < 0.5 ? 'red' : undefined} onPress={() => router.navigate('/coach/progress')} /> : null}
        </TileGrid>
      </Rise>

      <Rise i={2}>
        <Cols cols={[3, 2]}>
          {needsYou}
          <FeedPanel feed={board.feed} first={wide ? 12 : 6} />
        </Cols>
      </Rise>

      <Rise i={3}>
        <Cols cols={[3, 2]}>
          {revenue}
          {renewPanel}
        </Cols>
      </Rise>

      <Rise i={4}>
        <Cols cols={[1, 1, 1]}>
          {active.length ? week : null}
          {leaders}
          {wide ? <InboxPanel /> : null}
        </Cols>
      </Rise>
      </>
      )}
    </DashPage>
  );
}

/** Latest messages (computer only; the phone has the Chats tab). */
function InboxPanel() {
  const { c, n, lang } = useUI();
  const d = useDir();
  const k = useK();
  const { rows } = useCoach();
  const recent = rows.filter((r) => r.last_message_at).sort((a, b) => (b.last_message_at ?? '').localeCompare(a.last_message_at ?? '')).slice(0, 5);
  return (
    <Panel title={k('latestChats')} right={<Pill onPress={() => router.navigate('/coach/chats')}>{k('seeAll')}</Pill>} flush>
      <View style={{ paddingHorizontal: sc(14), paddingBottom: sc(6) }}>
        {recent.length ? (
          recent.map((r, i) => (
            <View key={r.id}>
              {i > 0 ? <Divider /> : null}
              <Press onPress={() => router.push(`/coach/chat/${r.id}` as never)}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9) }}>
                  <Initials uid={r.id} name={r.full_name} size={30} tone={r.unread ? 'lime' : 'ok'} />
                  <View style={{ flex: 1 }}>
                    <Row between>
                      <Txt w={700} size={12.5} numberOfLines={1} style={{ flex: 1 }}>
                        {r.full_name}
                      </Txt>
                      <Txt size={10.5} muted>
                        {n(shortDate(r.last_message_at!, lang))}
                      </Txt>
                    </Row>
                    <Txt size={11.5} muted={!r.unread} w={r.unread ? 700 : 400} numberOfLines={1}>
                      {chatPreview(r.last_message, k('voiceNote'), lang)}
                    </Txt>
                  </View>
                  {r.unread ? <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: c.limeText }} /> : null}
                </View>
              </Press>
            </View>
          ))
        ) : (
          <Empty icon="coach" title={k('noChats')} />
        )}
      </View>
    </Panel>
  );
}
