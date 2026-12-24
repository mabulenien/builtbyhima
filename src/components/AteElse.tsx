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
import { MealScanner } from './MealScanner';
import { type Scan, scanReady, scanTotals } from '../lib/mealScan';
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
  // a photo of the plate (eating out, no label): the AI's foods and grams land in the list, ready to fix
  const [snapping, setSnapping] = useState(false);
  const [snapNote, setSnapNote] = useState<{ text: string; range: string } | null>(null);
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
    setSnapNote(null);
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
  // the meal scan came back: foods from our list keep our checked numbers; anything else is added as the person's
  // own food with the AI's numbers per 100 g; hidden cooking oil becomes teaspoons of oil they can change
  const onSnap = (scan: Scan) => {
    setSnapping(false);
    const stamp = Date.now();
    const fresh: Food[] = [];
    const add: Ate[] = [];
    scan.items.forEach((it, i) => {
      if (it.grams <= 0) return;
      const ours = it.food_id ? foodById(it.food_id) : undefined;
      if (ours && ours.unit !== 'pc') return add.push({ id: ours.id, qty: Math.max(5, Math.round(it.grams / 5) * 5) });
      if (ours && it.pieces > 0) return add.push({ id: ours.id, qty: it.pieces });
      const f: Food = { id: `my-snap-${stamp}-${i}`, en: it.name_en, ar: it.name_ar || it.name_en, unit: 'g', serving: Math.round(it.grams), kcal: Math.round(it.kcal_100), protein: Math.round(it.protein_100 * 10) / 10, carbs: Math.round(it.carbs_100 * 10) / 10, fat: Math.round(it.fat_100 * 10) / 10, cat: 'mine', alt: `${it.name_en} ${it.name_ar}` };
      fresh.push(f);
      add.push({ id: f.id, qty: Math.max(5, Math.round(it.grams / 5) * 5) });
    });
    const oilTsp = Math.round(scan.added_fat_g / 4.5);
    if (oilTsp >= 1) add.push({ id: 'olive-oil', qty: oilTsp });
    if (fresh.length) set({ myFoods: [...fresh, ...myFoods] });
    setList((l) => {
      const keep = l.filter((x) => !add.some((y) => y.id === x.id));
      return [...keep, ...add];
    });
    const t = scanTotals(scan);
    const tip = ar ? scan.retake_tip_ar : scan.retake_tip_en;
    const why = ar ? scan.notes_ar : scan.notes_en;
    setSnapNote({
      text: [why, tip].filter(Boolean).join(' '),
      range: ar ? `التقدير بين ${n(String(Math.round(t.low / 10) * 10))} و${n(String(Math.round(t.high / 10) * 10))} سعرة` : `Likely between ${Math.round(t.low / 10) * 10} and ${Math.round(t.high / 10) * 10} kcal`,
    });
    showToast(tr('Check the foods and amounts, and fix anything that looks off.', 'راجع الأطعمة والكميات، وعدّل أي شيء لا يبدو صحيحاً.'));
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

          {snapNote && list.length ? (
            <Card pad={12}>
              <View style={{ gap: sc(4) }}>
                <Row gap={6}>
                  <Icon name="spark" size={sc(14)} color={c.limeText} />
                  <Txt w={800} size={12.5} color={c.limeText}>
                    {snapNote.range}
                  </Txt>
                </Row>
                {snapNote.text ? (
                  <Txt size={11.5} muted>
                    {snapNote.text}
                  </Txt>
                ) : null}
                <Txt size={11} muted>
                  {tr('A photo can’t see hidden oil or what’s under the top layer. A kitchen scale is still the most exact.', 'الصورة لا ترى الزيت المخفي ولا ما تحت الطبقة العليا. يبقى ميزان المطبخ هو الأدق.')}
                </Txt>
              </View>
            </Card>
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
            <>
            {/* shown only on the App Store build that carries the on-phone engines (see lib/mealScan.ts) */}
            {scanReady() ? (
            <Card pad={12} dashed onPress={() => setSnapping(true)}>
              <Row gap={10}>
                <Icon name="cam" size={sc(20)} color={c.limeText} />
                <View style={{ flex: 1 }}>
                  <Txt w={800} size={13.5} color={c.limeText}>
                    {tr('Snap your plate', 'صوّر طبقك')}
                  </Txt>
                  <Txt size={11} muted>
                    {tr('Eating out? One photo and BBH AI estimates the grams, calories and macros.', 'تأكل خارج البيت؟ صورة واحدة ويقدّر BBH AI الجرامات والسعرات والماكروز.')}
                  </Txt>
                </View>
              </Row>
            </Card>
            ) : null}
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
            </>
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
        {snapping ? <MealScanner onDone={onSnap} onClose={() => setSnapping(false)} /> : null}
      </View>
    </Modal>
  );
}
