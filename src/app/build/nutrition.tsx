import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '../../data/nav';
import React, { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Chip, ChipRow, Choices, Finder, Sheet, StepPage, Stepper } from '../../components/Build';
import { Icon } from '../../components/Icon';
import { Scanner } from '../../components/Scanner';
import { NumField } from '../../components/NumField';
import { Label, Txt } from '../../components/Txt';
import { Bar, Btn, Card, Press, Row, success } from '../../components/ui';
import { foodIdFor, lookup } from '../../data/barcode';
import { macrosFor, needs, type Pace, type Target } from '../../data/calories';
import { type Food, type FoodCat, amountText, foodById, foodFinder, macros, stepFor } from '../../data/foods';
import { grouped, type Meal } from '../../data/sample';
import { type BuildKey, useB } from '../../i18n/build';
import { useApp, useDir } from '../../state/app';
import { editTarget, useCoach } from '../../state/coach';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

// "Coach yourself" · build my meals. How many meals -> target -> calories (suggested, can be changed)
// -> each meal in turn, picking foods and amounts -> review.

type Item = { id: string; qty: number };
const CATS: FoodCat[] = ['protein', 'carbs', 'fats', 'dairy', 'fruit', 'veg', 'dishes', 'snacks', 'drinks'];
const round = (v: number) => Math.round(v);

export default function BuildNutrition() {
  const app = useApp();
  const { c, lang, n, showToast, coached, myFoods, recentFoods } = app;
  const b = useB();
  const d = useDir();
  const data = useData();
  const coach = useCoach();
  const ar = lang === 'ar';
  // the coach opened this for one of his clients: use that client's numbers and save it to them
  const { client } = useLocalSearchParams<{ client?: string }>();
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
  const savedMeals = saved?.meals.every((m) => Array.isArray(m.foods)) ? saved.meals : null;

  const [count, setCount] = useState(savedMeals?.length ?? 4);
  const [target, setTarget] = useState<Target>(goal === 'fat' ? 'lose' : goal === 'muscle' ? 'gain' : 'keep');
  const [pace, setPace] = useState<Pace>('normal');
  const [age, setAge] = useState(forClient ? 30 : app.age || 25);
  const [weight, setWeight] = useState(forClient ? (forClient.row.last_weight ?? forClient.row.start_weight_kg ?? 80) : app.weight);
  const [height, setHeight] = useState(forClient ? (forClient.row.height_cm ?? 170) : app.height);
  const [trainDays, setTrainDays] = useState(() => (forClient ? (forClient.days ?? []) : data.planDays).filter((x) => !x.rest).length || 4);
  const [kcal, setKcal] = useState<number | null>(savedMeals && saved ? saved.kcal : null);
  const [meals, setMeals] = useState<Item[][]>(() => savedMeals?.map((m) => m.foods ?? []) ?? []);
  const [step, setStep] = useState(1);
  const [picking, setPicking] = useState(false);
  const [cat, setCat] = useState<FoodCat | 'all'>('all');
  const [own, setOwn] = useState<{ name: string; kcal: number; protein: number; carbs: number; fat: number; code?: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [looking, setLooking] = useState(false);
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
  const mealName = (i: number) => (i === 0 ? b('mBreakfast') : b('mMeal', { n: n(i + 1) }));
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
      const its = items(i).filter((it) => food(it.id));
      const t = sumItems(its);
      const line = (l: 'en' | 'ar') => its.map((it) => `${amountText(food(it.id)!, it.qty, l)} ${l === 'ar' ? food(it.id)!.ar : food(it.id)!.en}`).join(' · ');
      return {
        id: `m${i + 1}`,
        time: String(i + 1),
        en: i === 0 ? 'Breakfast' : `Meal ${i + 1}`,
        ar: i === 0 ? 'الفطور' : `الوجبة ${i + 1}`,
        kcal: round(t.kcal),
        protein: round(t.protein),
        carbs: round(t.carbs),
        fat: round(t.fat),
        itemsEn: line('en'),
        itemsAr: line('ar'),
        foods: its,
      };
    });
    return { kcal: dayKcal, protein: goalMacros.protein, carbs: goalMacros.carbs, fat: goalMacros.fat, water: app.waterGoal || 3000, meals: list };
  };

  const back = () => (step > 1 ? setStep(step - 1) : goBack());
  const next = async () => {
    if (onMeal && items(mealIx).length === 0) return showToast(b('mNeedFood', { meal: mealName(mealIx) }));
    if (step < TOTAL) {
      if (step === 2 && !forClient) app.set({ age, weight, height });
      return setStep(step + 1);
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
      <Row gap={14} style={{ marginTop: sc(10) }}>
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

  const foodRow = (f: Food) => {
    const on = items(mealIx).some((x) => x.id === f.id);
    const m = macros(f, f.serving);
    return (
      <Press onPress={() => addFood(f)} accessibilityLabel={name(f)}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10), paddingHorizontal: sc(14) }}>
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13.5}>
              {name(f)}
            </Txt>
            <Txt size={11} muted>
              {amount(f, f.serving)} · {n(round(m.kcal))} {b('kcal')} · {b('protein')} {n(round(m.protein))} {b('g')}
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
    const f: Food = { id: own.code ? foodIdFor(own.code) : `my-${Date.now()}`, en: own.name.trim(), ar: own.name.trim(), unit: 'g', serving: 100, kcal: own.kcal, protein: own.protein, carbs: own.carbs, fat: own.fat, cat: 'mine', alt: '' };
    app.set({ myFoods: [f, ...myFoods], recentFoods: [f.id, ...recentFoods].slice(0, 12) });
    setItems(mealIx, [...items(mealIx), { id: f.id, qty: 100 }]);
    setOwn(null);
    success();
  };
  // a scanned barcode: use the saved food, or look it up, or open the form to type it once
  const onCode = async (code: string) => {
    const id = foodIdFor(code);
    const add = (f: Food, fresh: boolean) => {
      app.set({ myFoods: fresh ? [f, ...myFoods] : myFoods, recentFoods: [f.id, ...recentFoods.filter((x) => x !== f.id)].slice(0, 12) });
      if (!items(mealIx).some((x) => x.id === f.id)) setItems(mealIx, [...items(mealIx), { id: f.id, qty: f.serving }]);
      setScanning(false);
      showToast(b('scanAdded', { name: ar ? f.ar : f.en }));
    };
    const saved = myFoods.find((f) => f.id === id);
    if (saved) return add(saved, false);
    setLooking(true);
    const res = await lookup(code);
    setLooking(false);
    if (res.state === 'offline') return showToast(b('scanOffline'));
    if (res.state === 'found' && res.food.kcal > 0) {
      const s = res.food;
      return add({ id, en: s.name, ar: s.nameAr, unit: s.unit, serving: s.serving, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, cat: 'mine', alt: code }, true);
    }
    // not in the database (or no numbers there): he types them once and the barcode is remembered
    setScanning(false);
    setOwn({ name: res.state === 'found' ? (ar ? res.food.nameAr : res.food.name) : '', kcal: 0, protein: 0, carbs: 0, fat: 0, code });
    showToast(b(res.state === 'found' ? 'scanNoNumbers' : 'scanMissing'));
  };
  const scanButton = (
    <Press onPress={() => setScanning(true)} accessibilityLabel={b('scanBtn')}>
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
      <StepPage title={forClient ? forClient.row.full_name.split(' ')[0] || b('mTitle') : b('mTitle')} step={step} total={TOTAL} question={question} hint={hint} onBack={back} onNext={next} nextLabel={onReview ? b('save') : undefined} busy={saving}>
        {step === 1 ? <Choices value={count} onChange={setCount} options={[2, 3, 4, 5, 6].map((v) => ({ value: v, label: n(v) }))} /> : null}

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
            {leftBar}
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
                const change = (qty: number) => setItems(mealIx, items(mealIx).map((x) => (x.id === it.id ? { ...x, qty } : x)));
                return (
                  <Card key={it.id} pad={12}>
                    <Row between gap={8}>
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
                  </Card>
                );
              })}
              <Card
                pad={12}
                dashed
                onPress={() => {
                  setCat('all');
                  setOwn(null);
                  setPicking(true);
                }}
              >
                <Row gap={10}>
                  <Icon name="plus" size={sc(16)} color={c.limeText} />
                  <Txt w={800} size={13.5} color={c.limeText}>
                    {b('mAddFood')}
                  </Txt>
                </Row>
              </Card>
            </View>
          </>
        ) : null}

        {onReview ? (
          <>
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
                      </Txt>
                      <Txt size={11} muted>
                        {n(grouped(t.kcal))} {b('kcal')} · {b('protein')} {n(round(t.protein))} {b('g')}
                      </Txt>
                    </Row>
                    <Txt size={11.5} muted style={{ marginTop: sc(6), lineHeight: sc(18) }}>
                      {items(i)
                        .map((it) => (food(it.id) ? `${amount(food(it.id)!, it.qty)} ${name(food(it.id)!)}` : ''))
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
        <Sheet title={`${b('mAddFood')} · ${mealName(mealIx)}`} onClose={() => setPicking(false)}>
          {own ? (
            <Card>
              <View style={{ gap: sc(10) }}>
                <Txt w={800} size={14}>
                  {b('mAddOwn')}
                </Txt>
                {own.code ? (
                  <Txt size={11.5} muted>
                    {b('scanRemember', { code: own.code })}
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
              trailing={scanButton}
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
          {own ? null : ownButton()}
        </Sheet>
      ) : null}
      {scanning && picking && onMeal ? <Scanner busy={looking} onCode={onCode} onClose={() => setScanning(false)} /> : null}
    </View>
  );
}
