import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Stepper } from '../../../components/Build';
import { ClientTracking } from '../../../components/ClientTracking';
import { CoachPhoto } from '../../../components/CoachPhoto';
import { FlagLine, Initials, shortDate, useWhen, WeightChart } from '../../../components/CoachUI';
import { ask } from '../../../components/Dash';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { Label, Txt } from '../../../components/Txt';
import { Bar, Btn, Card, Divider, IconBtn, Pill, Press, Rise, Row, Seg, success, Toggle } from '../../../components/ui';
import { addDays, ClientDetail, daysSince, flags, parseDay, photosHidden, pkg, stopped, ymd } from '../../../data/coach';
import { goBack } from '../../../data/nav';
import { METHOD_KEY, useK } from '../../../i18n/coach';
import { Currency, money, totals } from '../../../data/money';
import { StringKey } from '../../../i18n/strings';
import { useApp, useDir } from '../../../state/app';
import { editTarget, useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

type Pos = 'front' | 'side' | 'back';

// Coach · one client: package, progress, check-ins, photos, plan and private notes.
export default function CoachClient() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, n, t, lang, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const coach = useCoach();
  const row = coach.client(id);
  const myPays = coach.payments.filter((x) => x.client_id === id);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState('');
  const [pos, setPos] = useState<Pos>('front');
  const [editPkg, setEditPkg] = useState(false);
  const [pName, setPName] = useState('');
  const [pWeeks, setPWeeks] = useState(12);
  const [pRenew, setPRenew] = useState<'keep' | 'today' | 'other'>('today');
  const [pStart, setPStart] = useState(ymd(new Date()));
  // how the package ends: after N weeks, on an exact day, or in N days (owner, Dec 15)
  const [pEndMode, setPEndMode] = useState<'weeks' | 'date' | 'days'>('weeks');
  const [pEnd, setPEnd] = useState('');
  const [pDays, setPDays] = useState(30);
  const [askMeals, setAskMeals] = useState(false);
  const [allCheckins, setAllCheckins] = useState(false);
  const [removing, setRemoving] = useState(false);
  const font = lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_500Medium';
  const [freeBusy, setFreeBusy] = useState(false);

  const { loadClient } = coach;
  // leaving with private notes typed but not saved: ask first
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(notes.trim() !== notesSaved && !leaving, ({ repeat }) => {
    ask(k('unsavedNotesQ'), k('leave'), k('stay')).then((go) => {
      if (!go) return;
      setLeaving(true);
      repeat();
    });
  });
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadClient(id).then((x) => {
        if (!live || !x) return;
        setDetail(x);
        setNotes((cur) => (cur ? cur : x.notes));
        setNotesSaved(x.notes);
      });
      return () => {
        live = false;
      };
      // the list of clients changing must not reload the page while the coach types
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]),
  );

  if (!row)
    return (
      <Screen>
        <Row>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
        </Row>
        <Txt size={13} muted align="center" style={{ marginTop: sc(40) }}>
          {coach.loaded ? k('notFound') : ''}
        </Txt>
      </Screen>
    );

  const f = flags(row);
  const p = pkg(row);
  // after a "Restart progress" only the check-ins from that day count (older ones stay saved)
  const restartAt = detail?.restart_at ?? null;
  const checkins = (detail?.checkins ?? []).filter((x) => !restartAt || x.checkin_date >= restartAt);
  const newestFirst = [...checkins].reverse();
  const startKg = restartAt ? (checkins[0]?.weight_kg ?? null) : row.start_weight_kg;
  const weights = [...(!restartAt && row.start_weight_kg != null ? [row.start_weight_kg] : []), ...checkins.map((x) => x.weight_kg)];
  const now = row.last_weight ?? startKg;
  const delta = row.last_weight != null && startKg != null ? Math.round((row.last_weight - startKg) * 10) / 10 : null;
  const toGoal = now != null && row.goal_weight_kg != null ? Math.round(Math.abs(now - row.goal_weight_kg) * 10) / 10 : null;
  const withPhotos = checkins.filter((x) => x.photo_front || x.photo_side || x.photo_back);
  const firstPhotos = withPhotos[0];
  const lastPhotos = withPhotos.length > 1 ? withPhotos[withPhotos.length - 1] : undefined;
  const photoOf = (x: (typeof checkins)[number] | undefined) => (x ? (pos === 'front' ? x.photo_front : pos === 'side' ? x.photo_side : x.photo_back) : null);
  const trainDays = detail?.workout?.days.filter((x) => !x.rest).length ?? row.planned_days ?? 0;
  // meals made in the builder can be opened again; a hand-written plan can only be replaced
  const builderMeals = !!detail?.meals?.meals.length && detail.meals.meals.every((m) => Array.isArray(m.foods));

  const openPkg = () => {
    setPName(row.package_name ?? '');
    setPWeeks(row.package_weeks ?? 12);
    setPRenew(row.package_start ? 'keep' : 'today');
    setPStart(row.package_start ?? ymd(new Date()));
    setPEndMode(row.package_end ? 'date' : 'weeks');
    setPEnd(row.package_end ?? '');
    setPDays(row.package_end ? Math.max(1, daysSince(ymd(new Date())) - daysSince(row.package_end)) : 30);
    setEditPkg(true);
  };
  // a package can start on another day (often earlier: the client started before it was set here)
  const customStart = parseDay(pStart);
  const endDay = pEndMode === 'date' ? parseDay(pEnd) : pEndMode === 'days' ? addDays(ymd(new Date()), pDays) : null;
  const savePkg = async () => {
    const name = pName.trim() || k('pkgNamePh');
    if (pRenew === 'other' && !customStart) return showToast(k('dateFormat'));
    const start = pRenew === 'other' ? customStart! : pRenew === 'keep' && row.package_start ? row.package_start : ymd(new Date());
    if (pEndMode !== 'weeks' && (!endDay || endDay < start)) return showToast(k(endDay ? 'endBeforeStart' : 'dateFormat'));
    // an exact end: the weeks still hold the length (rounded up) for everything that counts in weeks
    const weeks = endDay ? Math.max(1, Math.min(104, Math.ceil((daysSince(start) - daysSince(endDay) + 1) / 7))) : pWeeks;
    const end = endDay ?? (row.package_end ? null : undefined);
    const ok = await coach.savePackage(id, { name, weeks, start, end });
    if (!ok) return showToast(k('failed'));
    success();
    setEditPkg(false);
    showToast(k('saved'));
  };
  // Stop coaching now: 0 weeks = no running package, so the client's app shows the plans page within a minute
  // (the start date stays, for the history). Record payment or Edit package starts it again.
  const stopPkg = async () => {
    if (!(await ask(k('stopQ'), k('stopYes'), k('cancel')))) return;
    const ok = await coach.savePackage(id, { name: row.package_name || k('pkgNamePh'), weeks: 0, start: row.package_start ?? ymd(new Date()), end: addDays(ymd(new Date()), -1) });
    if (!ok) return showToast(k('failed'));
    success();
    showToast(k('stopped'));
  };
  // Restart progress: weights and the Before photo count again from the next check-in (nothing is deleted)
  const restart = async () => {
    if (!detail) return showToast(k('planLoading'));
    if (!(await ask(k('restartQ', { name: row.full_name || k('noName') }), k('restartYes'), k('cancel')))) return;
    const day = ymd(new Date());
    const ok = await coach.restartProgress(id, day);
    if (!ok) return showToast(k('failed'));
    success();
    setDetail((x) => (x ? { ...x, restart_at: day } : x));
    showToast(k('restarted'));
  };
  // Delete the client from BuiltByHima for good: two clear questions first (it can't be undone)
  const removeClient = async () => {
    if (removing) return;
    const who = row.full_name || k('noName');
    if (!(await ask(k('removeQ1', { name: who }), k('removeYes'), k('cancel')))) return;
    if (!(await ask(k('removeQ2', { name: who }), k('removeYes2'), k('cancel')))) return;
    setRemoving(true);
    const err = await coach.removeClient(id);
    setRemoving(false);
    if (err) return showToast(k('failed'));
    success();
    showToast(k('removed', { name: who }));
    router.replace('/coach/clients' as never);
  };
  const saveNotes = async () => {
    const ok = await coach.saveNotes(id, notes.trim());
    if (!ok) return showToast(k('failed'));
    setNotesSaved(notes.trim());
    showToast(k('saved'));
  };
  // free access: Coach-yourself level until a day (included); 2099-12-31 = no end, null = off
  const FOREVER = '2099-12-31';
  const todayYmd = ymd(new Date());
  const freeUntil = detail?.free_until ?? null;
  const freeLive = !!freeUntil && freeUntil.slice(0, 10) >= todayYmd;
  const inMonths = (m: number) => {
    const x = new Date();
    const day = x.getDate();
    x.setMonth(x.getMonth() + m);
    // 31 Jan + 1 month: the last day of February, not early March
    if (x.getDate() < day) x.setDate(0);
    return ymd(x);
  };
  const setFree = async (until: string | null) => {
    if (freeBusy) return;
    if (!detail) return showToast(k('planLoading'));
    setFreeBusy(true);
    const ok = await coach.saveFreeAccess(id, until);
    setFreeBusy(false);
    if (!ok) return showToast(k('failed'));
    success();
    setDetail((x) => (x ? { ...x, free_until: until } : x));
    showToast(k(until ? 'freeOn' : 'freeStopped'));
  };
  const freeDate = (s: string) => `${n(shortDate(s, lang))} ${n(s.slice(0, 4))}`;

  const edit = (kind: 'workout' | 'nutrition') => {
    // never open the builder before the real plan is here: saving an empty builder would replace it
    if (!detail) return showToast(k('planLoading'));
    editTarget.current = { row, days: detail?.workout?.days ?? null, meals: detail?.meals ?? null };
    router.push(`/build/${kind}?client=${id}` as never);
  };

  const tile = (label: string, value: string, unit?: string, color?: string) => (
    <View style={{ flex: 1, borderRadius: sc(18), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder, paddingVertical: sc(11), paddingHorizontal: sc(12) }}>
      <Txt size={10.5} muted>
        {label}
      </Txt>
      <View style={{ flexDirection: d.row, alignItems: 'baseline', gap: sc(4) }}>
        <Txt v="num" size={21} color={color}>
          {value}
        </Txt>
        {unit ? (
          <Txt size={11} muted>
            {unit}
          </Txt>
        ) : null}
      </View>
    </View>
  );
  const info = (label: string, value: string) => (
    <Row between style={{ paddingVertical: sc(9) }}>
      <Txt size={12.5} muted>
        {label}
      </Txt>
      <Txt size={12.5} w={600}>
        {value}
      </Txt>
    </Row>
  );
  const planRow = (icon: 'train' | 'food' | 'plus', title: string, sub: string, action: string, onPress: () => void) => (
    <Row style={{ paddingVertical: sc(10) }}>
      <View style={{ width: sc(36), height: sc(36), borderRadius: sc(18), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={sc(16)} color={c.limeText} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w={700} size={13.5}>
          {title}
        </Txt>
        <Txt size={11.5} muted>
          {sub}
        </Txt>
      </View>
      <View style={{ opacity: detail ? 1 : 0.4 }}>
        <Pill big onPress={onPress}>
          {action}
        </Pill>
      </View>
    </Row>
  );

  return (
    <Screen gap={14}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <Initials uid={id} name={row.full_name} size={46} />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={17} numberOfLines={1}>
              {row.full_name || k('noName')}
            </Txt>
            <Txt size={11.5} muted numberOfLines={1}>
              {row.goal ? k(`goal_${row.goal}`) : (row.email ?? '')}
            </Txt>
          </View>
          <Press onPress={() => router.push(`/coach/chat/${id}` as never)} accessibilityLabel={k('message')}>
            <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="coach" size={sc(19)} color={c.onLime} />
            </View>
          </Press>
        </Row>
      </Rise>

      {f.length ? (
        <Rise i={1}>
          <Card pad={12}>
            <View style={{ gap: sc(7) }}>
              {f.map((x) => (
                <FlagLine key={x.kind} flag={x} />
              ))}
            </View>
          </Card>
        </Rise>
      ) : null}

      {/* package */}
      <Rise i={1}>
        <Card highlight>
          <Row between>
            <Label lime>{k('package')}</Label>
            {editPkg ? null : <Pill onPress={openPkg}>{p.state === 'none' ? k('packageSet') : k('packageEdit')}</Pill>}
          </Row>
          {editPkg ? (
            <View style={{ gap: sc(10), marginTop: sc(8) }}>
              <TextInput
                value={pName}
                onChangeText={setPName}
                placeholder={k('pkgNamePh')}
                placeholderTextColor={c.muted}
                accessibilityLabel={k('pkgName')}
                style={{ color: c.fg, fontFamily: font, fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(14), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: d.start }}
              />
              <Txt size={12.5}>{k('pkgEnds')}</Txt>
              <Seg
                value={pEndMode}
                onChange={setPEndMode}
                options={[
                  { value: 'weeks' as const, label: k('endWeeks') },
                  { value: 'date' as const, label: k('endDate') },
                  { value: 'days' as const, label: k('endDays') },
                ]}
              />
              {pEndMode === 'weeks' ? (
                <Row between>
                  <Txt size={12.5}>{k('pkgWeeks')}</Txt>
                  <Stepper wide label={k('pkgWeeks')} text={k('weeks', { n: n(pWeeks) })} onMinus={() => setPWeeks(Math.max(1, pWeeks - 1))} onPlus={() => setPWeeks(Math.min(104, pWeeks + 1))} />
                </Row>
              ) : pEndMode === 'days' ? (
                <Row between>
                  <Txt size={12.5}>{k('endDaysFromToday')}</Txt>
                  <Stepper wide label={k('endDays')} text={k('daysN', { n: n(pDays) })} onMinus={() => setPDays(Math.max(1, pDays - 1))} onPlus={() => setPDays(Math.min(728, pDays + 1))} />
                </Row>
              ) : (
                <TextInput
                  value={pEnd}
                  onChangeText={setPEnd}
                  placeholder="1-3-2027"
                  placeholderTextColor={c.muted}
                  autoCorrect={false}
                  autoCapitalize="none"
                  accessibilityLabel={k('endDate')}
                  style={{ color: c.fg, fontFamily: 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(14), borderWidth: 1, borderColor: endDay ? c.line : c.orange, backgroundColor: c.panel2, textAlign: 'left' }}
                />
              )}
              {pEndMode !== 'weeks' ? (
                <Txt size={11} color={endDay ? c.muted : c.orange}>
                  {endDay ? k('endLast', { d: `${n(shortDate(endDay, lang))} ${n(endDay.slice(0, 4))}` }) : k('dateFormat')}
                </Txt>
              ) : null}
              <Seg
                value={pRenew}
                onChange={setPRenew}
                options={[
                  ...(row.package_start ? [{ value: 'keep' as const, label: k('pkgStartKeep', { date: n(shortDate(row.package_start, lang)) }) }] : []),
                  { value: 'today' as const, label: row.package_start ? k('pkgRenew') : k('pkgStartToday') },
                  { value: 'other' as const, label: k('pkgStartCustom') },
                ]}
              />
              {pRenew === 'other' ? (
                <View style={{ gap: sc(4) }}>
                  <TextInput
                    value={pStart}
                    onChangeText={setPStart}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={c.muted}
                    autoCorrect={false}
                    autoCapitalize="none"
                    accessibilityLabel={k('pkgStartDate')}
                    style={{ color: c.fg, fontFamily: 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(14), borderWidth: 1, borderColor: customStart ? c.line : c.orange, backgroundColor: c.panel2, textAlign: 'left' }}
                  />
                  <Txt size={11} color={customStart ? c.muted : c.orange}>
                    {customStart ? `${k('pkgStartDate')}: ${n(shortDate(customStart, lang))} ${n(customStart.slice(0, 4))}` : k('dateFormat')}
                  </Txt>
                </View>
              ) : null}
              <Row gap={8}>
                <Btn ghost small stretch title={k('cancel')} style={{ flex: 1 }} onPress={() => setEditPkg(false)} />
                <Btn small stretch title={k('save')} style={{ flex: 1 }} onPress={savePkg} />
              </Row>
            </View>
          ) : p.state === 'none' ? (
            <Txt size={12.5} muted style={{ marginTop: sc(6) }}>
              {k(stopped(row) ? 'stoppedNote' : 'packageNone')}
            </Txt>
          ) : (
            <>
              <Txt v="display" size={18} style={{ marginTop: sc(5), marginBottom: sc(8) }}>
                {row.package_name}
              </Txt>
              <Bar value={p.pct} color={p.state === 'ended' ? c.red : p.state === 'ending' ? c.orange : undefined} />
              <Row between style={{ marginTop: sc(6) }}>
                <Txt size={11} muted>
                  {p.startsIn ? k('renewedStarts', { n: n(p.startsIn) }) : k('pkgWeek', { a: n(p.week), b: n(p.weeks) })}
                </Txt>
                <Txt size={11} w={700} color={p.state === 'ended' ? c.red : p.state === 'ending' ? c.orange : undefined}>
                  {p.state === 'ended' ? k('ended') : k('daysLeft', { n: n(p.daysLeft) })}
                </Txt>
              </Row>
              {row.package_end ? (
                <Txt size={11} muted style={{ marginTop: sc(3) }}>
                  {k('endsOn', { d: `${n(shortDate(row.package_end, lang))} ${n(row.package_end.slice(0, 4))}` })}
                </Txt>
              ) : null}
              {/* also after the end: moves them to Past clients now instead of in 30 days */}
              <Press onPress={stopPkg} style={{ minHeight: 40, justifyContent: 'center', marginTop: sc(4) }} accessibilityLabel={k('stopBtn')}>
                <Txt size={12} w={700} color={c.red}>
                  {k('stopBtn')}
                </Txt>
              </Press>
            </>
          )}
        </Card>
      </Rise>

      {/* free access: Coach yourself without paying, until an end date the coach picks */}
      <Rise i={1}>
        <Card>
          <Row between>
            <View style={{ flex: 1 }}>
              <Label lime={freeLive}>{k('freeAccess')}</Label>
              <Txt size={11.5} muted style={{ marginTop: sc(3) }}>
                {freeLive
                  ? freeUntil!.slice(0, 4) >= '2099'
                    ? k('freeNoEnd')
                    : k('freeUntil', { date: freeDate(freeUntil!) })
                  : freeUntil
                    ? k('freeEnded', { date: freeDate(freeUntil) })
                    : k('freeAccessD')}
              </Txt>
            </View>
            <Toggle on={freeLive} label={k('freeAccess')} onChange={(v) => setFree(v ? inMonths(1) : null)} />
          </Row>
          {freeLive ? (
            <Row gap={6} style={{ marginTop: sc(10), flexWrap: 'wrap', opacity: freeBusy ? 0.5 : 1 }}>
              {(
                [
                  ['free1m', inMonths(1)],
                  ['free3m', inMonths(3)],
                  ['free6m', inMonths(6)],
                  ['free1y', inMonths(12)],
                  ['freeForever', FOREVER],
                ] as const
              ).map(([key, until]) => (
                <Pill key={key} lime={freeUntil === until} onPress={() => setFree(until)}>
                  {k(key)}
                </Pill>
              ))}
            </Row>
          ) : null}
        </Card>
      </Rise>

      {/* payments: what this client has paid, and a quick way to record the next one */}
      <Rise i={1} style={{ gap: sc(8) }}>
        <Row between>
          <Label>{k('payments')}</Label>
          <Row gap={8}>
            {myPays.length > 4 ? <Pill onPress={() => router.push(`/coach/payments?client=${id}` as never)}>{`${k('seeAll')} · ${n(myPays.length)}`}</Pill> : null}
            <Pill lime icon="plus" onPress={() => router.push(`/coach/payment?client=${id}` as never)}>
              {k('recordShort')}
            </Pill>
          </Row>
        </Row>
        <Card padV={4} padH={12}>
          {myPays.length ? (
            <>
              {myPays.slice(0, 4).map((x, i) => (
                <View key={x.id}>
                  {i > 0 ? <Divider /> : null}
                  <Press onPress={() => router.push(`/coach/payment?edit=${x.id}` as never)} accessibilityLabel={k('editPayment')}>
                  <Row between style={{ paddingVertical: sc(9) }}>
                    <View style={{ flex: 1 }}>
                      <Txt w={700} size={13} latin color={x.status === 'refunded' ? c.muted : undefined} style={x.status === 'refunded' ? { textDecorationLine: 'line-through' } : undefined}>
                        {money(x.amount, x.currency, n)}
                      </Txt>
                      <Txt size={11} muted>
                        {`${n(shortDate(x.paid_on, lang))} · ${k(METHOD_KEY[x.method])}`}
                      </Txt>
                    </View>
                    <Txt size={11} w={700} color={x.status === 'paid' ? c.limeText : x.status === 'pending' ? c.orange : c.muted}>
                      {k(x.status === 'paid' ? 'paid' : x.status === 'pending' ? 'pending' : x.status === 'test' ? 'testPay' : 'refunded')}
                    </Txt>
                    <View style={{ transform: d.mirror }}>
                      <Icon name="chev" size={sc(13)} color={c.muted} />
                    </View>
                  </Row>
                  </Press>
                </View>
              ))}
              <Divider />
              <Txt size={11} muted style={{ paddingVertical: sc(8) }}>
                {k('totalPaid', { v: Object.entries(totals(myPays)).map(([cur, v]) => money(v ?? 0, cur as Currency, n)).join(' + ') || '0' })}
              </Txt>
            </>
          ) : (
            <Txt size={12} muted style={{ paddingVertical: sc(10) }}>
              {k('noPaymentsClient')}
            </Txt>
          )}
        </Card>
      </Rise>

      {/* numbers */}
      <Rise i={2} style={{ gap: sc(8) }}>
        <View style={{ flexDirection: d.row, gap: sc(8) }}>
          {tile(k('weightNow'), now != null ? n(now) : '–', k('kg'))}
          {tile(k('change'), delta == null ? '–' : `⁦${delta > 0 ? '+' : ''}${n(delta)}⁩`, k('kg'), delta != null && delta !== 0 && row.goal_weight_kg != null && row.start_weight_kg != null ? ((row.goal_weight_kg - row.start_weight_kg) * delta > 0 ? c.limeText : c.orange) : undefined)}
        </View>
        <View style={{ flexDirection: d.row, gap: sc(8) }}>
          {tile(k('toGoal'), toGoal == null ? '–' : n(toGoal), k('kg'))}
          {tile(k('bodyFat'), row.last_body_fat != null ? n(row.last_body_fat) : '–', '%')}
        </View>
        <View style={{ flexDirection: d.row, gap: sc(8) }}>
          {tile(k('training'), row.planned_days ? `⁦${n(row.trained_7d)}/${n(row.planned_days)}⁩` : '–', k('thisWeek'))}
          {tile(k('lastCheckin'), when.ago(row.last_checkin))}
        </View>
      </Rise>

      {/* recovery from the watch + Make it up slips (owner, Dec 15) */}
      <Rise i={3}>
        <ClientTracking clientId={id} days={detail?.workout?.days ?? null} />
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{k('weightChart')}</Label>
        <Card pad={10}>
          {weights.length > 1 ? (
            <WeightChart points={weights} goal={row.goal_weight_kg} />
          ) : (
            <Txt size={12} muted style={{ padding: sc(6) }}>
              {k('chartEmpty')}
            </Txt>
          )}
        </Card>
      </Rise>

      {/* check-ins */}
      <Rise i={4} style={{ gap: sc(8) }}>
        <Row between>
          <Label>{k('checkins')}</Label>
          {row.checkin_day != null ? (
            <Txt size={11} muted>
              {k('checkinDay', { day: t(`day.${row.checkin_day}` as StringKey) })}
            </Txt>
          ) : null}
        </Row>
        <Card padV={2} padH={12}>
          {newestFirst.length === 0 ? (
            <Txt size={12} muted style={{ paddingVertical: sc(12) }}>
              {detail ? k('checkinsNone') : ''}
            </Txt>
          ) : null}
          {(allCheckins ? newestFirst : newestFirst.slice(0, 4)).map((x, i) => {
            const older = checkins[checkins.findIndex((y) => y.id === x.id) - 1];
            const diff = older ? Math.round((x.weight_kg - older.weight_kg) * 10) / 10 : null;
            return (
              <View key={x.id}>
                {i > 0 ? <Divider /> : null}
                <Press onPress={() => router.push(`/coach/checkin/${x.id}?client=${id}` as never)}>
                  <Row style={{ paddingVertical: sc(10) }}>
                    <View style={{ flex: 1 }}>
                      <Txt w={700} size={13}>
                        {n(shortDate(x.checkin_date, lang))}
                      </Txt>
                      <Txt size={11.5} muted>
                        {`${n(x.weight_kg)} ${k('kg')}${x.body_fat_pct != null ? ` · ${n(x.body_fat_pct)}%` : ''}${diff != null ? ` · ⁦${diff > 0 ? '+' : ''}${n(diff)}⁩` : ''}`}
                      </Txt>
                    </View>
                    {x.reviewed_at ? (
                      <Txt size={11} muted>
                        {k('reviewed')}
                      </Txt>
                    ) : (
                      <Pill lime solid>
                        {k('isNew')}
                      </Pill>
                    )}
                    <View style={{ transform: d.mirror }}>
                      <Icon name="chev" size={sc(14)} color={c.muted} />
                    </View>
                  </Row>
                </Press>
              </View>
            );
          })}
          {!allCheckins && newestFirst.length > 4 ? (
            <>
              <Divider />
              <Press onPress={() => setAllCheckins(true)}>
                <Txt size={12.5} w={700} lime align="center" style={{ paddingVertical: sc(11) }}>
                  {k('seeAll')}
                </Txt>
              </Press>
            </>
          ) : null}
        </Card>
      </Rise>

      {/* photos: first against latest */}
      <Rise i={5} style={{ gap: sc(8) }}>
        <Label>{k('photos')}</Label>
        <Card pad={12}>
          {photosHidden(row, detail) ? (
            <Txt size={12} muted>
              {k(photosHidden(row, detail)!)}
            </Txt>
          ) : firstPhotos ? (
            <View style={{ gap: sc(10) }}>
              <Seg
                value={pos}
                onChange={setPos}
                options={[
                  { value: 'front', label: k('front') },
                  { value: 'side', label: k('side') },
                  { value: 'back', label: k('backPos') },
                ]}
              />
              <View style={{ flexDirection: d.row, gap: sc(8) }}>
                <CoachPhoto path={photoOf(firstPhotos)} label={`${k('first')} · ${n(shortDate(firstPhotos.checkin_date, lang))}`} />
                {lastPhotos ? <CoachPhoto path={photoOf(lastPhotos)} label={`${k('latest')} · ${n(shortDate(lastPhotos.checkin_date, lang))}`} /> : <View style={{ flex: 1 }} />}
              </View>
            </View>
          ) : (
            <Txt size={12} muted>
              {detail ? k('photosNone') : ''}
            </Txt>
          )}
        </Card>
      </Rise>

      {/* plan */}
      <Rise i={6} style={{ gap: sc(8) }}>
        <Label>{k('plan')}</Label>
        <Card padV={2} padH={12}>
          {planRow('train', k('workoutPlan'), k('workoutD', { n: n(trainDays) }), k('edit'), () => edit('workout'))}
          <Divider />
          {planRow('food', k('mealsPlan'), detail?.meals ? k('mealsD', { k: n(detail.meals.kcal.toLocaleString('en-US')), p: n(detail.meals.protein), m: n(detail.meals.meals.length) }) : '–', builderMeals ? k('edit') : k('rebuild'), () => (!detail ? showToast(k('planLoading')) : builderMeals || !detail.meals ? edit('nutrition') : setAskMeals(true)))}
          {askMeals ? (
            <View style={{ gap: sc(8), paddingBottom: sc(12) }}>
              <Txt size={12} color={c.orange} style={{ lineHeight: sc(18) }}>
                {k('rebuildQ')}
              </Txt>
              <Row gap={8}>
                <Btn ghost small stretch title={k('cancel')} style={{ flex: 1 }} onPress={() => setAskMeals(false)} />
                <Btn
                  small
                  stretch
                  title={k('yes')}
                  style={{ flex: 1 }}
                  onPress={() => {
                    setAskMeals(false);
                    edit('nutrition');
                  }}
                />
              </Row>
            </View>
          ) : null}
          <Divider />
          {planRow('plus', k('importOpen'), k('importOpenD'), k('importGo'), () => router.push(`/coach/import?client=${id}` as never))}
        </Card>
      </Rise>

      {/* private notes */}
      <Rise i={7} style={{ gap: sc(8) }}>
        <Label>{k('notes')}</Label>
        <Card pad={12}>
          <Txt size={11} muted style={{ marginBottom: sc(8) }}>
            {k('notesD')}
          </Txt>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={k('notesPh')}
            placeholderTextColor={c.muted}
            multiline
            accessibilityLabel={k('notes')}
            style={{ color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_400Regular' : 'Inter_400Regular', fontSize: sc(13.5), minHeight: sc(80), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(14), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: d.start, textAlignVertical: 'top' }}
          />
          {notes.trim() !== notesSaved ? <Btn small stretch title={k('saveNotes')} style={{ marginTop: sc(10) }} onPress={saveNotes} /> : null}
        </Card>
      </Rise>

      <Rise i={8} style={{ gap: sc(8) }}>
        <Label>{k('about')}</Label>
        <Card padV={2} padH={12}>
          {row.watch ? (
            <>
              {info(k('lastOpen'), row.watch.last_open ? when.stamp(row.watch.last_open) : k('signedOut'))}
              <Divider />
              {info(k('pushOn'), k(row.watch.push_on ? 'on' : 'off'))}
              <Divider />
              {info(k('workoutSet'), when.ago(row.watch.workout_at))}
              <Divider />
              {info(k('mealsSet'), when.ago(row.watch.meals_at))}
              <Divider />
            </>
          ) : null}
          {info(k('height'), row.height_cm != null ? `${n(row.height_cm)} ${k('cm')}` : '–')}
          <Divider />
          {info(k('startWeight'), row.start_weight_kg != null ? `${n(row.start_weight_kg)} ${k('kg')}` : '–')}
          <Divider />
          {info(k('goalWeight'), row.goal_weight_kg != null ? `${n(row.goal_weight_kg)} ${k('kg')}` : '–')}
          <Divider />
          {info(k('joined'), n(shortDate(row.created_at, lang)))}
          <Divider />
          {info(k('appLang'), row.lang === 'ar' ? 'العربية' : 'English')}
        </Card>
      </Rise>

      {/* start counting again (owner, Dec 15) */}
      <Rise i={9}>
        <Card>
          <Row between>
            <View style={{ flex: 1 }}>
              <Txt w={800} size={13.5}>
                {k('restartTitle')}
              </Txt>
              <Txt size={11.5} muted style={{ marginTop: sc(3), lineHeight: sc(17) }}>
                {restartAt ? k('restartSince', { d: n(shortDate(restartAt, lang)) }) : k('restartD')}
              </Txt>
            </View>
            <View style={{ opacity: detail ? 1 : 0.4 }}>
              <Pill big onPress={restart}>
                {k('restartBtn')}
              </Pill>
            </View>
          </Row>
        </Card>
      </Rise>

      {/* delete for good (owner, Dec 15): two questions before anything happens */}
      <Rise i={9}>
        <Card>
          <Txt w={800} size={13.5} color={c.red}>
            {k('removeTitle')}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(3), lineHeight: sc(17) }}>
            {k('removeD')}
          </Txt>
          <Press onPress={removeClient} accessibilityLabel={k('removeBtn')} style={{ minHeight: 44, justifyContent: 'center', marginTop: sc(6), opacity: removing ? 0.5 : 1 }}>
            <Txt size={13} w={800} color={c.red}>
              {removing ? '…' : k('removeBtn')}
            </Txt>
          </Press>
        </Card>
      </Rise>
    </Screen>
  );
}
