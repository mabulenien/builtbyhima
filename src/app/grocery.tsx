import React, { useMemo, useState } from "react";
import { Share, TextInput, View } from "react-native";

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
import { groupNames, weeklyGrocery } from "../data/grocery";
import { goBack } from "../data/nav";
import { useApp, useDir } from "../state/app";
import { useData } from "../state/data";
import { sc } from "../theme/scale";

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
    () => weeklyGrocery(planMeals.meals, lang),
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
    const lines = [tr("Grocery list for the week", "قائمة التسوق للأسبوع"), ""];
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
  ) => {
    const done = !!list.done[key];
    return (
      <Press key={key} onPress={() => toggle(key)} haptic={false}>
        <Row style={{ paddingVertical: sc(10) }}>
          <CheckDot done={done} size={22} />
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
              <Label lime>{tr("THIS WEEK", "هذا الأسبوع")}</Label>
              <Txt v="num" size={28}>
                {bought}/{all.length}
              </Txt>
              <Txt size={12} muted>
                {tr(
                  "Everything your meal plan needs for 7 days.",
                  "كل ما تحتاجه خطة وجباتك لمدة 7 أيام.",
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
                "Add something, e.g. coffee",
                "أضف شيئاً، مثلاً قهوة",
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
                  {row(it.key, it.name, it.amount)}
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
