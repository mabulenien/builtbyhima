import React, { useMemo, useState } from "react";
import { Share, TextInput, View } from "react-native";

import { FoodThumb, photoIdByName } from "../components/FoodThumb";
import { Icon } from "../components/Icon";
import { Screen } from "../components/Screen";
import { Label, Txt } from "../components/Txt";
import {
  Bar,
  Card,
  CheckDot,
  Divider,
  IconBtn,
  Press,
  Rise,
  Row,
  thud,
} from "../components/ui";
import { GroceryItem, GroupId, groupNames, weeklyGrocery } from "../data/grocery";
import { goBack } from "../data/nav";
import { useApp, useDir } from "../state/app";
import { useData } from "../state/data";
import { sc } from "../theme/scale";

/** grams in an amount like "780 g" / "1.2 kg" / "780 جم" (null when it is not a weight) */
function grams(a: string) {
  const m = a.match(/^(\d+(?:\.\d+)?)\s*(g|kg|جم|كجم)$/);
  return m ? parseFloat(m[1]) * (/k|ك/.test(m[2]) ? 1000 : 1) : null;
}
/** meals counted in an amount like "7 meals" / "7 وجبات" / "وجبتان" (null when it is not a meal count) */
function mealsIn(a: string) {
  if (a === "وجبة واحدة") return 1;
  if (a === "وجبتان") return 2;
  const m = a.match(/^(\d+)\s*(meals?|وجبات|وجبة)$/);
  return m ? parseInt(m[1], 10) : null;
}
const gramText = (g: number, ar: boolean) =>
  g >= 1000 ? `${Math.round(g / 100) / 10} ${ar ? "كجم" : "kg"}` : `${Math.round(g)} ${ar ? "جم" : "g"}`;
/** "for 7 meals": an item with no amount is something to have at home for that many meals */
const forMeals = (k: number, ar: boolean) =>
  ar ? (k === 1 ? "لوجبة واحدة" : k === 2 ? "لوجبتين" : k % 100 >= 3 && k % 100 <= 10 ? `لـ ${k} وجبات` : `لـ ${k} وجبة`) : `for ${k} ${k === 1 ? "meal" : "meals"}`;
// fruit eaten whole: one per meal, so it is a count ("× 7"), not "7 meals"
const COUNTED = /apple|banana|orange|pear|peach|kiwi|تفاح|موز|برتقال|كمثرى|خوخ|كيوي/i;
const RICE = /rice|basmati|أرز|رز/i;

/** The list as shown: every kind of rice as one line, whole fruit counted, other no-amount items "for N meals". */
function tidy(groups: { group: GroupId; items: GroceryItem[] }[], ar: boolean) {
  return groups.map((g) => {
    let items = g.items.map((it) => {
      const k = mealsIn(it.amount);
      if (k == null) return it;
      return { ...it, amount: COUNTED.test(it.key) || COUNTED.test(it.name) ? `× ${k}` : forMeals(k, ar) };
    });
    const rice = g.group === "carbs" ? items.filter((it) => RICE.test(it.key) || RICE.test(it.name)) : [];
    if (rice.length > 1) {
      const g0 = rice.reduce((a, it) => a + (grams(it.amount) ?? 0), 0);
      const merged: GroceryItem = {
        key: rice.map((it) => it.key).join("+"),
        name: ar ? "أرز (كل الأنواع في خطتك)" : "Rice (all kinds in your plan)",
        amount: g0 > 0 ? gramText(g0, ar) : rice[0].amount,
        group: g.group,
      };
      items = [merged, ...items.filter((it) => !rice.includes(it))];
    }
    return { ...g, items };
  });
}

/** Saturday that starts this week, as the key the ticks belong to. */
function weekKey() {
  const d = new Date();
  const back = (d.getDay() + 1) % 7; // Saturday = 0
  d.setDate(d.getDate() - back);
  return d.toDateString();
}

// Weekly grocery list: everything the meal plan needs for 7 days, added up and grouped,
// plus the person's own items. Ticks reset every Saturday.
export default function Grocery() {
  const { c, lang, grocery, set } = useApp();
  const { planMeals } = useData();
  const d = useDir();
  const ar = lang === "ar";
  const tr = (en: string, a: string) => (ar ? a : en);
  const [text, setText] = useState("");

  const wk = weekKey();
  const list =
    grocery.week === wk ? grocery : { week: wk, done: {}, mine: grocery.mine };
  const groups = useMemo(
    () => tidy(weeklyGrocery(planMeals.meals, lang), lang === "ar"),
    [planMeals.meals, lang],
  );
  const all = [
    ...groups.flatMap((g) => g.items.map((i) => i.key)),
    ...list.mine.map((m) => m.id),
  ];
  const bought = all.filter((k) => list.done[k]).length;

  const save = (patch: Partial<typeof list>) =>
    set({ grocery: { ...list, ...patch } });
  const toggle = (key: string) => {
    thud();
    save({ done: { ...list.done, [key]: !list.done[key] } });
  };
  const add = () => {
    const name = text.trim();
    if (!name) return;
    save({ mine: [...list.mine, { id: `mine-${Date.now()}`, name }] });
    setText("");
  };
  const remove = (id: string) => {
    const done = { ...list.done };
    delete done[id];
    save({ mine: list.mine.filter((m) => m.id !== id), done });
  };
  const share = () => {
    const lines = [tr("Grocery list for 7 days (amounts for the whole week)", "قائمة التسوق لمدة 7 أيام (الكميات لأسبوع كامل)"), ""];
    for (const g of groups) {
      lines.push(`${groupNames[g.group][lang]}:`);
      g.items.forEach((i) =>
        lines.push(`${list.done[i.key] ? "✓" : "•"} ${i.name} (${i.amount})`),
      );
      lines.push("");
    }
    if (list.mine.length) {
      lines.push(`${tr("My items", "أغراضي")}:`);
      list.mine.forEach((m) =>
        lines.push(`${list.done[m.id] ? "✓" : "•"} ${m.name}`),
      );
    }
    Share.share({ message: lines.join("\n") }).catch(() => {});
  };

  const row = (
    key: string,
    name: string,
    amount?: string,
    onRemove?: () => void,
    detail?: string,
  ) => {
    const done = !!list.done[key];
    return (
      <Press key={key} onPress={() => toggle(key)} haptic={false}>
        <Row style={{ paddingVertical: sc(10) }}>
          <CheckDot done={done} size={22} />
          {/* the food's photo when the name is one of ours (owner, Dec 21) */}
          {photoIdByName(name) ? <View style={{ opacity: done ? 0.5 : 1 }}><FoodThumb id={photoIdByName(name)} size={34} /></View> : null}
          <Txt
            w={600}
            size={14}
            muted={done}
            style={{
              flex: 1,
              textDecorationLine: done ? "line-through" : "none",
            }}
          >
            {name}
            {/* how the week's amount is made: per meal × meals a day × 7 days, and which meals */}
            {detail ? (
              <Txt size={11} muted>
                {"\n"}
                {detail}
              </Txt>
            ) : null}
          </Txt>
          {amount ? (
            <Txt size={12} muted latin>
              {amount}
            </Txt>
          ) : null}
          {onRemove ? (
            <Press onPress={onRemove} accessibilityLabel="remove">
              <Icon name="trash" size={sc(16)} color={c.muted} />
            </Press>
          ) : null}
        </Row>
      </Press>
    );
  };

  return (
    <Screen>
      <Row between>
        <IconBtn
          name="back"
          mirror
          onPress={goBack}
          label={tr("Back", "رجوع")}
        />
        <Txt v="display" size={17}>
          {tr("Grocery list", "قائمة التسوق")}
        </Txt>
        <IconBtn name="share" onPress={share} label={tr("Share", "مشاركة")} />
      </Row>

      <Rise i={0}>
        <Card highlight>
          <Row between>
            <View style={{ flex: 1, gap: sc(2) }}>
              <Label lime>{tr("FOR 7 DAYS", "لمدة 7 أيام")}</Label>
              <Txt v="num" size={28}>
                {bought}/{all.length}
              </Txt>
              <Txt size={12} muted>
                {tr(
                  "Amounts are for 7 days: every meal in your plan, added up for the whole week.",
                  "الكميات تكفي 7 أيام: كل وجبات خطتك مجموعة لأسبوع كامل.",
                )}
              </Txt>
            </View>
            <View
              style={{
                width: sc(52),
                height: sc(52),
                borderRadius: sc(18),
                backgroundColor: c.limeSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="cart" size={sc(24)} color={c.limeText} />
            </View>
          </Row>
          <View style={{ marginTop: sc(12) }}>
            <Bar value={all.length ? bought / all.length : 0} />
          </View>
        </Card>
      </Rise>

      <Rise i={1}>
        <Card>
          <Label>{tr("MY ITEMS", "أغراضي")}</Label>
          <Row style={{ marginTop: sc(8) }}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={add}
              returnKeyType="done"
              placeholder={tr(
                "Add an item",
                "أضف غرضًا",
              )}
              placeholderTextColor={c.muted}
              style={{
                flex: 1,
                minWidth: 0,
                fontFamily: ar ? "Cairo_600SemiBold" : "Inter_600SemiBold",
                fontSize: sc(14),
                color: c.fg,
                paddingVertical: sc(10),
                paddingHorizontal: sc(12),
                borderRadius: sc(12),
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: c.panel2,
                textAlign: d.start,
              }}
            />
            <Press onPress={add} accessibilityLabel={tr("Add", "أضف")}>
              <View
                style={{
                  width: sc(42),
                  height: sc(42),
                  borderRadius: sc(14),
                  backgroundColor: c.lime,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon
                  name="plus"
                  size={sc(18)}
                  color={c.onLime}
                  strokeWidth={2.4}
                />
              </View>
            </Press>
          </Row>
          {list.mine.map((m, i) => (
            <View key={m.id}>
              {i === 0 ? <View style={{ height: sc(4) }} /> : <Divider />}
              {row(m.id, m.name, undefined, () => remove(m.id))}
            </View>
          ))}
        </Card>
      </Rise>

      {groups.map((g, gi) => (
        <Rise i={2 + gi} key={g.group}>
          <Card>
            <Label>{groupNames[g.group][lang].toUpperCase()}</Label>
            <View style={{ marginTop: sc(4) }}>
              {g.items.map((it, i) => (
                <View key={it.key}>
                  {i > 0 ? <Divider /> : null}
                  {row(it.key, it.name, it.amount, undefined, it.detail)}
                </View>
              ))}
            </View>
          </Card>
        </Rise>
      ))}

      <Txt size={11} muted align="center">
        {tr(
          "Ticks clear every Saturday. Amounts are for one person.",
          "تُمسح العلامات كل يوم سبت. الكميات لشخص واحد.",
        )}
      </Txt>
    </Screen>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
