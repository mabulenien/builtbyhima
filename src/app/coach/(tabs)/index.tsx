import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { View } from 'react-native';

import { FlagLine, Initials, StatTile } from '../../../components/CoachUI';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { Label, Txt } from '../../../components/Txt';
import { Bar, Card, Divider, IconBtn, Pill, Press, Rise, Row } from '../../../components/ui';
import { adherence, ClientRow, daysSince, Flag, flags, status, todo } from '../../../data/coach';
import { longDate } from '../../../data/date';
import { useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

/** Where a reason takes the coach: the chat for messages, the client page for the rest. */
export const openFlag = (row: ClientRow, flag: Flag) => router.push((flag.kind === 'unread' ? `/coach/chat/${row.id}` : `/coach/client/${row.id}`) as never);

// Coach · Today: the numbers that matter, then every client who needs something, most urgent first.
export default function CoachToday() {
  const { c, n, lang, name, set } = useApp();
  const d = useDir();
  const k = useK();
  const { rows, loaded, demo, refresh } = useCoach();
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const list = todo(rows);
  const toReview = rows.reduce((a, r) => a + r.to_review, 0);
  const unread = rows.reduce((a, r) => a + r.unread, 0);
  // this week: check-ins that came in, training done against the plan, clients with nothing red
  const active = rows.filter((r) => r.onboarded);
  const inWeek = active.filter((r) => r.last_checkin && daysSince(r.last_checkin) < 7).length;
  const withPlan = active.map(adherence).filter((x): x is number => x != null);
  const training = withPlan.length ? withPlan.reduce((a, x) => a + x, 0) / withPlan.length : 0;
  const onTrack = active.filter((r) => status(flags(r)) !== 'attention').length;
  const share = (a: number) => (active.length ? a / active.length : 0);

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

  return (
    <Screen tabs gap={14}>
      <Rise i={0}>
        <Row between>
          <View style={{ flex: 1 }}>
            <Txt size={11.5} muted>
              {n(longDate(new Date(), lang))}
            </Txt>
            <Txt v="display" size={24} numberOfLines={1}>
              {k('hello', { name: name.split(' ')[0] || k('coach') })}
            </Txt>
          </View>
<IconBtn name="train" onPress={toClientView} label={k('myTraining')} />
          <IconBtn name="me" onPress={() => router.push('/profile')} label="profile" />
        </Row>
      </Rise>

      {demo ? (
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

      <Rise i={1}>
        <View style={{ flexDirection: d.row, gap: sc(8) }}>
          <StatTile value={n(rows.length)} label={k('statClients')} onPress={() => router.navigate('/coach/clients')} />
          <StatTile value={n(toReview)} label={k('statReview')} tone={toReview ? 'lime' : 'plain'} />
          <StatTile value={n(unread)} label={k('statUnread')} tone={unread ? 'lime' : 'plain'} onPress={() => router.navigate('/coach/chats')} />
        </View>
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Row between>
          <Label>{k('needsYou')}</Label>
          {list.length ? (
            <Txt size={11} muted>
              {k('needsCount', { n: n(list.length) })}
            </Txt>
          ) : null}
        </Row>
        {list.length ? (
          <Card padV={2} padH={12}>
            {list.map(({ row, flags: fl }, i) => (
              <View key={row.id}>
                {i > 0 ? <Divider /> : null}
                <Press onPress={() => openFlag(row, fl[0])} accessibilityLabel={row.full_name}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(11) }}>
                    <Initials name={row.full_name} size={38} tone={fl.some((x) => x.tone === 'red') ? 'red' : fl.some((x) => x.tone === 'lime') ? 'lime' : 'ok'} />
                    <View style={{ flex: 1, gap: sc(2) }}>
                      <Txt w={700} size={13.5}>
                        {row.full_name || k('noName')}
                      </Txt>
                      {fl.slice(0, 3).map((x) => (
                        <FlagLine key={x.kind} flag={x} />
                      ))}
                    </View>
                    <View style={{ transform: d.mirror }}>
                      <Icon name="chev" size={sc(14)} color={c.muted} />
                    </View>
                  </View>
                </Press>
              </View>
            ))}
          </Card>
        ) : !loaded ? null : rows.length ? (
          <Card>
            <Row gap={10}>
              <View style={{ width: sc(34), height: sc(34), borderRadius: sc(17), backgroundColor: c.limeSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={sc(16)} color={c.limeText} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13.5}>
                  {k('allClear')}
                </Txt>
                <Txt size={11.5} muted>
                  {k('allClearD')}
                </Txt>
              </View>
            </Row>
          </Card>
        ) : (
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
        )}
      </Rise>

      {active.length ? (
        <Rise i={3} style={{ gap: sc(8) }}>
          <Label>{k('thisWeek')}</Label>
          <Card>
            <View style={{ gap: sc(12) }}>
              {weekRow(k('weekCheckins'), `⁦${n(inWeek)}/${n(active.length)}⁩`, share(inWeek))}
              {weekRow(k('weekTraining'), `⁦${n(Math.round(training * 100))}%⁩`, training)}
              {weekRow(k('weekOnTrack'), `⁦${n(onTrack)}/${n(active.length)}⁩`, share(onTrack))}
            </View>
          </Card>
        </Rise>
      ) : null}
    </Screen>
  );
}
