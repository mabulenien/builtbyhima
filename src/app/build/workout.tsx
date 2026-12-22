import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '../../data/nav';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow, Choices, Finder, PasteEntry, Sheet, StepPage, Stepper } from '../../components/Build';
import { DragSwapList } from '../../components/DragSwap';
import { ExThumb } from '../../components/ExThumb';
import { Icon } from '../../components/Icon';
import { live3d, Live3D } from '../../components/Live3D';
import { NumField } from '../../components/NumField';
import { Label, Txt } from '../../components/Txt';
import { Card, Pill, Press, Row, success, thud } from '../../components/ui';
import {
  CARDIO,
  type CardioKind,
  type DayKind,
  type Draft,
  draftToPlan,
  exerciseFinder,
  GROUPS,
  type Group,
  KINDS,
  type LibEx,
  planToDraft,
  suggestedDay,
  suggestedDraft,
  toExercise,
} from '../../data/library';
import type { Exercise } from '../../data/plan';
import { takePastedWorkout } from '../../data/pasteHold';
import { useB } from '../../i18n/build';
import { useApp, useDir, useUI } from '../../state/app';
import { editTarget, useCoach } from '../../state/coach';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

// "Coach yourself" · build my workout. Five small steps, in the order Hima coaches:
// days -> workout -> abs -> cardio -> review. Every step starts filled in with a good suggestion.

const REPS = ['5', '6–8', '8–10', '10–12', '12–15', '15–20'];
const POPULAR_KINDS: DayKind[] = ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'rest'];
const KIND_ORDER: DayKind[] = ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'chest', 'back', 'shoulders', 'arms', 'glutes', 'chestback', 'chesttri', 'backbi', 'shoulderarms', 'rest'];
const TOTAL = 5;

export default function BuildWorkout() {
  const app = useApp();
  const { c, lang, n, showToast, goal, coached } = app;
  const b = useB();
  const d = useDir();
  const d0 = d; // the map below names each day d
  const data = useData();
  const coach = useCoach();
  const ar = lang === 'ar';
  // the coach opened this for one of his clients: start from that client's plan and save it to them
  const { client, pasted: pastedParam } = useLocalSearchParams<{ client?: string; pasted?: string }>();
  // just pasted and checked (build/paste): start from that week, on the summary, ready to edit and save
  const [pasted] = useState(() => (!client && pastedParam ? takePastedWorkout() : null));
  const [target] = useState(() => (client && editTarget.current?.row.id === client ? editTarget.current : null));
  // opened for a client without that client's plan loaded: leave, so nothing is saved over it
  useEffect(() => {
    if (client && !target) goBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // start from the person's own saved plan when there is one, otherwise from a suggestion
  const [draft, setDraft] = useState<Draft>(() => (pasted ? planToDraft(pasted) : null) ?? (target ? (target.days ? planToDraft(target.days) : null) : !coached && data.profile ? planToDraft(data.planDays) : null) ?? suggestedDraft(4, target?.row.goal ?? goal));
  // editing a saved plan: open on the summary; each part opens from there and Done brings you back
  const editing = !!pasted || (target ? !!target.days : !coached && !!data.profile && !data.workoutWaiting);
  const [step, setStep] = useState(() => (editing ? TOTAL : 1));
  const [openSlot, setOpenSlot0] = useState<number | null>(null);
  // the day picker: search first, then a few common day types (the rest under "More")
  const [dq, setDq] = useState('');
  const [allKinds, setAllKinds] = useState(false);
  const setOpenSlot = (v: number | null) => {
    setOpenSlot0(v);
    setDq('');
    setAllKinds(false);
  };
  const [dayIx, setDayIx] = useState(() => Math.max(0, draft.days.findIndex((d) => d.kind !== 'rest')));
  const [picker, setPicker] = useState<'weights' | 'abs' | null>(null);
  const [group, setGroup] = useState<Group | 'all'>('all');
  const [demo, setDemo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const count = draft.days.filter((d) => d.kind !== 'rest').length;
  const training = draft.days.map((d, i) => ({ d, i })).filter((x) => x.d.kind !== 'rest');
  const kindName = (k: DayKind) => (ar ? KINDS[k].ar : KINDS[k].en);
  const dayName = (i: number) => {
    const x = draft.days[i];
    const nm = x.name?.trim();
    // a name read back from the saved plan shows in Arabic too (the plan keeps both)
    if (nm && ar && x.src && nm === x.src.en.replace(/ \+ Abs$/, '')) return x.src.ar.replace(/ \+ البطن$/, '');
    return nm || kindName(x.kind);
  };
  const exName = (e: { en: string; ar: string }) => (ar ? e.ar : e.en);

  const setDay = (i: number, patch: Partial<Draft['days'][number]>) => setDraft((d) => ({ ...d, days: d.days.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
  const setEx = (i: number, id: string, patch: Partial<Exercise>) => setDay(i, { exercises: draft.days[i].exercises.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const setAbsEx = (id: string, patch: Partial<Exercise>) => setDraft((d) => ({ ...d, absList: d.absList.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const changeCount = (v: number) => {
    setDraft(suggestedDraft(v, goal));
    setOpenSlot(null);
    setDayIx(0);
  };
  const moveDay = (i: number, j: number) => {
    setDraft((d) => {
      const days = [...d.days];
      [days[i], days[j]] = [days[j], days[i]];
      return { ...d, days };
    });
    setOpenSlot(j); // stays open on the day that moved
  };
  // long press a day, then tap another: the two swap places
  const [swapFrom, setSwapFrom] = useState<number | null>(null);
  // dragging a day onto another (DragSwapList) swaps them too; the page holds still while a day is dragged
  const [lock, setLock] = useState(false);
  const dropOn = (i: number, j: number) => {
    setSwapFrom(null);
    setOpenSlot(null);
    setDraft((d) => {
      const days = [...d.days];
      [days[i], days[j]] = [days[j], days[i]];
      return { ...d, days };
    });
    success();
  };
  const swapTo = (j: number) => {
    const i = swapFrom;
    setSwapFrom(null);
    if (i === null || i === j) return;
    setDraft((d) => {
      const days = [...d.days];
      [days[i], days[j]] = [days[j], days[i]];
      return { ...d, days };
    });
    success();
  };
  const changeKind = (i: number, kind: DayKind) => {
    setDay(i, { ...suggestedDay(kind), name: undefined, abs: kind === 'rest' ? false : draft.days[i].abs, cardio: draft.days[i].cardio });
    setOpenSlot(null);
  };

  const stepReps = (reps: string, dir: number) => {
    const at = REPS.indexOf(reps);
    const from = at >= 0 ? at : 2;
    return REPS[Math.min(REPS.length - 1, Math.max(0, from + dir))];
  };

  // ---------- pickers ----------
  const findWeights = useMemo(() => exerciseFinder(lang, 'weights'), [lang]);
  const findAbs = useMemo(() => exerciseFinder(lang, 'abs'), [lang]);
  const day = draft.days[dayIx];
  const picked = picker === 'abs' ? draft.absList : (day?.exercises ?? []);
  const toggle = useCallback(
    (e: LibEx) => {
      const has = picked.some((x) => x.id === e.id);
      if (picker === 'abs') setDraft((d) => ({ ...d, absList: has ? d.absList.filter((x) => x.id !== e.id) : [...d.absList, toExercise(e)] }));
      else setDay(dayIx, { exercises: has ? day.exercises.filter((x) => x.id !== e.id) : [...day.exercises, toExercise(e)] });
    },
    [picked, picker, dayIx, day],
  );
  const dayGroups = day ? KINDS[day.kind].groups : [];

  const exRow = (e: LibEx) => {
    const on = picked.some((x) => x.id === e.id);
    const g = GROUPS.find((x) => x.id === e.group)!;
    return (
      <Card pad={10} border={on ? c.limeText : undefined}>
        <Row gap={10}>
          <Press style={{ flex: 1 }} onPress={() => toggle(e)} accessibilityLabel={exName(e)}>
            <Row gap={10}>
              {/* the picture, with the add / added mark on its corner */}
              <View>
                <ExThumb id={e.id} size={48} />
                <View style={{ position: 'absolute', right: -sc(4), bottom: -sc(4), width: sc(20), height: sc(20), borderRadius: sc(10), alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.lime : c.panel2, borderWidth: 2, borderColor: c.panel }}>
                  <Icon name={on ? 'check' : 'plus'} size={sc(10)} color={on ? c.onLime : c.fg} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {exName(e)}
                </Txt>
                <Txt size={10.5} muted>
                  {ar ? g.ar : g.en} · {n(e.sets)} × {n(e.reps)}
                </Txt>
              </View>
            </Row>
          </Press>
          {live3d[e.id] ? (
            <Press onPress={() => setDemo(demo === e.id ? null : e.id)} accessibilityLabel={b('wDemo')}>
              <View style={{ borderRadius: 999, paddingVertical: sc(5), paddingHorizontal: sc(10), backgroundColor: demo === e.id ? c.limeSoft : c.panel2 }}>
                <Txt w={700} size={10.5} color={demo === e.id ? c.limeText : c.muted}>
                  {b('wDemo')}
                </Txt>
              </View>
            </Press>
          ) : null}
        </Row>
        {demo === e.id && live3d[e.id] ? (
          <View style={{ marginTop: sc(10), borderRadius: sc(14), overflow: 'hidden' }}>
            <Live3D model={live3d[e.id]} height={sc(230)} />
          </View>
        ) : null}
      </Card>
    );
  };

  // one exercise in the day: name, sets and reps steppers, remove
  const editRow = (e: Exercise, change: (patch: Partial<Exercise>) => void, remove: () => void) => (
    <Card key={e.id} pad={12}>
      <Row between gap={8}>
        <ExThumb id={e.id} size={36} />
        <Txt w={700} size={13.5} style={{ flex: 1 }}>
          {exName(e)}
        </Txt>
        <Press onPress={remove} accessibilityLabel={`${b('remove')} ${exName(e)}`}>
          <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel2 }}>
            <Icon name="close" size={sc(12)} color={c.muted} />
          </View>
        </Press>
      </Row>
      <View style={{ flexDirection: d.row, gap: sc(14), marginTop: sc(10) }}>
        <View style={{ flex: 4, gap: sc(4) }}>
          <Label>{b('wSets')}</Label>
          <Stepper fill label={b('wSets')} text={n(e.sets)} onMinus={() => change({ sets: Math.max(1, e.sets - 1) })} onPlus={() => change({ sets: Math.min(8, e.sets + 1) })} />
        </View>
        <View style={{ flex: 5, gap: sc(4) }}>
          <Label>{b('wReps')}</Label>
          <Stepper fill label={b('wReps')} text={n(e.reps)} onMinus={() => change({ reps: stepReps(e.reps, -1) })} onPlus={() => change({ reps: stepReps(e.reps, 1) })} />
        </View>
      </View>
    </Card>
  );

  // ---------- moving between steps ----------
  const back = () => (editing ? (step === TOTAL ? goBack() : setStep(TOTAL)) : step > 1 ? setStep(step - 1) : goBack());
  const next = async () => {
    if (step === 2) {
      const emptyDay = training.find((x) => x.d.exercises.length === 0);
      if (emptyDay) {
        setDayIx(emptyDay.i);
        return showToast(b('wNeedEx', { day: dayName(emptyDay.i) }));
      }
    }
    if (step < TOTAL) {
      if (step === 1) setDayIx(Math.max(0, draft.days.findIndex((d) => d.kind !== 'rest')));
      if (editing) {
        // a new training day with no exercises yet opens first
        const empty = draft.days.findIndex((x) => x.kind !== 'rest' && x.exercises.length === 0);
        if (step === 1 && empty >= 0) {
          setDayIx(empty);
          return setStep(2);
        }
        return setStep(TOTAL);
      }
      return setStep(step + 1);
    }
    if (saving) return;
    setSaving(true);
    const err = target ? await coach.saveWorkout(target.row.id, draftToPlan(draft)) : await data.saveWorkout(draftToPlan(draft));
    setSaving(false);
    if (err) return showToast(b('failed'));
    success();
    // an edited plan keeps its start and today's place in it, so what was done today stays done
    showToast(b('saved'));
    goBack();
  };

  const questions = [b('wDaysQ'), b('wExQ'), b('wAbsQ'), b('wCardioQ'), b('wReviewQ')];
  const hints = [b('wDaysHint'), b('wExHint'), b('wAbsHint'), b('wCardioHint'), b('wReviewHint')];
  const plan = step === TOTAL ? draftToPlan(draft) : [];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StepPage title={target ? target.row.full_name.split(' ')[0] || b('wTitle') : b('wTitle')} step={step} total={TOTAL} question={questions[step - 1]} hint={hints[step - 1]} onBack={back} onNext={next} nextLabel={step === TOTAL ? b('save') : editing ? b('done') : undefined} busy={saving} still={lock}>
        {step === 1 ? (
          <>
            {target ? null : <PasteEntry kind="workout" />}
            <Choices value={count} onChange={changeCount} options={[2, 3, 4, 5, 6].map((v) => ({ value: v, label: n(v) }))} />
            <View style={{ gap: sc(6) }}>
              <Txt size={11} muted align="center">
                {swapFrom === null ? b('wSwapHint') : b('wSwapNow', { day: dayName(swapFrom) })}
              </Txt>
              <DragSwapList
                count={draft.days.length}
                from={swapFrom}
                gap={sc(6)}
                onDragging={setLock}
                onSwap={dropOn}
                renderRow={(i, ds) => {
                  const d = draft.days[i];
                  return (
                <Card
                  pad={12}
                  border={swapFrom === i || ds.target ? c.limeText : undefined}
                  onPress={() => (swapFrom !== null ? swapTo(i) : setOpenSlot(openSlot === i ? null : i))}
                  onLongPress={() => {
                    setOpenSlot(null);
                    setSwapFrom(i);
                    thud();
                  }}
                >
                  <Row between gap={8}>
                    <Row gap={10} style={{ flex: 1 }}>
                      <Txt size={11} w={700} muted style={{ width: sc(48) }}>
                        {b('day', { n: n(i + 1) })}
                      </Txt>
                      <Txt w={800} size={14} color={d.kind === 'rest' ? c.muted : c.fg} style={{ flexShrink: 1 }} numberOfLines={1}>
                        {dayName(i)}
                      </Txt>
                    </Row>
                    <Txt size={11} w={700} color={c.limeText}>
                      {swapFrom === null ? b('change') : swapFrom === i ? b('wSwapCancel') : b('wSwapHere')}
                    </Txt>
                  </Row>
                  {openSlot === i ? (
                    <View style={{ marginTop: sc(10) }}>
                      <TextInput
                        value={dq}
                        onChangeText={(v) => setDq(v.slice(0, 30))}
                        placeholder={b('wDaySearch')}
                        placeholderTextColor={c.muted}
                        accessibilityLabel={b('wDaySearch')}
                        maxLength={30}
                        style={{ color: c.fg, fontFamily: ar ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(12), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: d0.start }}
                      />
                      {(() => {
                        const q = dq.trim().toLowerCase();
                        const list = q
                          ? KIND_ORDER.filter((k) => kindName(k).toLowerCase().includes(q) || k.includes(q))
                          : allKinds
                            ? KIND_ORDER
                            : POPULAR_KINDS;
                        return (
                          <View style={{ marginTop: sc(10) }}>
                            <ChipRow>
                              {list.map((k) => (
                                <Chip key={k} label={kindName(k)} on={d.kind === k && !d.name?.trim()} onPress={() => changeKind(i, k)} />
                              ))}
                              {q && d.kind !== 'rest' ? (
                                <Chip
                                  label={b('wUseName', { n: dq.trim() })}
                                  on={false}
                                  onPress={() => {
                                    setDay(i, { name: dq.trim() });
                                    setOpenSlot(null);
                                  }}
                                />
                              ) : null}
                              {!q && !allKinds ? <Chip label={b('wMoreKinds')} on={false} onPress={() => setAllKinds(true)} /> : null}
                            </ChipRow>
                          </View>
                        );
                      })()}
                      {/* move the day up or down the week (swaps with its neighbour) */}
                      <Row gap={8} style={{ marginTop: sc(10) }}>
                        {([-1, 1] as const).map((dir) => {
                          const j = i + dir;
                          if (j < 0 || j >= draft.days.length) return null;
                          return (
                            <Press key={dir} onPress={() => moveDay(i, j)} accessibilityLabel={b(dir < 0 ? 'wMoveUp' : 'wMoveDown')}>
                              <Row gap={5} style={{ paddingVertical: sc(6), paddingHorizontal: sc(10), borderRadius: 999, borderWidth: 1, borderColor: c.line }}>
                                <View style={{ transform: [{ rotate: dir < 0 ? '-90deg' : '90deg' }] }}>
                                  <Icon name="chev" size={sc(10)} color={c.muted} />
                                </View>
                                <Txt size={11} w={700} muted>
                                  {b(dir < 0 ? 'wMoveUp' : 'wMoveDown')}
                                </Txt>
                              </Row>
                            </Press>
                          );
                        })}
                      </Row>
                    </View>
                  ) : null}
                </Card>
                  );
                }}
              />
            </View>
          </>
        ) : null}

        {step === 2 && day ? (
          <>
            <ChipRow>
              {training.map((x) => (
                <Chip key={x.i} label={`${n(x.i + 1)} · ${dayName(x.i)}`} on={x.i === dayIx} onPress={() => setDayIx(x.i)} />
              ))}
            </ChipRow>
            {/* search first: the 3 exercises below are only an example of a day */}
            <Press
              onPress={() => {
                setGroup('all');
                setDemo(null);
                setPicker('weights');
              }}
              accessibilityLabel={b('wSearchTop')}
            >
              <Row gap={10} style={{ paddingVertical: sc(13), paddingHorizontal: sc(14), borderRadius: sc(14), borderWidth: 1, borderColor: c.limeText, backgroundColor: c.panel2 }}>
                <Icon name="search" size={sc(17)} color={c.limeText} />
                <Txt w={700} size={14} color={c.muted} style={{ flex: 1 }}>
                  {b('wSearchTop')}
                </Txt>
                <Icon name="plus" size={sc(16)} color={c.limeText} />
              </Row>
            </Press>
            <View style={{ gap: sc(8) }}>
              {day.exercises.length === 0 ? (
                <Txt size={12.5} muted>
                  {b('wNoEx')}
                </Txt>
              ) : null}
              {day.exercises.map((e) =>
                editRow(
                  e,
                  (patch) => setEx(dayIx, e.id, patch),
                  () => setDay(dayIx, { exercises: day.exercises.filter((x) => x.id !== e.id) }),
                ),
              )}
              <Txt size={11} muted align="center">
                {b('wRest')}
              </Txt>
            </View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <ChipRow>
              {training.map((x) => (
                <Chip key={x.i} label={`${n(x.i + 1)} · ${dayName(x.i)}`} on={x.d.abs} onPress={() => setDay(x.i, { abs: !x.d.abs })} />
              ))}
            </ChipRow>
            {training.some((x) => x.d.abs) ? (
              <View style={{ gap: sc(8) }}>
                <Label>{b('wAbsList')}</Label>
                {draft.absList.map((e) =>
                  editRow(
                    e,
                    (patch) => setAbsEx(e.id, patch),
                    () => setDraft((d) => ({ ...d, absList: d.absList.filter((x) => x.id !== e.id) })),
                  ),
                )}
                <Card
                  pad={12}
                  dashed
                  onPress={() => {
                    setDemo(null);
                    setPicker('abs');
                  }}
                >
                  <Row gap={10}>
                    <Icon name="plus" size={sc(16)} color={c.limeText} />
                    <Txt w={800} size={13.5} color={c.limeText}>
                      {b('wAddAbs')}
                    </Txt>
                  </Row>
                </Card>
              </View>
            ) : (
              <Txt size={12.5} muted>
                {b('wNoAbs')}
              </Txt>
            )}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <ChipRow>
              {draft.days.map((d, i) => (
                <Chip key={i} label={`${n(i + 1)} · ${dayName(i)}`} on={d.cardio} onPress={() => setDay(i, { cardio: !d.cardio })} />
              ))}
            </ChipRow>
            {draft.days.some((d) => d.cardio) ? (
              <>
                <View style={{ gap: sc(8) }}>
                  <Label>{b('wCardioWhat')}</Label>
                  <ChipRow>
                    {(Object.keys(CARDIO) as CardioKind[]).map((k) => (
                      <Chip key={k} label={ar ? CARDIO[k].ar : CARDIO[k].en} on={draft.cardioKind === k} onPress={() => setDraft((d) => ({ ...d, cardioKind: k }))} />
                    ))}
                  </ChipRow>
                </View>
                <Card>
                  <Row between>
                    <View style={{ flex: 1 }}>
                      <Txt w={800} size={13.5}>
                        {b('wCardioMin')}
                      </Txt>
                      <Txt size={11} muted>
                        {b('wCardioFor', { m: n(goal === 'fat' ? 30 : goal === 'fit' ? 20 : 15) })}
                      </Txt>
                    </View>
                    <NumField label={b('wCardioMin')} value={draft.cardioMin} onChange={(v) => setDraft((d) => ({ ...d, cardioMin: v }))} min={5} max={90} step={5} size={20} />
                  </Row>
                </Card>
              </>
            ) : null}
          </>
        ) : null}

        {step === 5 ? (
          <View style={{ gap: sc(8) }}>
            {editing ? (
              <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8) }}>
                {(
                  [
                    [1, b('wEditDays')],
                    [3, b('wAbs')],
                    [4, b('eCardio')],
                  ] as const
                ).map(([st, label]) => (
                  <Pill key={st} icon="refresh" onPress={() => setStep(st)}>
                    {label}
                  </Pill>
                ))}
                {target ? null : (
                  <Pill icon="plus" onPress={() => router.push('/build/paste?kind=workout' as never)}>
                    {b('pTitleW')}
                  </Pill>
                )}
              </View>
            ) : null}
            <Txt size={11} muted align="center">
              {swapFrom === null ? b('wSwapHint') : b('wSwapNow', { day: dayName(swapFrom) })}
            </Txt>
            <DragSwapList
              count={plan.length}
              from={swapFrom}
              gap={sc(12)}
              onDragging={setLock}
              onSwap={dropOn}
              renderRow={(i, ds) => {
                const d = plan[i];
                return (
              <Card
                pad={12}
                border={swapFrom === i || ds.target ? c.limeText : undefined}
                onPress={
                  swapFrom !== null
                    ? () => swapTo(i)
                    : d.rest
                      ? () => {}
                      : () => {
                          setDayIx(i);
                          setStep(2);
                        }
                }
                onLongPress={() => {
                  setSwapFrom(i);
                  thud();
                }}
              >
                <Row between>
                  <Row gap={10}>
                    <Txt size={11} w={700} muted style={{ width: sc(48) }}>
                      {b('day', { n: n(i + 1) })}
                    </Txt>
                    <Txt w={800} size={14} color={d.rest ? c.muted : c.fg}>
                      {ar ? d.ar : d.en}
                    </Txt>
                  </Row>
                  {d.minutes ? (
                    <Txt size={11} muted>
                      {n(d.minutes)} {b('min')}
                    </Txt>
                  ) : null}
                </Row>
                {d.rest ? null : (
                  <Txt size={11.5} muted style={{ marginTop: sc(6), lineHeight: sc(18) }}>
                    {d.exercises.map((e) => `${exName(e)} ${n(e.sets)}×${n(e.reps)}`).join(' · ')}
                  </Txt>
                )}
                {d.abs.length || d.cardio.minutes ? (
                  <Row gap={6} style={{ marginTop: sc(8), flexWrap: 'wrap' }}>
                    {d.abs.length ? <Tag text={b('wAbs')} /> : null}
                    {d.cardio.minutes ? <Tag text={b('wCardio', { m: n(d.cardio.minutes) })} /> : null}
                  </Row>
                ) : null}
              </Card>
                );
              }}
            />
          </View>
        ) : null}
      </StepPage>

      {picker ? (
        <Sheet title={picker === 'abs' ? b('wAddAbs') : `${b('wAddEx')} · ${dayName(dayIx)}`} onClose={() => setPicker(null)}>
          <Finder
            placeholder={picker === 'abs' ? b('wSearchAbs') : b('wSearchEx')}
            find={picker === 'abs' ? findAbs : findWeights}
            keyOf={(e) => e.id}
            row={exRow}
            page={20}
            pageKey={`${picker}:${group}`}
            filter={picker === 'weights' ? (e) => (group === 'all' ? true : e.group === group) : undefined}
            before={
              picker === 'weights' ? (
                <ChipRow>
                  <Chip label={b('all')} on={group === 'all'} onPress={() => setGroup('all')} />
                  {/* this day's muscles first */}
                  {[...GROUPS.filter((g) => dayGroups.includes(g.id)), ...GROUPS.filter((g) => !dayGroups.includes(g.id) && g.id !== 'abs')].map((g) => (
                    <Chip key={g.id} label={ar ? g.ar : g.en} on={group === g.id} onPress={() => setGroup(g.id)} />
                  ))}
                </ChipRow>
              ) : undefined
            }
          />
        </Sheet>
      ) : null}
    </View>
  );
}

function Tag({ text }: { text: string }) {
  const { c } = useUI();
  return (
    <View style={{ borderRadius: 999, paddingVertical: sc(3), paddingHorizontal: sc(9), backgroundColor: c.limeSoft }}>
      <Txt w={700} size={10} color={c.limeText}>
        {text}
      </Txt>
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../../components/ErrorBoundary';
