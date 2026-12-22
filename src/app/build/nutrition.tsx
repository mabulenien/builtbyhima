import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '../../data/nav';
import React, { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow, Choices, Finder, PasteEntry, Sheet, StepPage, Stepper } from '../../components/Build';
import { FoodThumb } from '../../components/FoodThumb';
import { Icon } from '../../components/Icon';
import { LabelScanner } from '../../components/LabelScanner';
import type { LabelRead } from '../../lib/labelParse';
import { NumField } from '../../components/NumField';
import { Label, Txt } from '../../components/Txt';
import { Bar, Btn, Card, Pill, Press, Row, success } from '../../components/ui';
import { macrosFor, needs, type Pace, type Target } from '../../data/calories';
import { type Food, type FoodCat, amountText, foodById, foodFinder, macros, stepFor } from '../../data/foods';
import { fits, hasSwaps, type MealItem, MAX_ALTS, sameAs, swapOptions } from '../../data/foodSwap';
import { grouped, type Meal } from '../../data/sample';
import { takePastedMeals } from '../../data/pasteHold';
import { type BuildKey, useB } from '../../i18n/build';
import { useApp, useDir } from '../../state/app';
import { editTarget, useCoach } from '../../state/coach';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

// "Coach yourself" · build my meals. How many meals -> target -> calories (suggested, can be changed)
// -> each meal in turn, picking foods and amounts -> review.

type Item = MealItem;
const CATS: FoodCat[] = ['protein', 'carbs', 'fats', 'dairy', 'fruit', 'veg', 'dishes', 'snacks', 'drinks'];
const round = (v: number) => Math.round(v);
// example meal names to pick from (the person can also type their own)
const SUG = [
  { k: 'breakfast', en: 'Breakfast', ar: 'الفطور' },
  { k: 'lunch', en: 'Lunch', ar: 'الغداء' },
  { k: 'dinner', en: 'Dinner', ar: 'العشاء' },
  { k: 'snack', en: 'Snack', ar: 'وجبة خفيفة' },
  { k: 'pre', en: 'Pre-workout', ar: 'قبل التمرين' },
  { k: 'post', en: 'Post-workout', ar: 'بعد التمرين' },
  { k: 'suhoor', en: 'Suhoor', ar: 'السحور' },
  { k: 'iftar', en: 'Iftar', ar: 'الإفطار' },
];
type MealSlot = { k?: string; text?: string };
const DEFAULT_SLOTS: MealSlot[] = [{ k: 'breakfast' }, { k: 'lunch' }, { k: 'snack' }, { k: 'dinner' }];
const MAX_MEALS = 8;
// a saved meal's name back to a slot: a known example keeps both languages, "Meal 2" is just a number
const slotOf = (m: { en: string; ar: string }): MealSlot => {
  const sg = SUG.find((x) => x.en === m.en || x.ar === m.ar);
  if (sg) return { k: sg.k };
  if (/^Meal \d+$/.test(m.en)) return {};
  return { text: m.en };
};

export default function BuildNutrition() {
  const app = useApp();
  const { c, lang, n, showToast, coached, myFoods, recentFoods } = app;
  const b = useB();
  const d = useDir();
  const data = useData();
  const coach = useCoach();
  const ar = lang === 'ar';
  // the coach opened this for one of his clients: use that client's numbers and save it to them
  const { client, pasted: pastedParam } = useLocalSearchParams<{ client?: string; pasted?: string }>();
  // just pasted and checked (build/paste): start from those meals, on the summary, ready to edit and save
  const [pasted] = useState(() => (!client && pastedParam ? takePastedMeals() : null));
  const [forClient] = useState(() => (client && editTarget.current?.row.id === client ? editTarget.current : null));
  // opened for a client without that client's plan loaded: leave, so nothing is saved over it
  useEffect(() => {
    if (client && !forClient) goBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const goal = forClient ? (forClient.row.goal ?? 'fit') : app.goal;
  const sex = forClient ? (forClient.row.sex ?? 'male') : app.sex;

  // the person's own saved meals (if they built them before) come back for editing
  const saved = forClient ? forClient.meals : !coached && data.profile ? data.planMeals : null;
  const savedMeals = pasted ? pasted.meals : saved?.meals.every((m) => Array.isArray(m.foods)) ? saved.meals : null;

  const [slots, setSlots] = useState<MealSlot[]>(() => savedMeals?.map(slotOf) ?? DEFAULT_SLOTS);
  const count = slots.length;
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [target, setTarget] = useState<Target>(goal === 'fat' ? 'lose' : goal === 'muscle' ? 'gain' : 'keep');
  const [pace, setPace] = useState<Pace>('normal');
  const [age, setAge] = useState(forClient ? 30 : app.age || 25);
  const [weight, setWeight] = useState(forClient ? (forClient.row.last_weight ?? forClient.row.start_weight_kg ?? 80) : app.weight);
  const [height, setHeight] = useState(forClient ? (forClient.row.height_cm ?? 170) : app.height);
  const [trainDays, setTrainDays] = useState(() => (forClient ? (forClient.days ?? []) : data.planDays).filter((x) => !x.rest).length || 4);
  const [kcal, setKcal] = useState<number | null>(pasted ? pasted.kcal : savedMeals && saved ? saved.kcal : null);
  const [meals, setMeals] = useState<Item[][]>(() => savedMeals?.map((m) => m.foods ?? []) ?? []);
  // editing a saved plan: open on the summary; each part opens from there and Done brings you back
  const editing = !!savedMeals;
  const [step, setStep] = useState(() => (savedMeals ? 3 + savedMeals.length + 1 : 1));
  const [picking, setPicking] = useState(false);
  const [swapFor, setSwapFor] = useState<string | null>(null); // the food a swap is being picked for
  const [cat, setCat] = useState<FoodCat | 'all'>('all');
  const [own, setOwn] = useState<{ name: string; kcal: number; protein: number; carbs: number; fat: number; code?: string; serving?: number | null } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);

  const TOTAL = 3 + count + 1;
  const mealIx = step - 4; // 0-based while building meals
  const onMeal = mealIx >= 0 && mealIx < count;
  const onReview = step === TOTAL;

  const goalKg = (forClient ? forClient.row.goal_weight_kg : app.goalWeight) || undefined;
  const need = useMemo(() => needs({ sex, weightKg: weight, heightCm: height, age: age || 30, trainingDays: trainDays, target, pace, goalKg }), [sex, weight, height, age, trainDays, target, pace, goalKg]);
  const dayKcal = kcal ?? need.kcal;
  const goalMacros = useMemo(() => macrosFor(dayKcal, weight, target, goalKg), [dayKcal, weight, target, goalKg]);

  const food = (id: string) => foodById(id, myFoods);
  const name = (f: Food) => (ar ? f.ar : f.en);
  const slotName = (sl: MealSlot | undefined, i: number, l: 'en' | 'ar') => {
    const sg = SUG.find((x) => x.k === sl?.k);
    if (sg) return sg[l];
    if (sl?.text?.trim()) return sl.text.trim();
    return l === 'ar' ? `الوجبة ${i + 1}` : `Meal ${i + 1}`;
  };
  const mealName = (i: number) => {
    const sl = slots[i];
    return sl?.k || sl?.text?.trim() ? slotName(sl, i, ar ? 'ar' : 'en') : b('mMeal', { n: n(i + 1) });
  };
  const setSlot = (i: number, sl: MealSlot) => setSlots((x) => x.map((v, k) => (k === i ? sl : v)));
  const addSlot = () => {
    if (count >= MAX_MEALS) return;
    // the first example not used yet, else a plain numbered meal
    const free = SUG.find((x) => !slots.some((s0) => s0.k === x.k));
    setSlots((x) => [...x, free ? { k: free.k } : {}]);
    setOpenSlot(count);
  };
  const removeSlot = (i: number) => {
    if (count <= 1) return;
    setSlots((x) => x.filter((_, k) => k !== i));
    // the foods of that meal go with it
    setMeals((m) => m.filter((_, k) => k !== i));
    setOpenSlot(null);
  };
  const sumItems = (items: Item[]) =>
    items.reduce(
      (a, it) => {
        const f = food(it.id);
        if (!f) return a;
        const m = macros(f, it.qty);
        return { kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
  const items = (i: number) => meals[i] ?? [];
  const totals = useMemo(() => sumItems(Array.from({ length: count }, (_, i) => items(i)).flat()), [meals, count, myFoods]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = dayKcal - totals.kcal;

  const setItems = (i: number, next: Item[]) =>
    setMeals((m) => {
      const out = Array.from({ length: Math.max(count, m.length) }, (_, k) => m[k] ?? []);
      out[i] = next;
      return out;
    });
  const addFood = (f: Food) => {
    const cur = items(mealIx);
    if (swapFor) {
      const main = cur.find((x) => x.id === swapFor);
      const mf = food(swapFor);
      if (!main || !mf) return setSwapFor(null);
      if (f.id === main.id || main.alts?.some((a) => a.id === f.id)) return showToast(b('pTwice', { x: name(f) }));
      const next = cur.map((x) => (x.id === main.id ? { ...x, alts: [...(x.alts ?? []), { id: f.id, qty: sameAs(mf, x.qty, f) }] } : x));
      if (!fits(next)) return showToast(b('sMax'));
      setItems(mealIx, next);
      setSwapFor(null);
      setPicking(false);
      return success();
    }
    if (cur.some((x) => x.id === f.id)) setItems(mealIx, cur.filter((x) => x.id !== f.id));
    else {
      setItems(mealIx, [...cur, { id: f.id, qty: f.serving }]);
      app.set({ recentFoods: [f.id, ...recentFoods.filter((x) => x !== f.id)].slice(0, 12) });
    }
  };

  const find = useMemo(() => foodFinder(myFoods, lang), [myFoods, lang]);
  // before typing: the foods picked lately first, then the rest
  const findWithRecents = useMemo(
    () => (q: string) => {
      const found = find(q, q.trim() ? 40 : 400);
      if (q.trim()) return found;
      const rec = recentFoods.map((id) => found.find((f) => f.id === id)).filter((f): f is Food => !!f);
      return [...rec, ...found.filter((f) => !recentFoods.includes(f.id))];
    },
    [find, recentFoods],
  );

  const amount = (f: Food, qty: number) => amountText(f, qty, lang, (v) => n(v));

  // ---------- save ----------
  const buildPlan = () => {
    const list: Meal[] = Array.from({ length: count }, (_, i) => {
      const its: Item[] = items(i)
        .filter((it) => food(it.id))
        .map((it) => {
          const alts = it.alts?.filter((a) => food(a.id));
          return alts?.length ? { id: it.id, qty: it.qty, alts } : { id: it.id, qty: it.qty };
        });
      const options = swapOptions(its, { en: slotName(slots[i], i, 'en'), ar: slotName(slots[i], i, 'ar') }, food);
      const t = sumItems(its);
      const line = (l: 'en' | 'ar') => its.map((it) => `${amountText(food(it.id)!, it.qty, l)} ${l === 'ar' ? food(it.id)!.ar : food(it.id)!.en}`).join(' · ');
      return {
        id: `m${i + 1}`,
        time: String(i + 1),
        en: slotName(slots[i], i, 'en'),
        ar: slotName(slots[i], i, 'ar'),
        kcal: round(t.kcal),
        protein: round(t.protein),
        carbs: round(t.carbs),
        fat: round(t.fat),
        itemsEn: line('en'),
        itemsAr: line('ar'),
        foods: its,
        ...(options ? { options } : {}),
      };
    });
    return { kcal: dayKcal, protein: goalMacros.protein, carbs: goalMacros.carbs, fat: goalMacros.fat, water: app.waterGoal || 3000, meals: list };
  };

  const back = () => (editing ? (step === TOTAL ? goBack() : setStep(TOTAL)) : step > 1 ? setStep(step - 1) : goBack());
  const next = async () => {
    if (onMeal && items(mealIx).length === 0) return showToast(b('mNeedFood', { meal: mealName(mealIx) }));
    if (step < TOTAL) {
      if (step === 2 && !forClient) app.set({ age, weight, height });
      // editing: one part changed, back to the summary (a new empty meal opens first)
      if (editing) {
        const empty = Array.from({ length: count }, (_, i) => i).find((i) => items(i).length === 0);
        return setStep(step < 4 && empty !== undefined ? 4 + empty : TOTAL);
      }
      return setStep(step + 1);
    }
    {
      const empty = Array.from({ length: count }, (_, i) => i).find((i) => items(i).length === 0);
      if (empty !== undefined) {
        showToast(b('mNeedFood', { meal: mealName(empty) }));
        return setStep(4 + empty);
      }
    }
    if (saving) return;
    setSaving(true);
    const err = forClient ? await coach.saveMeals(forClient.row.id, buildPlan()) : await data.saveMeals(buildPlan());
    setSaving(false);
    if (err) return showToast(b('failed'));
    success();
    if (!forClient) app.set({ mealsDone: {}, mealSwap: {}, mealAte: {} });
    showToast(b('saved'));
    goBack();
  };

  const question = step === 1 ? b('mCountQ') : step === 2 ? b('mTargetQ') : step === 3 ? b('mKcalQ') : onReview ? b('mReviewQ') : b('mBuildQ', { meal: mealName(mealIx) });
  const hint = step === 1 ? b('mCountHint') : step === 3 ? b('mKcalHint') : onMeal ? b('mAim', { k: n(round(dayKcal / count / 10) * 10), p: n(round(goalMacros.protein / count)) }) : undefined;

  // the bar at the top of every meal: what is left for the day
  const leftBar = (
    <Card pad={12} highlight>
      <Row between>
        <Label lime>{b('mLeft')}</Label>
        <Txt size={11} muted>
          {n(grouped(totals.kcal))} / {n(grouped(dayKcal))} {b('kcal')}
        </Txt>
      </Row>
      <Txt v="display" size={26} color={left < -50 ? c.orange : c.fg} style={{ marginTop: sc(2) }}>
        {left < -50 ? b('mOver', { n: n(grouped(-left)) }) : `${n(grouped(Math.max(0, left)))} ${b('kcal')}`}
      </Txt>
      <View style={{ marginTop: sc(8) }}>
        <Bar value={Math.min(1, totals.kcal / Math.max(1, dayKcal))} color={left < -50 ? c.orange : undefined} delay={0} />
      </View>
      <Row gap={14} style={{ marginTop: sc(10), flexWrap: 'wrap', rowGap: sc(4) }}>
        {(['protein', 'carbs', 'fat'] as const).map((k) => (
          <Txt key={k} size={11} muted numberOfLines={1}>
            {b(k)}{' '}
            {/* one unbreakable, left-to-right run: "35/150 g" never wraps or reorders */}
            <Txt size={11} w={700}>
              {'\u2066'}
              {n(round(totals[k]))}
            </Txt>
            {`/${n(goalMacros[k])}\u00A0${b('g')}\u2069`}
          </Txt>
        ))}
      </Row>
    </Card>
  );

  // while building a meal: just a small badge with the calories left (or over) for the day
  const over = left < -50;
  const leftPill = (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), flexWrap: 'wrap' }}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), paddingVertical: sc(6), paddingHorizontal: sc(12), borderRadius: 999, backgroundColor: over ? c.orange : c.limeSoft }}>
        <Icon name="fire" size={sc(14)} color={over ? '#fff' : c.limeText} />
        <Txt w={800} size={13} color={over ? '#fff' : c.limeText}>
          {over ? b('mOverShort', { n: n(grouped(-left)) }) : b('mLeftShort', { n: n(grouped(Math.max(0, left))) })}
        </Txt>
      </View>
      <Txt size={11} muted numberOfLines={1}>
        {b('protein')} {'\u2066'}
        {n(round(totals.protein))}/{n(goalMacros.protein)}
        {`\u00A0${b('g')}\u2069`}
      </Txt>
    </View>
  );

  const foodRow = (f: Food) => {
    const cur = items(mealIx);
    const swapped = swapFor ? cur.find((x) => x.id === swapFor) : undefined;
    const on = swapped ? swapped.id === f.id || !!swapped.alts?.some((a) => a.id === f.id) : cur.some((x) => x.id === f.id);
    const qty = swapped && food(swapped.id) && swapped.id !== f.id ? sameAs(food(swapped.id)!, swapped.qty, f) : f.serving;
    const m = macros(f, qty);
    return (
      <Press onPress={() => addFood(f)} accessibilityLabel={name(f)}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10), paddingHorizontal: sc(14) }}>
          <FoodThumb id={f.id} size={42} box />
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13.5}>
              {name(f)}
            </Txt>
            <Txt size={11} muted>
              {amount(f, qty)} · {n(round(m.kcal))} {b('kcal')} · {b('protein')} {n(round(m.protein))} {b('g')}
            </Txt>
          </View>
          <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.lime : c.panel2 }}>
            <Icon name={on ? 'check' : 'plus'} size={sc(14)} color={on ? c.onLime : c.fg} />
          </View>
        </View>
      </Press>
    );
  };

  const saveOwn = () => {
    if (!own || !own.name.trim() || !own.kcal) return showToast(b('mOwnNeed'));
    const serving = own.serving ?? 100;
    const f: Food = { id: `my-${Date.now()}`, en: own.name.trim(), ar: own.name.trim(), unit: 'g', serving, kcal: own.kcal, protein: own.protein, carbs: own.carbs, fat: own.fat, cat: 'mine', alt: '' };
    app.set({ myFoods: [f, ...myFoods], recentFoods: [f.id, ...recentFoods].slice(0, 12) });
    setItems(mealIx, [...items(mealIx), { id: f.id, qty: serving }]);
    setOwn(null);
    success();
  };
  // the Nutrition Facts label was read (owner, Dec 14: replaces the barcode): the form opens filled in per 100 g
  const onLabel = (r: LabelRead | null) => {
    setScanning(false);
    if (!r) {
      setOwn({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0 });
      return showToast(b('lblFail'));
    }
    setOwn({ name: '', ...r.per100, serving: r.serving });
    showToast(b('lblRead'));
  };
  const scanButton = (
    <Press onPress={() => setScanning(true)} accessibilityLabel={b('lblBtn')}>
      <View style={{ paddingVertical: sc(8), paddingHorizontal: sc(4) }}>
        <Icon name="scan" size={sc(20)} color={c.limeText} />
      </View>
    </Press>
  );
  const ownButton = (q = '') => (
    <Card pad={12} dashed onPress={() => setOwn({ name: q, kcal: 0, protein: 0, carbs: 0, fat: 0 })}>
      <Row gap={10}>
        <Icon name="plus" size={sc(16)} color={c.limeText} />
        <Txt w={800} size={13.5} color={c.limeText}>
          {b('mAddOwn')}
        </Txt>
      </Row>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StepPage title={forClient ? forClient.row.full_name.split(' ')[0] || b('mTitle') : b('mTitle')} step={step} total={TOTAL} question={question} hint={hint} onBack={back} onNext={next} nextLabel={onReview ? b('save') : editing ? b('done') : undefined} busy={saving}>
        {step === 1 ? (
          <View style={{ gap: sc(6) }}>
            {forClient ? null : <PasteEntry kind="meals" />}
            {slots.map((sl, i) => (
              <Card key={i} pad={12} onPress={() => setOpenSlot(openSlot === i ? null : i)}>
                <Row between gap={8}>
                  <Row gap={10} style={{ flex: 1 }}>
                    <Txt size={11} w={700} muted style={{ width: sc(22) }}>
                      {n(i + 1)}
                    </Txt>
                    <Txt w={800} size={14} style={{ flex: 1 }} numberOfLines={1}>
                      {mealName(i)}
                    </Txt>
                  </Row>
                  <Txt size={11} w={700} color={c.limeText}>
                    {b('change')}
                  </Txt>
                  {count > 1 ? (
                    <Press onPress={() => removeSlot(i)} accessibilityLabel={`${b('remove')} ${mealName(i)}`}>
                      <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel2 }}>
                        <Icon name="close" size={sc(12)} color={c.muted} />
                      </View>
                    </Press>
                  ) : null}
                </Row>
                {openSlot === i ? (
                  <View style={{ marginTop: sc(10), gap: sc(10) }}>
                    <TextInput
                      value={sl.k ? '' : (sl.text ?? '')}
                      onChangeText={(v) => setSlot(i, { text: v.slice(0, 30) })}
                      placeholder={b('mOwnMealName')}
                      placeholderTextColor={c.muted}
                      accessibilityLabel={b('mOwnMealName')}
                      maxLength={30}
                      style={{ color: c.fg, fontFamily: ar ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(12), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: d.start }}
                    />
                    <ChipRow>
                      {SUG.map((x) => (
                        <Chip key={x.k} label={ar ? x.ar : x.en} on={sl.k === x.k} onPress={() => setSlot(i, { k: x.k })} />
                      ))}
                    </ChipRow>
                  </View>
                ) : null}
              </Card>
            ))}
            {count < MAX_MEALS ? (
              <Card pad={12} dashed onPress={addSlot}>
                <Row gap={10}>
                  <Icon name="plus" size={sc(16)} color={c.limeText} />
                  <Txt w={800} size={13.5} color={c.limeText}>
                    {b('mAddMeal')}
                  </Txt>
                </Row>
              </Card>
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <>
            <Choices value={target} onChange={setTarget} options={(['lose', 'keep', 'gain'] as Target[]).map((v) => ({ value: v, label: b(v) }))} />
            {target === 'keep' ? null : (
              <View style={{ gap: sc(8) }}>
                <Label>{b('mPace')}</Label>
                <Choices value={pace} onChange={setPace} options={(['easy', 'normal', 'fast'] as Pace[]).map((v) => ({ value: v, label: b(v) }))} />
              </View>
            )}
            <Label>{b('mAbout')}</Label>
            <Card>
              {(
                [
                  ['mAge', age, setAge, 14, 80, 1],
                  ['mWeight', weight, setWeight, 35, 250, 0.5],
                  ['mHeight', height, setHeight, 130, 220, 1],
                  ['mTrain', trainDays, setTrainDays, 0, 7, 1],
                ] as [BuildKey, number, (v: number) => void, number, number, number][]
              ).map(([key, value, onChange, min, max, stepBy], i) => (
                <Row key={key} between style={{ paddingVertical: sc(7), borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                  <Txt w={700} size={13}>
                    {b(key)}
                  </Txt>
                  <NumField label={b(key)} value={value} onChange={onChange} min={key === 'mAge' ? 0 : min} max={max} step={stepBy} size={18} />
                </Row>
              ))}
            </Card>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Card highlight>
              <View style={{ alignItems: 'center', gap: sc(8) }}>
                <NumField label={b('mKcalQ')} value={dayKcal} onChange={(v) => setKcal(v)} min={1000} max={6000} step={50} size={34} />
                <Txt size={12} muted align="center">
                  {b('mMaintain', { n: n(grouped(need.maintain)) })}
                </Txt>
                {kcal != null && kcal !== need.kcal ? (
                  <Btn small ghost title={`${b('mReset')} (${n(grouped(need.kcal))})`} onPress={() => setKcal(null)} />
                ) : (
                  <Txt size={12} w={700} color={c.limeText} align="center">
                    {b('mRecommended', { n: n(grouped(need.kcal)) })}
                  </Txt>
                )}
              </View>
            </Card>
            <View style={{ flexDirection: d.row, gap: sc(8) }}>
              {(['protein', 'carbs', 'fat'] as const).map((k) => (
                <Card key={k} pad={12} style={{ flex: 1 }}>
                  <Txt size={11} muted align="center">
                    {b(k)}
                  </Txt>
                  <Txt v="display" size={22} align="center">
                    {n(goalMacros[k])}
                    <Txt size={11} muted>
                      {' '}
                      {b('g')}
                    </Txt>
                  </Txt>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        {onMeal ? (
          <>
            {leftPill}
            {/* search first: the meal starts empty and the person adds what they eat */}
            <Press
              onPress={() => {
                setCat('all');
                setOwn(null);
                setSwapFor(null);
                setPicking(true);
              }}
              accessibilityLabel={b('mSearchFood')}
            >
              <Row gap={10} style={{ paddingVertical: sc(13), paddingHorizontal: sc(14), borderRadius: sc(14), borderWidth: 1, borderColor: c.limeText, backgroundColor: c.panel2 }}>
                <Icon name="search" size={sc(17)} color={c.limeText} />
                <Txt w={700} size={14} color={c.muted} style={{ flex: 1 }}>
                  {b('mSearchFood')}
                </Txt>
                <Icon name="plus" size={sc(16)} color={c.limeText} />
              </Row>
            </Press>
            <View style={{ gap: sc(8) }}>
              {items(mealIx).length === 0 ? (
                <Txt size={12.5} muted>
                  {b('mNoFood')}
                </Txt>
              ) : null}
              {items(mealIx).map((it) => {
                const f = food(it.id);
                if (!f) return null;
                const m = macros(f, it.qty);
                const by = stepFor(f);
                const change = (qty: number) => setItems(mealIx, items(mealIx).map((x) => (x.id === it.id ? { ...x, qty, alts: x.alts?.map((a) => (food(a.id) ? { ...a, qty: sameAs(f, qty, food(a.id)!) } : a)) } : x)));
                const dropAlt = (id: string) => setItems(mealIx, items(mealIx).map((x) => (x.id === it.id ? { ...x, alts: x.alts?.filter((a) => a.id !== id) } : x)));
                return (
                  <Card key={it.id} pad={12}>
                    <Row between gap={8}>
                      <FoodThumb id={f.id} size={44} />
                      <View style={{ flex: 1 }}>
                        <Txt w={700} size={13.5}>
                          {name(f)}
                        </Txt>
                        <Txt size={10.5} muted>
                          {n(round(m.kcal))} {b('kcal')} · {b('protein')} {n(round(m.protein))} · {b('carbs')} {n(round(m.carbs))} · {b('fat')} {n(round(m.fat))}
                        </Txt>
                      </View>
                      <Press onPress={() => setItems(mealIx, items(mealIx).filter((x) => x.id !== it.id))} accessibilityLabel={`${b('remove')} ${name(f)}`}>
                        <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel2 }}>
                          <Icon name="close" size={sc(12)} color={c.muted} />
                        </View>
                      </Press>
                    </Row>
                    <View style={{ marginTop: sc(10), alignItems: d.alignStart }}>
                      <Stepper wide label={name(f)} text={amount(f, it.qty)} onMinus={() => change(Math.max(by, it.qty - by))} onPlus={() => change(Math.min(f.unit === 'pc' ? 30 : 2000, it.qty + by))} />
                    </View>
                    {it.alts?.map((a) => {
                      const af = food(a.id);
                      if (!af) return null;
                      return (
                        <Row key={a.id} gap={8} style={{ marginTop: sc(8), paddingTop: sc(8), borderTopWidth: 1, borderTopColor: c.line }}>
                          <Txt size={11} w={800} color={c.limeText}>
                            {b('sOr')}
                          </Txt>
                          <FoodThumb id={af.id} size={32} />
                          <Txt w={700} size={12.5} style={{ flex: 1 }}>
                            {name(af)}
                          </Txt>
                          <Txt size={11} muted>
                            {amount(af, a.qty)}
                          </Txt>
                          <Press onPress={() => dropAlt(a.id)} accessibilityLabel={`${b('remove')} ${name(af)}`} hitSlop={8}>
                            <Icon name="close" size={sc(12)} color={c.muted} />
                          </Press>
                        </Row>
                      );
                    })}
                    {(it.alts?.length ?? 0) < MAX_ALTS ? (
                      <View style={{ marginTop: sc(8), alignItems: d.alignStart }}>
                        <Press
                          onPress={() => {
                            setCat(f.cat === 'mine' ? 'all' : f.cat);
                            setOwn(null);
                            setSwapFor(it.id);
                            setPicking(true);
                          }}
                          accessibilityLabel={`${b('sAdd')} ${name(f)}`}
                          hitSlop={6}
                        >
                          <Row gap={5}>
                            <Icon name="swap" size={sc(13)} color={c.limeText} />
                            <Txt size={11.5} w={700} color={c.limeText}>
                              {b('sAdd')}
                            </Txt>
                          </Row>
                        </Press>
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          </>
        ) : null}

        {onReview ? (
          <>
            {editing ? (
              <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8) }}>
                {(
                  [
                    [1, b('eMeals')],
                    [2, b('eTarget')],
                    [3, b('eKcal', { n: n(grouped(dayKcal)) })],
                  ] as const
                ).map(([st, label]) => (
                  <Pill key={st} icon="refresh" onPress={() => setStep(st)}>
                    {label}
                  </Pill>
                ))}
                {forClient ? null : (
                  <Pill icon="plus" onPress={() => router.push('/build/paste?kind=meals' as never)}>
                    {b('pTitleM')}
                  </Pill>
                )}
              </View>
            ) : null}
            {leftBar}
            <Txt size={12.5} w={700} color={Math.abs(left) <= 100 ? c.limeText : c.muted} style={{ lineHeight: sc(19) }}>
              {Math.abs(left) <= 100 ? b('mClose') : left > 0 ? b('mUnder', { n: n(grouped(left)) }) : b('mOverT', { n: n(grouped(-left)) })}
            </Txt>
            <View style={{ gap: sc(8) }}>
              {Array.from({ length: count }, (_, i) => {
                const t = sumItems(items(i));
                return (
                  <Card key={i} pad={12} onPress={() => setStep(4 + i)}>
                    <Row between>
                      <Txt w={800} size={14}>
                        {mealName(i)}
                        {hasSwaps(items(i)) ? (
                          <Txt size={11} w={700} color={c.limeText}>
                            {`  ${b('sHas')}`}
                          </Txt>
                        ) : null}
                      </Txt>
                      <Txt size={11} muted>
                        {n(grouped(t.kcal))} {b('kcal')} · {b('protein')} {n(round(t.protein))} {b('g')}
                      </Txt>
                    </Row>
                    <Txt size={11.5} muted style={{ marginTop: sc(6), lineHeight: sc(18) }}>
                      {items(i)
                        .map((it) => (food(it.id) ? [it, ...(it.alts ?? [])].filter((x) => food(x.id)).map((x) => `${amount(food(x.id)!, x.qty)} ${name(food(x.id)!)}`).join(` ${b('sOr')} `) : ''))
                        .filter(Boolean)
                        .join(' · ')}
                    </Txt>
                  </Card>
                );
              })}
            </View>
          </>
        ) : null}
      </StepPage>

      {picking && onMeal ? (
        <Sheet
          title={swapFor && food(swapFor) ? b('sPick', { x: name(food(swapFor)!) }) : `${b('mAddFood')} · ${mealName(mealIx)}`}
          onClose={() => {
            setPicking(false);
            setSwapFor(null);
          }}
        >
          {swapFor ? (
            <Txt size={12} muted>
              {b('sHint')}
            </Txt>
          ) : null}
          {own ? (
            <Card>
              <View style={{ gap: sc(10) }}>
                <Txt w={800} size={14}>
                  {b('mAddOwn')}
                </Txt>
                {own.serving ? (
                  <Txt size={11.5} muted>
                    {b('lblServing', { g: n(String(own.serving)) })}
                  </Txt>
                ) : null}
                <TextInput
                  value={own.name}
                  onChangeText={(v) => setOwn({ ...own, name: v })}
                  placeholder={b('mOwnName')}
                  placeholderTextColor={c.muted}
                  accessibilityLabel={b('mOwnName')}
                  style={{ color: c.fg, fontFamily: ar ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(12), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel2, textAlign: d.start }}
                />
                <Label>{b('mOwnPer')}</Label>
                {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                  <Row key={k} between>
                    <Txt w={700} size={13}>
                      {b(k)}
                    </Txt>
                    <NumField noButtons label={b(k)} value={own[k]} onChange={(v) => setOwn({ ...own, [k]: v })} min={0} max={k === 'kcal' ? 900 : 100} step={1} size={16} />
                  </Row>
                ))}
                <Row gap={8}>
                  <Btn small ghost title={b('back')} onPress={() => setOwn(null)} />
                  <Btn small stretch title={b('mOwnSave')} onPress={saveOwn} style={{ flex: 1 }} />
                </Row>
              </View>
            </Card>
          ) : (
            <Finder
              placeholder={b('mSearchFood')}
              find={findWithRecents}
              keyOf={(f) => f.id}
              row={foodRow}
              filter={(f) => (cat === 'all' ? true : f.cat === cat)}
              trailing={swapFor ? undefined : scanButton}
              joined
              page={6}
              pageKey={cat}
              before={
                <ChipRow scroll>
                  <Chip label={b('all')} on={cat === 'all'} onPress={() => setCat('all')} />
                  {myFoods.length ? <Chip label={b('cat_mine')} on={cat === 'mine'} onPress={() => setCat('mine')} /> : null}
                  {CATS.map((k) => (
                    <Chip key={k} label={b(`cat_${k}` as BuildKey)} on={cat === k} onPress={() => setCat(k)} />
                  ))}
                </ChipRow>
              }
            />
          )}
          {own || swapFor ? null : ownButton()}
        </Sheet>
      ) : null}
      {scanning && picking && onMeal ? <LabelScanner onRead={onLabel} onClose={() => setScanning(false)} /> : null}
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../../components/ErrorBoundary';
