// "I ate something else": instead of the planned meal, the person picks what they really ate
// from the food list (search in Arabic or English), sets the amounts, and the day's calories
// and macros count that instead. Kept for today only, like a swap.
import React, { useMemo, useState } from 'react';
import { Modal, TextInput, View } from 'react-native';

import { Finder, Sheet, Stepper } from './Build';
import { FoodThumb } from './FoodThumb';
import { Icon } from './Icon';
import { NumField } from './NumField';
import { LabelScanner } from './LabelScanner';
import type { LabelRead } from '../lib/labelParse';
import { Label, Txt } from './Txt';
import { Btn, Card, Press, Row, success } from './ui';
import { useB } from '../i18n/build';
import { type Food, amountText, foodById, foodFinder, macros, stepFor } from '../data/foods';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

export type Ate = { id: string; qty: number };

/** Calories and macros of what was eaten (rounded like the plan's meals). */
export function ateTotals(list: Ate[], mine: Food[]) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const x of list) {
    const f = foodById(x.id, mine);
    if (!f) continue;
    const m = macros(f, x.qty);
    t.kcal += m.kcal;
    t.protein += m.protein;
    t.carbs += m.carbs;
    t.fat += m.fat;
  }
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

export function ateLines(list: Ate[], mine: Food[], lang: 'en' | 'ar') {
  return list
    .map((x) => {
      const f = foodById(x.id, mine);
      return f ? `${lang === 'ar' ? f.ar : f.en} (${amountText(f, x.qty, lang)})` : '';
    })
    .filter(Boolean);
}

export function AteElseSheet({ open, title, start, onClose, onSave, onClear }: { open: boolean; title: string; start: Ate[]; onClose: () => void; onSave: (list: Ate[]) => void; onClear: () => void }) {
  const { c, lang, n, myFoods, recentFoods, set } = useApp();
  // shown inside the sheet: the app's toast sits behind this full-screen sheet
  const [note, setNote] = useState('');
  const showToast = (m: string) => setNote(m);
  const b = useB();
  // a packaged food that isn't in our list: scan its Nutrition Facts, or type its numbers once
  const [scanning, setScanning] = useState(false);
  const [own, setOwn] = useState<{ name: string; kcal: number; protein: number; carbs: number; fat: number; code?: string; grams?: number; serving?: number | null } | null>(null);
  const d = useDir();
  const ar = lang === 'ar';
  const tr = (en: string, a: string) => (ar ? a : en);
  const [list, setList] = useState<Ate[]>(start);
  const [shownFor, setShownFor] = useState(false);
  // reset to what was saved each time it opens
  if (open && !shownFor) {
    setShownFor(true);
    setList(start);
    setNote('');
    setOwn(null);
  } else if (!open && shownFor) setShownFor(false);

  const find = useMemo(() => {
    const f = foodFinder(myFoods, lang);
    return (q: string) => {
      if (q.trim()) return f(q, 40);
      const recent = recentFoods.map((id) => foodById(id, myFoods)).filter(Boolean) as Food[];
      const rest = f('', 60).filter((x) => !recentFoods.includes(x.id));
      return [...recent, ...rest];
    };
  }, [myFoods, recentFoods, lang]);

  const name = (f: Food) => (ar ? f.ar : f.en);
  const add = (f: Food) => {
    if (list.some((x) => x.id === f.id)) return;
    setList([...list, { id: f.id, qty: f.serving }]);
  };
  const change = (id: string, dir: 1 | -1) =>
    setList(list.map((x) => (x.id === id ? { ...x, qty: Math.max(0, x.qty + dir * stepFor(foodById(id, myFoods)!)) } : x)).filter((x) => x.qty > 0));
  const tot = ateTotals(list, myFoods);

  const addNew = (f: Food, fresh: boolean, qty = f.serving) => {
    set({ myFoods: fresh ? [f, ...myFoods.filter((x) => x.id !== f.id)] : myFoods, recentFoods: [f.id, ...recentFoods.filter((x) => x !== f.id)].slice(0, 12) });
    setList((l) => (l.some((x) => x.id === f.id) ? l.map((x) => (x.id === f.id ? { ...x, qty } : x)) : [...l, { id: f.id, qty }]));
  };
  // the label was read: the numbers per 100 g are filled in, he checks them and says how much he ate
  const onLabel = (r: LabelRead | null) => {
    setScanning(false);
    if (!r) {
      setOwn({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 100 });
      return showToast(b('lblFail'));
    }
    setOwn({ name: '', ...r.per100, grams: r.serving ?? 100, serving: r.serving });
    showToast(b('lblRead'));
  };
  const saveOwn = () => {
    if (!own || !own.name.trim() || !own.kcal) return showToast(b('mOwnNeed'));
    const grams = own.grams && own.grams > 0 ? own.grams : 100;
    const f: Food = { id: `my-${Date.now()}`, en: own.name.trim(), ar: own.name.trim(), unit: 'g', serving: own.serving ?? 100, kcal: own.kcal, protein: own.protein, carbs: own.carbs, fat: own.fat, cat: 'mine', alt: '' };
    addNew(f, true, grams);
    setOwn(null);
    success();
  };

  const save = () => {
    if (!list.length) return;
    set({ recentFoods: [...list.map((x) => x.id), ...recentFoods.filter((id) => !list.some((x) => x.id === id))].slice(0, 12) });
    success();
    onSave(list);
  };

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {/* "Done" keeps what was picked (saves it); with nothing picked it just closes */}
        <Sheet title={title} onClose={list.length ? save : onClose}>
          <Txt size={12} muted>
            {tr('Pick what you really ate. Today counts it instead of the planned meal.', 'اختر ما تناولته فعلاً، وسيُحسب اليوم بدلاً من الوجبة المخطّطة.')}
          </Txt>
          {note ? (
            <Txt size={12} w={700} color={c.limeText}>
              {note}
            </Txt>
          ) : null}

          {list.length ? (
            <Card pad={12}>
              <View style={{ gap: sc(10) }}>
                {list.map((x) => {
                  const f = foodById(x.id, myFoods);
                  if (!f) return null;
                  const m = macros(f, x.qty);
                  return (
                    <Row key={x.id} between gap={8}>
                      <FoodThumb id={f.id} size={36} />
                      <View style={{ flex: 1 }}>
                        <Txt w={700} size={13}>
                          {name(f)}
                        </Txt>
                        <Txt size={11} muted>
                          {n(String(Math.round(m.kcal)))} {tr('kcal', 'سعرة')}
                        </Txt>
                      </View>
                      <Stepper text={amountText(f, x.qty, lang, (v) => n(String(v)))} label={name(f)} onMinus={() => change(x.id, -1)} onPlus={() => change(x.id, 1)} wide />
                    </Row>
                  );
                })}
                <View style={{ height: 1, backgroundColor: c.line }} />
                <Txt w={800} size={13} latin={!ar} color={c.limeText}>
                  {ar
                    ? `${tot.kcal} سعرة · بروتين ${tot.protein} جم · نشويات ${tot.carbs} جم · دهون ${tot.fat} جم`
                    : `${tot.kcal} kcal · P ${tot.protein}g · C ${tot.carbs}g · F ${tot.fat}g`}
                </Txt>
                <Btn title={tr('Save what I ate', 'احفظ ما تناولته')} onPress={save} />
              </View>
            </Card>
          ) : null}

          {start.length ? (
            <Press onPress={onClear}>
              <Txt size={12} w={700} muted align="center" style={{ textDecorationLine: 'underline' }}>
                {tr('Back to the planned meal', 'العودة إلى الوجبة المخطّطة')}
              </Txt>
            </Press>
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
                <Row between>
                  <Txt w={700} size={13}>
                    {b('lblAte')}
                  </Txt>
                  <NumField noButtons label={b('lblAte')} value={own.grams ?? 100} onChange={(v) => setOwn({ ...own, grams: v })} min={1} max={2000} step={5} size={16} />
                </Row>
                <Row gap={8}>
                  <Btn small ghost title={b('back')} onPress={() => setOwn(null)} />
                  <Btn small stretch title={b('mOwnSave')} onPress={saveOwn} style={{ flex: 1 }} />
                </Row>
              </View>
            </Card>
          ) : (
            <Row gap={8}>
              <Card pad={12} dashed onPress={() => setScanning(true)} style={{ flex: 1 }}>
                <Row gap={8}>
                  <Icon name="scan" size={sc(16)} color={c.limeText} />
                  <Txt w={800} size={13} color={c.limeText}>
                    {tr('Scan label', 'امسح الملصق')}
                  </Txt>
                </Row>
              </Card>
              <Card pad={12} dashed onPress={() => setOwn({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0 })} style={{ flex: 1 }}>
                <Row gap={8}>
                  <Icon name="plus" size={sc(16)} color={c.limeText} />
                  <Txt w={800} size={13} color={c.limeText}>
                    {tr('Type it in', 'أدخله يدوياً')}
                  </Txt>
                </Row>
              </Card>
            </Row>
          )}

          <Finder
            placeholder={tr('Search food (e.g. rice, eggs, koshari)', 'ابحث عن طعام (مثل: أرز، بيض، كشري)')}
            find={find}
            keyOf={(f) => f.id}
            joined
            page={8}
            row={(f) => {
              const on = list.some((x) => x.id === f.id);
              const m = macros(f, f.serving);
              return (
                <Press onPress={() => add(f)} accessibilityLabel={name(f)}>
                  <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(10), paddingHorizontal: sc(14) }}>
                    <FoodThumb id={f.id} size={42} box />
                    <View style={{ flex: 1 }}>
                      <Txt w={700} size={13.5}>
                        {name(f)}
                      </Txt>
                      <Txt size={11} muted>
                        {amountText(f, f.serving, lang, (v) => n(String(v)))} · {n(String(Math.round(m.kcal)))} {tr('kcal', 'سعرة')}
                      </Txt>
                    </View>
                    <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.lime : c.panel2 }}>
                      <Icon name={on ? 'check' : 'plus'} size={sc(14)} color={on ? c.onLime : c.fg} />
                    </View>
                  </View>
                </Press>
              );
            }}
          />
        </Sheet>
        {scanning ? <LabelScanner onRead={onLabel} onClose={() => setScanning(false)} /> : null}
      </View>
    </Modal>
  );
}
