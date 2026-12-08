// "I ate something else": instead of the planned meal, the person picks what they really ate
// from the food list (search in Arabic or English), sets the amounts, and the day's calories
// and macros count that instead. Kept for today only, like a swap.
import React, { useMemo, useState } from 'react';
import { Modal, View } from 'react-native';

import { Finder, Sheet, Stepper } from './Build';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Btn, Card, Press, Row, success } from './ui';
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
  const d = useDir();
  const ar = lang === 'ar';
  const tr = (en: string, a: string) => (ar ? a : en);
  const [list, setList] = useState<Ate[]>(start);
  const [shownFor, setShownFor] = useState(false);
  // reset to what was saved each time it opens
  if (open && !shownFor) {
    setShownFor(true);
    setList(start);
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

          {list.length ? (
            <Card pad={12}>
              <View style={{ gap: sc(10) }}>
                {list.map((x) => {
                  const f = foodById(x.id, myFoods);
                  if (!f) return null;
                  const m = macros(f, x.qty);
                  return (
                    <Row key={x.id} between>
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
      </View>
    </Modal>
  );
}
