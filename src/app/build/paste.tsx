import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Finder, Sheet, StepPage } from '../../components/Build';
import { FoodThumb } from '../../components/FoodThumb';
import { Icon } from '../../components/Icon';
import { useSwipeAway } from '../../components/KeyboardBar';
import { Label, Txt } from '../../components/Txt';
import { Btn, Card, Press, Row, success, tap } from '../../components/ui';
import { type Food, amountText, foodFinder } from '../../data/foods';
import { exerciseFinderAll, type LibEx, toExercise } from '../../data/library';
import { fits, type MealItem, sameAs } from '../../data/foodSwap';
import { goBack } from '../../data/nav';
import { putPastedMeals, putPastedWorkout } from '../../data/pasteHold';
import type { Exercise, PlanDay } from '../../data/plan';
import { mealFoods, readPlan } from '../../data/planText';
import { useB } from '../../i18n/build';
import { useApp, useDir } from '../../state/app';
import { sc } from '../../theme/scale';

// "Coach yourself" · paste my own plan. The person pastes a workout or a meal plan written any way
// (WhatsApp, Notes, a PDF; English or Arabic). It is read on the phone, with no AI and no internet
// (src/data/planText.ts). Every line is shown matched to the app's own exercises (all with a 3D demo)
// or foods (with photos). Nothing is ever swapped silently: a close guess has to be confirmed with a tap,
// and a line the app does not know has to be replaced from the list or removed. Then the usual builder
// opens on its summary, filled in, to edit anything and save.

type Status = 'ok' | 'check' | 'missing';
type ExRow = { uid: string; day: number; abs: boolean; ex: Exercise; written: string; status: Status };
type FoodRow = { uid: string; meal: number; written: string; food?: Food; qty: number; status: Status; guess: boolean; /** eaten in place of the food above it, not with it */ or?: boolean };
type MealHead = { en: string; ar: string };

const EXAMPLE_W = `Day 1 (Mon): Push
Bench press 4x8
Incline DB press 3x10
Lateral raises 3x15
Tricep pushdown 3x12
Cardio 15 min

Day 2 (Wed): Pull
Lat pull down 4x10
Seated row 3x12
Face pulls 3x15
Hammer curls 3x12

Day 3 (Fri): Legs
Squats 4x8
RDL 3x10
Leg press 3x12
Walking lunges 3x10 each leg
Calf raises 4x15`;
const EXAMPLE_W_AR = `اليوم 1: صدر وتراي
بنش برس 4×10
بنش عالي دمبل 3×12
رفرفة جانبي 3×15
ترايسبس حبل 3×12

اليوم 2: ظهر وباي
سحب عالي 4×12
تجديف كابل 3×12
بايسبس بار 3×10

اليوم 3: رجل
سكوات 4×8
ليج برس 4×12
ليج اكستنشن 3×15
كارديو 20 دقيقة مشي`;
const EXAMPLE_M = `Breakfast: 3 eggs, 2 slices brown toast, 1 apple
Lunch: 200 g grilled chicken, 150 g rice, salad
Snack: 200 g Greek yogurt, 30 g almonds
Dinner: 150 g salmon, 200 g sweet potato, vegetables`;
const EXAMPLE_M_AR = `الفطور: 3 بيض، 2 توست أسمر، تفاحة
الغداء: 200 جم صدور دجاج، 150 جم رز، سلطة
سناك: 200 جم زبادي يوناني، 30 جم لوز
العشاء: 150 جم سلمون، 200 جم بطاطا، خضار`;

let uidN = 0;
const uid = () => `p${++uidN}`;

export default function PastePlan() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const meals = kind === 'meals';
  const app = useApp();
  const { c, lang, n, showToast, myFoods } = app;
  const b = useB();
  const d = useDir();
  const ar = lang === 'ar';

  const swipeAway = useSwipeAway();
  const [text, setText] = useState('');
  const [step, setStep] = useState(1);
  // the workout as read: the week (names, cardio, rest days) and one row per exercise
  const [week, setWeek] = useState<PlanDay[]>([]);
  const [exRows, setExRows] = useState<ExRow[]>([]);
  // the meals as read: their names and one row per food
  const [heads, setHeads] = useState<MealHead[]>([]);
  const [foodRows, setFoodRows] = useState<FoodRow[]>([]);
  const [target, setTarget] = useState<number | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [picking, setPicking] = useState<string | null>(null); // the uid of the row being replaced
  const [swapFor, setSwapFor] = useState<string | null>(null); // the uid of the food a swap is being added to

  const findEx = useMemo(() => exerciseFinderAll(lang), [lang]);
  const findFood = useMemo(() => foodFinder(myFoods, lang), [myFoods, lang]);

  // ---------- reading ----------
  const read = () => {
    if (!text.trim()) return;
    // the part this screen is for: a workout message may hold meals too, and the other way round
    const r = readPlan(meals ? `MEALS\n${text}` : text, { keep: true });
    const notUsed = (r.warnings.find((w) => /not understood/.test(w.en))?.en ?? '').replace(/^.*?left out: /, '');
    setSkipped(notUsed ? notUsed.split(' / ') : []);
    if (meals) {
      const list = r.meals?.meals ?? [];
      const rows: FoodRow[] = [];
      list.forEach((m, mi) => {
        for (const l of mealFoods(m.itemsEn || m.itemsAr)) rows.push({ uid: uid(), meal: mi, written: l.written, food: l.food, qty: l.qty, status: l.status, guess: l.guessAmount, or: l.or && rows[rows.length - 1]?.meal === mi });
      });
      if (!rows.length) return showToast(b('pNothingM'));
      setHeads(list.map((m) => ({ en: m.en, ar: m.ar })));
      setFoodRows(rows);
      setTarget(r.target ?? null);
    } else {
      const days = r.days ?? [];
      const flag = new Map(r.checks.map((x) => [x.ex, x]));
      const rows: ExRow[] = [];
      days.forEach((day, di) => {
        for (const [abs, list] of [[false, day.exercises], [true, day.abs]] as const)
          for (const ex of list) {
            const f = flag.get(ex);
            rows.push({ uid: uid(), day: di, abs, ex, written: f?.written ?? ex.en, status: f?.status ?? 'ok' });
          }
      });
      if (!rows.length) return showToast(b('pNothingW'));
      setWeek(days);
      setExRows(rows);
    }
    tap();
    setStep(2);
  };

  // ---------- fixing ----------
  const open = (rowUid: string) => setPicking(rowUid);
  const confirmEx = (u: string) => setExRows((x) => x.map((r) => (r.uid === u ? { ...r, status: 'ok' } : r)));
  const removeEx = (u: string) => setExRows((x) => x.filter((r) => r.uid !== u));
  const pickEx = (e: LibEx) => {
    const row = exRows.find((r) => r.uid === picking);
    if (!row) return setPicking(null);
    if (exRows.some((r) => r.uid !== row.uid && r.day === row.day && r.ex.id === e.id)) return showToast(b('pTwice', { x: ar ? e.ar : e.en }));
    // the new exercise keeps what was written for the old one: sets, reps, rest, note
    const base = toExercise(e);
    const ex: Exercise = { ...base, sets: row.ex.sets, reps: row.ex.reps, rest: row.ex.rest ?? base.rest };
    if (row.ex.note) ex.note = row.ex.note;
    setExRows((x) => x.map((r) => (r.uid === row.uid ? { ...r, ex, status: 'ok' } : r)));
    setPicking(null);
    success();
  };
  const confirmFood = (u: string) => setFoodRows((x) => x.map((r) => (r.uid === u ? { ...r, status: 'ok' } : r)));
  const removeFood = (u: string) =>
    setFoodRows((x) => {
      const i = x.findIndex((r) => r.uid === u);
      // the first choice goes: the next one takes its place
      return x.map((r, k) => (k === i + 1 && !x[i].or && r.or ? { ...r, or: false } : r)).filter((r) => r.uid !== u);
    });
  /** a food with its swaps: the row and the "or" rows right after it */
  const groupOf = (rows: FoodRow[], u: string) => {
    const i = rows.findIndex((r) => r.uid === u);
    let end = i + 1;
    while (end < rows.length && rows[end].or && rows[end].meal === rows[i].meal) end++;
    return { i, end, list: rows.slice(i, end) };
  };
  const itemsOf = (rows: FoodRow[]) => {
    const out: MealItem[] = [];
    for (const r of rows) {
      if (!r.food) continue;
      const it = { id: r.food.id, qty: r.qty };
      const last = out[out.length - 1];
      if (r.or && last) {
        // the same food written twice is not a choice
        if (last.id !== it.id && !last.alts?.some((a) => a.id === it.id)) last.alts = [...(last.alts ?? []), it];
      } else out.push(it);
    }
    return out;
  };
  const addSwap = (f: Food) => {
    const main = foodRows.find((r) => r.uid === swapFor);
    if (!main?.food) return setSwapFor(null);
    const { end, list } = groupOf(foodRows, main.uid);
    if (list.some((r) => r.food?.id === f.id)) return showToast(b('pTwice', { x: ar ? f.ar : f.en }));
    const row: FoodRow = { uid: uid(), meal: main.meal, written: ar ? f.ar : f.en, food: f, qty: sameAs(main.food, main.qty, f), status: 'ok', guess: false, or: true };
    const next = [...foodRows.slice(0, end), row, ...foodRows.slice(end)];
    if (!fits(itemsOf(next.filter((r) => r.meal === main.meal)))) return showToast(b('sMax'));
    setFoodRows(next);
    setSwapFor(null);
    success();
  };
  const pickFood = (f: Food) => {
    const row = foodRows.find((r) => r.uid === picking);
    if (!row) return setPicking(null);
    // the amount written for the old food carries over when it is in the same kind of unit
    const keep = row.food && row.food.unit === f.unit && !row.guess;
    setFoodRows((x) => x.map((r) => (r.uid === row.uid ? { ...r, food: f, qty: keep ? row.qty : f.serving, guess: !keep, status: 'ok' } : r)));
    setPicking(null);
    success();
  };

  const open2 = exRows.filter((r) => r.status !== 'ok').length + foodRows.filter((r) => r.status !== 'ok').length;

  // ---------- on to the builder ----------
  const next = () => {
    if (step === 1) return read();
    if (open2 > 0) return showToast(b('pFixFirst', { n: n(open2) }));
    if (meals) {
      const list = heads
        .map((h, mi) => ({ ...h, foods: itemsOf(foodRows.filter((r) => r.meal === mi)) }))
        .filter((m) => m.foods.length > 0);
      if (!list.length) return showToast(b('pNoneLeft'));
      if (list.some((m) => !fits(m.foods))) return showToast(b('sMax'));
      putPastedMeals(list, target);
      router.replace('/build/nutrition?pasted=1' as never);
    } else {
      if (!exRows.length) return showToast(b('pNoneLeft'));
      const days: PlanDay[] = week.map((day, di) => {
        const ex = exRows.filter((r) => r.day === di && !r.abs).map((r) => r.ex);
        const abs = exRows.filter((r) => r.day === di && r.abs).map((r) => r.ex);
        // a day whose exercises were all removed is a rest day
        if (!ex.length && !abs.length) return { ...day, en: day.rest ? day.en : 'Rest day', ar: day.rest ? day.ar : 'يوم راحة', rest: true, exercises: [], abs: [], minutes: day.cardio.minutes };
        return { ...day, rest: undefined, exercises: ex, abs };
      });
      putPastedWorkout(days);
      router.replace('/build/workout?pasted=1' as never);
    }
  };

  // ---------- pieces ----------
  const statusDot = (s: Status) => (
    <View style={{ width: sc(22), height: sc(22), borderRadius: sc(11), alignItems: 'center', justifyContent: 'center', backgroundColor: s === 'ok' ? c.lime : c.orange }}>
      <Icon name={s === 'ok' ? 'check' : 'close'} size={sc(11)} color={s === 'ok' ? c.onLime : '#fff'} />
    </View>
  );
  const smallBtn = (title: string, onPress: () => void, strong?: boolean) => (
    <Press onPress={onPress} accessibilityLabel={title}>
      <View style={{ borderRadius: 999, paddingVertical: sc(6), paddingHorizontal: sc(13), backgroundColor: strong ? c.lime : c.panel2, borderWidth: strong ? 0 : 1, borderColor: c.line }}>
        <Txt w={800} size={11.5} color={strong ? c.onLime : c.fg}>
          {title}
        </Txt>
      </View>
    </Press>
  );

  const exRow = (r: ExRow) => {
    const name = ar ? r.ex.ar : r.ex.en;
    const amount = `⁦${n(`${r.ex.sets} × ${r.ex.reps}`)}⁩`;
    if (r.status === 'ok')
      return (
        <Row key={r.uid} gap={10} style={{ paddingVertical: sc(7) }}>
          {statusDot('ok')}
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13}>
              {name}
            </Txt>
            {r.ex.note ? (
              <Txt size={10.5} muted>
                {ar ? r.ex.note.ar : r.ex.note.en}
              </Txt>
            ) : null}
          </View>
          <Txt size={11.5} muted>
            {amount}
          </Txt>
        </Row>
      );
    return (
      <Card key={r.uid} pad={12} border={c.orange} style={{ marginVertical: sc(4) }}>
        <Txt size={11} w={700} color={c.orange}>
          {b('pWrote', { w: r.written })}
        </Txt>
        {r.status === 'check' ? (
          <>
            <Txt size={11} muted style={{ marginTop: sc(6) }}>
              {b('pThink')}
            </Txt>
            <Row between gap={8} style={{ marginTop: sc(2) }}>
              <Txt w={800} size={14} style={{ flex: 1 }}>
                {name}
              </Txt>
              <Txt size={11.5} muted>
                {amount}
              </Txt>
            </Row>
            <Row gap={8} style={{ marginTop: sc(10) }}>
              {smallBtn(b('pYes'), () => confirmEx(r.uid), true)}
              {smallBtn(b('change'), () => open(r.uid))}
              {smallBtn(b('remove'), () => removeEx(r.uid))}
            </Row>
          </>
        ) : (
          <>
            <Txt size={12} muted style={{ marginTop: sc(6), lineHeight: sc(18) }}>
              {b('pNotFound')}
            </Txt>
            <Row gap={8} style={{ marginTop: sc(10) }}>
              {smallBtn(b('pPick'), () => open(r.uid), true)}
              {smallBtn(b('remove'), () => removeEx(r.uid))}
            </Row>
          </>
        )}
      </Card>
    );
  };

  const foodRow = (r: FoodRow) => {
    const f = r.food;
    const name = f ? (ar ? f.ar : f.en) : r.written;
    const amount = f ? amountText(f, r.qty, lang, (v) => n(v)) : '';
    if (r.status === 'ok' && f)
      return (
        <Row key={r.uid} gap={10} style={{ paddingVertical: sc(7) }}>
          <FoodThumb id={f.id} size={38} box />
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13}>
              {name}
            </Txt>
            <Txt size={10.5} muted>
              {amount}
              {r.guess ? ` · ${b('pAmount')}` : ''}
            </Txt>
          </View>
          {statusDot('ok')}
        </Row>
      );
    return (
      <Card key={r.uid} pad={12} border={c.orange} style={{ marginVertical: sc(4) }}>
        <Txt size={11} w={700} color={c.orange}>
          {b('pWrote', { w: r.written })}
        </Txt>
        {r.status === 'check' && f ? (
          <>
            <Txt size={11} muted style={{ marginTop: sc(6) }}>
              {b('pThink')}
            </Txt>
            <Row gap={10} style={{ marginTop: sc(4) }}>
              <FoodThumb id={f.id} size={38} box />
              <View style={{ flex: 1 }}>
                <Txt w={800} size={14}>
                  {name}
                </Txt>
                <Txt size={10.5} muted>
                  {amount}
                </Txt>
              </View>
            </Row>
            <Row gap={8} style={{ marginTop: sc(10) }}>
              {smallBtn(b('pYes'), () => confirmFood(r.uid), true)}
              {smallBtn(b('change'), () => open(r.uid))}
              {smallBtn(b('remove'), () => removeFood(r.uid))}
            </Row>
          </>
        ) : (
          <>
            <Txt size={12} muted style={{ marginTop: sc(6), lineHeight: sc(18) }}>
              {b('pNotFound')}
            </Txt>
            <Row gap={8} style={{ marginTop: sc(10) }}>
              {smallBtn(b('pPick'), () => open(r.uid), true)}
              {smallBtn(b('remove'), () => removeFood(r.uid))}
            </Row>
          </>
        )}
      </Card>
    );
  };

  const foodPick = (f: Food, onPress: () => void) => (
    <Press onPress={onPress} accessibilityLabel={ar ? f.ar : f.en}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10), paddingHorizontal: sc(14) }}>
        <FoodThumb id={f.id} size={40} box />
        <Txt w={700} size={13.5} style={{ flex: 1 }}>
          {ar ? f.ar : f.en}
        </Txt>
        <Icon name="plus" size={sc(14)} color={c.limeText} />
      </View>
    </Press>
  );

  const pickRow = picking ? (meals ? foodRows.find((r) => r.uid === picking) : exRows.find((r) => r.uid === picking)) : undefined;
  const trainDays = new Set(exRows.map((r) => r.day)).size;
  const summary = meals ? b('pFoundM', { n: n(foodRows.length), m: n(new Set(foodRows.map((r) => r.meal)).size) }) : b('pFoundW', { n: n(exRows.length), d: n(trainDays) });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StepPage
        title={meals ? b('pTitleM') : b('pTitleW')}
        step={step}
        total={2}
        question={step === 1 ? b('pPasteQ') : meals ? b('pReviewQM') : b('pReviewQW')}
        hint={step === 1 ? b('pHow') : undefined}
        onBack={() => (step === 2 ? setStep(1) : goBack())}
        onNext={next}
        nextLabel={step === 1 ? b('pRead') : open2 > 0 ? b('pFixFirst', { n: n(open2) }) : b('pContinue')}
      >
        {step === 1 ? (
          <>
            <View {...swipeAway}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={meals ? b('pPhM') : b('pPhW')}
                placeholderTextColor={c.muted}
                multiline
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel={b('pPasteQ')}
                textAlignVertical="top"
                style={{ color: c.fg, fontFamily: ar ? 'Cairo_400Regular' : 'Inter_400Regular', fontSize: sc(13.5), minHeight: sc(280), maxHeight: sc(420), paddingVertical: sc(12), paddingHorizontal: sc(12), borderRadius: sc(16), borderWidth: 1, borderColor: c.cardBorder, backgroundColor: c.panel, textAlign: d.start }}
              />
            </View>
            <Row gap={8}>
              <Btn ghost small stretch style={{ flex: 1 }} title={b('pExample')} onPress={() => setText(meals ? (ar ? EXAMPLE_M_AR : EXAMPLE_M) : ar ? EXAMPLE_W_AR : EXAMPLE_W)} />
              {text ? <Btn ghost small stretch style={{ flex: 1 }} title={b('pClear')} onPress={() => setText('')} /> : null}
            </Row>
          </>
        ) : (
          <>
            <Card pad={12} highlight>
              <Txt w={800} size={14}>
                {summary}
              </Txt>
              <Txt size={12} w={700} color={open2 ? c.orange : c.limeText} style={{ marginTop: sc(4), lineHeight: sc(18) }}>
                {open2 ? b('pToCheck', { n: n(open2) }) : b('pAllGood')}
              </Txt>
            </Card>

            {meals
              ? heads.map((h, mi) => {
                  const rows = foodRows.filter((r) => r.meal === mi);
                  if (!rows.length) return null;
                  return (
                    <Card key={mi} pad={12}>
                      <Txt w={800} size={14.5} style={{ marginBottom: sc(4) }}>
                        {ar ? h.ar : h.en}
                      </Txt>
                      {rows.filter((r) => !r.or).map((r) => {
                        const { list } = groupOf(rows, r.uid);
                        const add = r.food ? (
                          <Press onPress={() => setSwapFor(r.uid)} accessibilityLabel={`${b('sAdd')} ${ar ? r.food.ar : r.food.en}`} hitSlop={6}>
                            <Row gap={5} style={{ paddingVertical: sc(4), paddingHorizontal: sc(2) }}>
                              <Icon name="swap" size={sc(12)} color={c.limeText} />
                              <Txt size={11} w={700} color={c.limeText}>
                                {b('sAdd')}
                              </Txt>
                            </Row>
                          </Press>
                        ) : null;
                        if (list.length === 1)
                          return (
                            <View key={r.uid}>
                              {foodRow(r)}
                              {r.status === 'ok' ? <View style={{ alignItems: d.alignStart, marginBottom: sc(4) }}>{add}</View> : null}
                            </View>
                          );
                        // one food with its swaps: only one of them is eaten
                        return (
                          <View key={r.uid} style={{ marginVertical: sc(5), paddingVertical: sc(8), paddingHorizontal: sc(10), borderRadius: sc(16), borderWidth: 1, borderColor: c.limeText }}>
                            <Row gap={6}>
                              <Icon name="swap" size={sc(13)} color={c.limeText} />
                              <Txt size={11} w={800} color={c.limeText}>
                                {b('sOneOf')}
                              </Txt>
                            </Row>
                            {list.map((x, k) => (
                              <View key={x.uid}>
                                {k ? (
                                  <Row gap={8}>
                                    <Txt size={11} w={800} muted>
                                      {b('sOr')}
                                    </Txt>
                                    <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
                                    <Press onPress={() => setFoodRows((all) => all.map((y) => (y.uid === x.uid ? { ...y, or: false } : y)))} accessibilityLabel={`${b('sBoth')} ${x.written}`} hitSlop={8}>
                                      <Txt size={10.5} muted>
                                        {b('sBoth')}
                                      </Txt>
                                    </Press>
                                  </Row>
                                ) : null}
                                {foodRow(x)}
                              </View>
                            ))}
                            <View style={{ alignItems: d.alignStart }}>{add}</View>
                          </View>
                        );
                      })}
                    </Card>
                  );
                })
              : week.map((day, di) => {
                  const rows = exRows.filter((r) => r.day === di);
                  const hasAbs = rows.some((r) => r.abs);
                  if (!rows.length)
                    return (
                      <Row key={di} gap={10} style={{ paddingHorizontal: sc(4) }}>
                        <Txt size={11} w={700} muted style={{ width: sc(48) }}>
                          {b('day', { n: n(di + 1) })}
                        </Txt>
                        <Txt size={12.5} muted style={{ flex: 1 }}>
                          {b('pRestDay')}
                          {day.cardio.minutes ? ` · ${b('pCardio', { m: n(day.cardio.minutes) })}` : ''}
                        </Txt>
                      </Row>
                    );
                  return (
                    <Card key={di} pad={12}>
                      <Row gap={10} style={{ marginBottom: sc(4) }}>
                        <Txt size={11} w={700} muted style={{ width: sc(48) }}>
                          {b('day', { n: n(di + 1) })}
                        </Txt>
                        <Txt w={800} size={14.5} style={{ flex: 1 }} numberOfLines={1}>
                          {ar ? day.ar : day.en}
                        </Txt>
                      </Row>
                      {rows.filter((r) => !r.abs).map(exRow)}
                      {hasAbs ? (
                        <>
                          <Label style={{ marginTop: sc(8) }}>{b('pAbs')}</Label>
                          {rows.filter((r) => r.abs).map(exRow)}
                        </>
                      ) : null}
                      {day.cardio.minutes ? (
                        <Txt size={11.5} color={c.limeText} style={{ marginTop: sc(6) }}>
                          {b('pCardio', { m: n(day.cardio.minutes) })}
                          {/^(cardio|كارديو)/i.test(ar ? day.cardio.ar : day.cardio.en) ? '' : ` · ${ar ? day.cardio.ar : day.cardio.en}`}
                        </Txt>
                      ) : null}
                    </Card>
                  );
                })}

            {skipped.length ? (
              <View style={{ gap: sc(6) }}>
                <Label>{b('pNotUsed')}</Label>
                <Txt size={11.5} muted style={{ lineHeight: sc(18) }}>
                  {skipped.join('\n')}
                </Txt>
              </View>
            ) : null}
            <Btn ghost small title={b('pEditText')} onPress={() => setStep(1)} />
          </>
        )}
      </StepPage>

      {swapFor ? (
        <Sheet title={b('sPick', { x: (() => { const f = foodRows.find((r) => r.uid === swapFor)?.food; return f ? (ar ? f.ar : f.en) : ''; })() })} onClose={() => setSwapFor(null)}>
          <Txt size={12} muted>
            {b('sHint')}
          </Txt>
          <Finder key={swapFor} placeholder={b('mSearchFood')} find={findFood} filter={(f: Food) => f.cat === foodRows.find((r) => r.uid === swapFor)?.food?.cat} keyOf={(f: Food) => f.id} joined page={8} row={(f: Food) => foodPick(f, () => addSwap(f))} />
        </Sheet>
      ) : null}
      {pickRow ? (
        <Sheet title={meals ? b('pPickFood') : b('pPickEx')} onClose={() => setPicking(null)}>
          <Txt size={12} muted>
            {b('pWrote', { w: pickRow.written })}
          </Txt>
          {meals ? (
            <Finder
              key={picking}
              initial={pickRow.written.replace(/[\d.,]+\s*(?:g|gm|gr|grams?|ml|kg|جم|جرام|مل)?/gi, ' ').trim()}
              placeholder={b('mSearchFood')}
              find={findFood}
              keyOf={(f: Food) => f.id}
              joined
              page={8}
              row={(f: Food) => foodPick(f, () => pickFood(f))}
            />
          ) : (
            <Finder
              key={picking}
              initial={pickRow.written}
              placeholder={b('wSearchEx')}
              find={findEx}
              keyOf={(e: LibEx) => e.id}
              joined
              page={10}
              row={(e: LibEx) => (
                <Press onPress={() => pickEx(e)} accessibilityLabel={ar ? e.ar : e.en}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(11), paddingHorizontal: sc(14) }}>
                    <Txt w={700} size={13.5} style={{ flex: 1 }}>
                      {ar ? e.ar : e.en}
                    </Txt>
                    <Icon name="plus" size={sc(14)} color={c.limeText} />
                  </View>
                </Press>
              )}
            />
          )}
        </Sheet>
      ) : null}
    </View>
  );
}

