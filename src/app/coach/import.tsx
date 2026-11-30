import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { live3d } from '../../components/Live3D';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, CheckDot, Divider, IconBtn, Pill, Press, Rise, Row, success } from '../../components/ui';
import { goBack } from '../../data/nav';
import { PLAN_EXAMPLE, readPlan, type Parsed } from '../../data/planText';
import { useK } from '../../i18n/coach';
import { useApp } from '../../state/app';
import { useCoach } from '../../state/coach';
import { sc } from '../../theme/scale';

// Coach · paste a plan: a plan written as a message becomes this client's workout week and meal plan.
// Nothing is saved until the coach has seen the preview and pressed Save.
export default function CoachImport() {
  const { client: clientId } = useLocalSearchParams<{ client: string }>();
  const { c, n, lang, showToast } = useApp();
  const k = useK();
  const coach = useCoach();
  const row = coach.client(clientId);
  const [text, setText] = useState('');
  const [read, setRead] = useState<Parsed | null>(null);
  const [useW, setUseW] = useState(true);
  const [useM, setUseM] = useState(true);
  const [busy, setBusy] = useState(false);
  const ar = lang === 'ar';
  const first = (row?.full_name || '').trim().split(/\s+/)[0] || k('noName');
  const found = !!read && (!!read.days || !!read.meals);
  const willW = !!read?.days && useW;
  const willM = !!read?.meals && useM;
  const trainDays = useMemo(() => read?.days?.filter((x) => !x.rest).length ?? 0, [read]);

  const go = () => {
    const r = readPlan(text);
    setRead(r);
    setUseW(true);
    setUseM(true);
  };

  const save = async () => {
    if (busy || !read || (!willW && !willM)) return;
    setBusy(true);
    const e1 = willW ? await coach.saveWorkout(clientId, read.days!) : null;
    const e2 = willM ? await coach.saveMeals(clientId, read.meals!) : null;
    setBusy(false);
    if (e1 || e2) return showToast(k('failed'));
    success();
    showToast(k('importSaved', { name: first }));
    goBack();
  };

  const footer = found ? (
    <View style={{ gap: sc(6) }}>
      <Txt size={11} muted style={{ textAlign: 'center' }}>
        {k('importReplaces', { name: first })}
      </Txt>
      <Btn title={busy ? '…' : willW && willM ? k('importSaveBoth') : willW ? k('importSaveW') : willM ? k('importSaveM') : k('importPick')} onPress={save} />
    </View>
  ) : undefined;

  const pick = (on: boolean, set: (v: boolean) => void, title: string, sub: string) => (
    <Press onPress={() => set(!on)} accessibilityLabel={title}>
      <Row gap={10}>
        <CheckDot done={on} />
        <View style={{ flex: 1 }}>
          <Txt w={800} size={15}>
            {title}
          </Txt>
          <Txt size={11.5} muted>
            {sub}
          </Txt>
        </View>
      </Row>
    </Press>
  );

  return (
    <Screen gap={14} footer={footer}>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={16} numberOfLines={1}>
              {k('importTitle')}
            </Txt>
            <Txt size={11.5} muted numberOfLines={1}>
              {k('editingFor', { name: row?.full_name || k('noName') })}
            </Txt>
          </View>
        </Row>
      </Rise>

      {!read ? (
        <Rise i={1} style={{ gap: sc(10) }}>
          <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
            {k('importHow')}
          </Txt>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={k('importPh')}
            placeholderTextColor={c.muted}
            multiline
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel={k('importTitle')}
            textAlignVertical="top"
            style={{ color: c.fg, fontFamily: ar ? 'Cairo_400Regular' : 'Inter_400Regular', fontSize: sc(13), minHeight: sc(300), maxHeight: sc(420), paddingVertical: sc(12), paddingHorizontal: sc(12), borderRadius: sc(16), borderWidth: 1, borderColor: c.cardBorder, backgroundColor: c.panel }}
          />
          <Btn title={k('importRead')} style={{ opacity: text.trim() ? 1 : 0.45 }} onPress={() => (text.trim() ? go() : undefined)} />
          <Row gap={8}>
            <Btn ghost small stretch style={{ flex: 1 }} title={k('importExample')} onPress={() => setText(PLAN_EXAMPLE)} />
            {text ? <Btn ghost small stretch style={{ flex: 1 }} title={k('importClear')} onPress={() => setText('')} /> : null}
          </Row>
        </Rise>
      ) : (
        <>
          {!found ? (
            <Rise i={1}>
              <Card>
                <Txt w={800} size={15}>
                  {k('importNothing')}
                </Txt>
                <Txt size={12.5} muted style={{ lineHeight: sc(19), marginTop: sc(4) }}>
                  {k('importNothingD')}
                </Txt>
              </Card>
            </Rise>
          ) : null}

          {read.warnings.length ? (
            <Rise i={1} style={{ gap: sc(8) }}>
              <Label>{k('importCheck')}</Label>
              <Card padV={10} padH={12} style={{ gap: sc(6) }}>
                {read.warnings.map((w, i) => (
                  <Txt key={i} size={12} color={c.orange} style={{ lineHeight: sc(18) }}>
                    {n(ar ? w.ar : w.en)}
                  </Txt>
                ))}
              </Card>
            </Rise>
          ) : null}

          {read.days ? (
            <Rise i={2} style={{ gap: sc(8) }}>
              {pick(useW, setUseW, k('workoutPlan'), k('workoutD', { n: n(trainDays) }))}
              {useW ? (
                <Card padV={4} padH={12}>
                  {read.days.map((day, i) => (
                    <View key={day.id}>
                      {i ? <Divider /> : null}
                      <View style={{ paddingVertical: sc(10), gap: sc(5) }}>
                        <Row between>
                          <Txt w={700} size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                            {n(`${i + 1}`)} · {ar ? day.ar : day.en}
                          </Txt>
                          {day.minutes ? (
                            <Txt size={11} muted>
                              {k('importMin', { n: n(day.minutes) })}
                            </Txt>
                          ) : null}
                        </Row>
                        {[...day.exercises, ...day.abs].map((e) => (
                          <Row key={e.id} gap={8} align="flex-start">
                            <View style={{ flex: 1 }}>
                              <Txt size={12.5}>{ar ? e.ar : e.en}</Txt>
                              {e.note ? (
                                <Txt size={11} muted>
                                  {ar ? e.note.ar : e.note.en}
                                </Txt>
                              ) : null}
                              {!live3d[e.id] ? (
                                <Txt size={10.5} color={c.orange}>
                                  {k('importNoDemo')}
                                </Txt>
                              ) : null}
                            </View>
                            <Txt size={12} muted>
                              {`⁦${n(`${e.sets} × ${e.reps}`)}⁩`}
                            </Txt>
                          </Row>
                        ))}
                        {day.cardio.minutes ? (
                          <Txt size={11.5} color={c.limeText}>
                            {k('importCardio', { n: n(day.cardio.minutes) })} · {ar ? day.cardio.ar : day.cardio.en}
                          </Txt>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </Card>
              ) : null}
            </Rise>
          ) : null}

          {read.meals ? (
            <Rise i={3} style={{ gap: sc(8) }}>
              {pick(useM, setUseM, k('mealsPlan'), k('mealsD', { k: n(read.meals.kcal.toLocaleString('en-US')), p: n(read.meals.protein), m: n(read.meals.meals.length) }))}
              {useM ? (
                <Card padV={4} padH={12}>
                  <Row gap={6} style={{ paddingVertical: sc(10), flexWrap: 'wrap' }}>
                    <Pill>{k('importMacro', { p: n(read.meals.protein), c: n(read.meals.carbs), f: n(read.meals.fat) })}</Pill>
                    <Pill>{k('importWater', { n: n(read.meals.water / 1000) })}</Pill>
                  </Row>
                  {read.meals.meals.map((m) => (
                    <View key={m.id}>
                      <Divider />
                      <View style={{ paddingVertical: sc(10), gap: sc(3) }}>
                        <Row between>
                          <Txt w={700} size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                            {n(m.time)} · {ar ? m.ar : m.en}
                          </Txt>
                          <Txt size={11.5} muted>
                            {n(m.kcal)} {k('importKcal')}
                          </Txt>
                        </Row>
                        <Txt size={12} muted style={{ lineHeight: sc(18) }}>
                          {n(ar ? m.itemsAr : m.itemsEn)}
                        </Txt>
                        <Txt size={11} muted>
                          {k('importMacro', { p: n(m.protein), c: n(m.carbs), f: n(m.fat) })}
                        </Txt>
                      </View>
                    </View>
                  ))}
                </Card>
              ) : null}
            </Rise>
          ) : null}

          <Rise i={4}>
            <Btn ghost small title={k('importBack')} onPress={() => setRead(null)} />
          </Rise>
        </>
      )}
    </Screen>
  );
}
