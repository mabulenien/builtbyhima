import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Image, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AteElseSheet, ateLines, ateTotals } from "../../components/AteElse";
import { BuildEntry } from "../../components/Build";
import { FoodThumb } from "../../components/FoodThumb";
import { Icon } from "../../components/Icon";
import { PlanWaiting } from "../../components/PlanWaiting";
import { Screen } from "../../components/Screen";
import { Spot } from "../../components/Tour";
import { Label, Txt } from "../../components/Txt";
import {
  Bar,
  Btn,
  Card,
  CheckDot,
  Pill,
  Press,
  Rise,
  Ring,
  Row,
  tap,
  thud,
} from "../../components/ui";
import { amountText, foodById } from "../../data/foods";
import { choicesOf, comboCount, hasSwaps, indexOf, type MealItem, picksOf } from "../../data/foodSwap";
import { alternatives, grouped, ramadanNames, type MealDish } from "../../data/sample";
import { useApp, useDir } from "../../state/app";
import { useData } from "../../state/data";
import { cutDish, PICKS } from "../../data/makeup";
import { foodOfLine } from "../../data/planText";
import { sc } from "../../theme/scale";
import { previewBlocked } from '../../state/preview';

type Dish = MealDish;

// 06 · Food: calories and macros, today's meals as cards (swap to another dish of the plan),
// Ramadan mode, snap a meal, weekly grocery list.
export default function Food() {
  const {
    c,
    t,
    n,
    lang,
    mealsDone,
    mealSwap,
    set,
    ramadan,
    ramadanMonth,
    setFasting,
    showToast,
    coached,
    snaps,
    mealAte = {},
    myFoods,
  } = useApp();
  const { meals: todayPlan, planMeals, mealsWaiting, makeUp } = useData();
  const carbCut = (todayPlan as { carbCut?: number }).carbCut ?? 0;
  const ar = lang === "ar";
  const tr = (en: string, a: string) => (ar ? a : en);
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [ateFor, setAteFor] = useState<string | null>(null);

  // today's meals with the person's swaps applied
  const meals = useMemo(
    () =>
      todayPlan.meals.map((m) => {
        const alts0 = alternatives(planMeals.meals.find((r) => r.id === m.id));
        // a carbs make-up today: a swapped dish is cut the same way as the plan's
        const alts = carbCut ? alts0.map((x) => cutDish(x, carbCut)) : alts0;
        const pick = mealSwap[m.id];
        const ate = mealAte[m.id];
        const other = ate?.length
          ? (() => {
              return {
                ...ateTotals(ate, myFoods),
                en: "Something else",
                ar: "وجبة أخرى",
                itemsEn: ateLines(ate, myFoods, "en").join(" · "),
                itemsAr: ateLines(ate, myFoods, "ar").join(" · "),
              };
            })()
          : null;
        return {
          ...m,
          ...(pick != null && alts[pick] ? alts[pick] : {}),
          ...(other ?? {}),
          alts,
          other: !!other,
          swapped: !other && pick != null && !!alts[pick] && alts[pick].en !== m.en,
        };
      }),
    [todayPlan.meals, planMeals.meals, mealSwap, mealAte, myFoods, lang, carbCut],
  );
  const target = {
    kcal: todayPlan.kcal,
    protein: todayPlan.protein,
    carbs: todayPlan.carbs,
    fat: todayPlan.fat,
  };
  const eaten = meals.filter((m) => mealsDone[m.id]);
  const sum = (k: "kcal" | "protein" | "carbs" | "fat") =>
    eaten.reduce((a, m) => a + m[k], 0);
  // the plan's meals are rounded one by one, so eating exactly the plan can add up a little above the
  // target: within 3% (at least 30 kcal) that is "on plan", never "over"
  const eatenKcal = Math.round(sum("kcal"));
  const slack = Math.max(30, Math.round(target.kcal * 0.03));
  const over = eatenKcal - target.kcal > slack ? eatenKcal - target.kcal : 0;
  const left = Math.max(0, Math.round(target.kcal - eatenKcal));
  const names = ramadan ? ramadanNames(meals.length, ar, ramadanMonth) : null;

  const toggle = (id: string) => {
    thud();
    set({ mealsDone: { ...mealsDone, [id]: !mealsDone[id] } });
  };

  const snap = async () => {
    // looking around before paying: no camera, the plans page
    if (previewBlocked()) return;
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 0.6,
    };
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      const res = perm.granted
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      const now = new Date();
      set({
        snaps: [
          ...snaps,
          {
            id: `s${Date.now()}`,
            uri: res.assets[0].uri,
            at: `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`,
          },
        ],
      });
      showToast(tr("Meal photo saved for today", "حُفظت صورة الوجبة لليوم"));
    } catch {
      const res = await ImagePicker.launchImageLibraryAsync(opts).catch(
        () => null,
      );
      if (res && !res.canceled && res.assets[0])
        set({
          snaps: [
            ...snaps,
            { id: `s${Date.now()}`, uri: res.assets[0].uri, at: "" },
          ],
        });
    }
  };

  const swapMeal = meals.find((m) => m.id === swapFor);
  // a meal the person built with swaps ("chicken, or fish"): each food is chosen on its own
  const builtFoods = planMeals.meals.find((r) => r.id === swapFor)?.foods;
  const swapFoods = builtFoods && hasSwaps(builtFoods) && swapMeal?.alts.length === comboCount(builtFoods) ? builtFoods : undefined;

  if (mealsWaiting)
    return (
      <Screen tabs>
        <Rise i={0}>
          <Txt v="display" size={26}>
            {t("food.title")}
          </Txt>
        </Rise>
        <Rise i={1}>
          <PlanWaiting kind="meals" />
        </Rise>
      </Screen>
    );
  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Txt v="display" size={26}>
            {t("food.title")}
          </Txt>
          <Spot id="food.grocery">
            <Pill
              big
              icon="cart"
              onPress={() => router.push("/grocery" as never)}
            >
              {t("food.grocery")}
            </Pill>
          </Spot>
        </Row>
      </Rise>

      {/* "Make it up": today's meals and targets below are already cut */}
      {makeUp && !makeUp.done && makeUp.pick === "carbs" ? (
        <Rise i={1}>
          <Card pad={12} border={c.limeText}>
            <Row gap={10}>
              <View style={{ width: sc(34), height: sc(34), borderRadius: sc(17), backgroundColor: c.limeSoft, alignItems: "center", justifyContent: "center" }}>
                <Icon name={PICKS.carbs.icon} size={sc(16)} color={c.limeText} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={800} size={13}>
                  {PICKS.carbs.today[lang]}
                </Txt>
                <Txt size={11} muted style={{ lineHeight: sc(16) }}>
                  {PICKS.carbs.todayD[lang]}
                </Txt>
              </View>
            </Row>
          </Card>
        </Rise>
      ) : null}

      {coached ? null : (
        <Rise i={1}>
          <BuildEntry kind="meals" />
        </Rise>
      )}

      <Rise i={1}>
        <Card>
          <Row between>
            <View>
              <Label>{t(over ? "food.over" : "food.left")}</Label>
              <Txt v="num" size={30} color={over ? c.orange : undefined}>
                {n(grouped(over || left))}
              </Txt>
              <Txt size={11} muted>
                {t("food.of", { n: grouped(target.kcal) })}
              </Txt>
            </View>
            <Ring
              size={sc(70)}
              stroke={sc(8)}
              value={target.kcal ? sum("kcal") / target.kcal : 0}
            />
          </Row>
          <Row gap={10} style={{ marginTop: sc(10) }}>
            <Macro
              label={t("food.protein")}
              grams={sum("protein")}
              target={target.protein}
            />
            <Macro
              label={t("food.carbs")}
              grams={sum("carbs")}
              target={target.carbs}
              color={c.orange}
            />
            <Macro
              label={t("food.fat")}
              grams={sum("fat")}
              target={target.fat}
              color={c.blue}
            />
          </Row>
        </Card>
      </Rise>

      {ramadan ? (
        <Rise i={2}>
          <Card highlight>
            <Row>
              <View
                style={{
                  width: sc(40),
                  height: sc(40),
                  borderRadius: sc(14),
                  backgroundColor: c.limeSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="moon" size={sc(20)} color={c.limeText} />
              </View>
              <View style={{ flex: 1, gap: sc(2) }}>
                <Txt w={800} size={14}>
                  {t(ramadanMonth ? "food.ramadanOn" : "food.fastingOn")}
                </Txt>
                <Txt size={12} muted>
                  {ramadanMonth
                    ? tr(
                        "Same calories and protein in 3 meals: Iftar, After Taraweeh, and Suhoor (your first and last meals together). Break the fast with water and dates, drink 2–3 L before Suhoor, and train 60–90 min before Iftar or after Taraweeh.",
                        "نفس السعرات والبروتين في 3 وجبات: الإفطار، ثم بعد التراويح، ثم السحور (وجبتك الأولى والأخيرة معاً). أفطِر على ماء وتمر، واشرب 2–3 لتر قبل السحور، وتمرّن قبل الإفطار بساعة أو ساعة ونصف أو بعد التراويح.",
                      )
                    : tr(
                        "Same calories and protein in 3 meals: Iftar, an evening meal, and Suhoor (your first and last meals together). Break the fast with water and dates, drink 2–3 L before Suhoor, and train 60–90 min before Iftar or in the evening.",
                        "نفس السعرات والبروتين في 3 وجبات: الإفطار، ثم وجبة المساء، ثم السحور (وجبتك الأولى والأخيرة معاً). أفطِر على ماء وتمر، واشرب 2–3 لتر قبل السحور، وتمرّن قبل الإفطار بساعة أو ساعة ونصف أو في المساء.",
                      )}
                </Txt>
              </View>
            </Row>
          </Card>
        </Rise>
      ) : null}

      <Rise i={2}>
        <Row between style={{ marginTop: sc(4) }}>
          <Label>{tr("TODAY'S MEALS", "وجبات اليوم")}</Label>
          <Txt size={11} muted>
            {tr(
              `${eaten.length} of ${meals.length} eaten`,
              `${eaten.length} من ${meals.length}`,
            )}
          </Txt>
        </Row>
      </Rise>

      {meals.map((m, i) => (
        <Rise i={3 + i} key={m.id}>
          <Spot id={i === 0 ? "food.meal" : `food.meal${i}`}>
          <MealCard
            label={names ? names[i] : tr(`Meal ${m.time}`, `الوجبة ${m.time}`)}
            num={String(i + 1)}
            dish={m}
            done={!!mealsDone[m.id]}
            swapped={m.swapped}
            other={m.other}
            canSwap={m.alts.length > 0}
            onToggle={() => toggle(m.id)}
            onSwap={() => setSwapFor(m.id)}
            onOther={() => setAteFor(m.id)}
          />
          </Spot>
        </Rise>
      ))}

      {meals.every((m) => m.alts.length === 0) ? (
        <Rise i={8}>
          <Card dashed>
            <Row>
              <Icon name="swap" size={sc(18)} color={c.limeText} />
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {t("food.swapQ")}
                </Txt>
                <Txt size={11} muted>
                  {t("food.swapA")}
                </Txt>
              </View>
            </Row>
          </Card>
        </Rise>
      ) : null}

      {snaps.length ? (
        <Rise i={9}>
          <Card>
            <Label>{tr("TODAY'S PLATES", "أطباق اليوم")}</Label>
            <ScrollView
              horizontal
              scrollsToTop={false}
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: sc(8) }}
              contentContainerStyle={{ gap: sc(8) }}
            >
              {snaps.map((s) => (
                <Press
                  key={s.id}
                  onPress={() => showToast(t("food.snapHold"))}
                  onLongPress={() => {
                    set({ snaps: snaps.filter((x) => x.id !== s.id) });
                    showToast(t("food.snapRemoved"));
                  }}
                  haptic={false}
                >
                  <View>
                    <Image
                      source={{ uri: s.uri }}
                      style={{
                        width: sc(86),
                        height: sc(86),
                        borderRadius: sc(14),
                      }}
                    />
                    {s.at ? (
                      <View
                        style={{
                          position: "absolute",
                          bottom: sc(5),
                          left: sc(5),
                          backgroundColor: "rgba(0,0,0,0.55)",
                          borderRadius: 99,
                          paddingHorizontal: sc(6),
                          paddingVertical: sc(1),
                        }}
                      >
                        <Txt size={9} color="#fff" latin>
                          {s.at}
                        </Txt>
                      </View>
                    ) : null}
                  </View>
                </Press>
              ))}
            </ScrollView>
            <Txt size={10} muted style={{ marginTop: sc(6) }}>
              {tr(
                "Press and hold a photo to remove it. Send one to your coach from the chat.",
                "اضغط مطولًا على الصورة لحذفها. أرسلها إلى مدربك من المحادثة.",
              )}
            </Txt>
          </Card>
        </Rise>
      ) : null}

      <Rise i={10}>
        <Row gap={8}>
          <ActionTile
            icon="cam"
            title={t("food.snap")}
            sub={tr("Photo of your plate", "التقط صورة لوجبتك")}
            onPress={snap}
          />
          <ActionTile
            icon="moon"
            title={t(ramadanMonth ? "food.ramadan" : "food.fasting")}
            sub={
              ramadan
                ? tr("On · tap to turn off", "مفعّل · اضغط للإيقاف")
                : tr("Iftar & Suhoor", "الإفطار والسحور")
            }
            on={ramadan}
            onPress={() => {
              if (!ramadan) showToast(t(ramadanMonth ? "food.ramadanToast" : "food.fastingToast"));
              setFasting(!ramadan);
            }}
          />
        </Row>
      </Rise>

      <AteElseSheet
        open={!!ateFor}
        title={ar ? "تناولت شيئاً آخر" : "I ate something else"}
        start={(ateFor && mealAte[ateFor]) || []}
        onClose={() => setAteFor(null)}
        onSave={(list) => {
          if (!ateFor) return;
          set({ mealAte: { ...mealAte, [ateFor]: list }, mealsDone: { ...mealsDone, [ateFor]: true } });
          setAteFor(null);
        }}
        onClear={() => {
          if (!ateFor) return;
          const next = { ...mealAte };
          delete next[ateFor];
          // back to the planned meal: it is not eaten yet, so untick it too
          set({ mealAte: next, mealsDone: { ...mealsDone, [ateFor]: false } });
          setAteFor(null);
        }}
      />

      <SwapSheet
        meal={swapMeal}
        foods={swapFoods}
        current={(swapFor && mealSwap[swapFor]) || 0}
        onClose={() => setSwapFor(null)}
        onPick={(i) => {
          if (!swapMeal) return;
          thud();
          set({ mealSwap: { ...mealSwap, [swapMeal.id]: i } });
          setSwapFor(null);
        }}
      />
    </Screen>
  );
}

function MealCard({
  label,
  num,
  dish,
  done,
  swapped,
  other,
  canSwap,
  onToggle,
  onSwap,
  onOther,
}: {
  label: string;
  num: string;
  dish: Dish;
  done: boolean;
  swapped: boolean;
  other?: boolean;
  canSwap: boolean;
  onToggle: () => void;
  onSwap: () => void;
  onOther?: () => void;
}) {
  const { c, lang } = useApp();
  const ar = lang === "ar";
  const text = ar ? dish.itemsAr : dish.itemsEn;
  // each line with the photo of the food it is about (none for sauces, spices, etc.)
  const items = useMemo(
    () =>
      text
        .split(/\s*·\s*/)
        .filter(Boolean)
        .map((it) => ({ it, food: foodOfLine(it)?.id })),
    [text],
  );
  const photos = items.some((x) => x.food);
  return (
    <Card highlight={done} pad={0}>
      <View style={{ padding: sc(14), gap: sc(10) }}>
        <Row>
          <View
            style={{
              width: sc(40),
              height: sc(40),
              borderRadius: sc(14),
              backgroundColor: done ? c.lime : c.panel2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {done ? (
              <Icon
                name="check"
                size={sc(18)}
                color={c.onLime}
                strokeWidth={2.6}
              />
            ) : (
              <Txt v="num" size={15} align="center">
                {num}
              </Txt>
            )}
          </View>
          <View style={{ flex: 1, gap: sc(1) }}>
            <Row gap={6}>
              <Txt size={10} w={800} color={c.limeText}>
                {label.toUpperCase()}
              </Txt>
              {swapped ? <Pill>{ar ? "تم التبديل" : "Swapped"}</Pill> : null}
              {other ? <Pill>{ar ? "تم التغيير" : "Changed"}</Pill> : null}
            </Row>
            <Txt w={800} size={15}>
              {ar ? dish.ar : dish.en}
            </Txt>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Txt v="num" size={17} latin>
              {grouped(dish.kcal)}
            </Txt>
            <Txt size={9} muted>
              {ar ? "سعرة" : "kcal"}
            </Txt>
          </View>
        </Row>

        <Row gap={6} style={{ flexWrap: "wrap" }}>
          <MacroChip
            letter={ar ? "بروتين" : "P"}
            value={dish.protein}
            color={c.limeText}
          />
          <MacroChip
            letter={ar ? "نشويات" : "C"}
            value={dish.carbs}
            color={c.orange}
          />
          <MacroChip letter={ar ? "دهون" : "F"} value={dish.fat} color={c.blue} />
        </Row>

        <View style={{ gap: sc(5) }}>
          {items.map(({ it, food }) =>
            photos ? (
              <Row key={it} gap={10}>
                {food ? (
                  <FoodThumb id={food} size={34} />
                ) : (
                  <View style={{ width: sc(34), alignItems: "center" }}>
                    <View
                      style={{
                        width: sc(5),
                        height: sc(5),
                        borderRadius: 3,
                        backgroundColor: c.muted,
                      }}
                    />
                  </View>
                )}
                <Txt size={12} style={{ flex: 1 }}>
                  {it}
                </Txt>
              </Row>
            ) : (
              <Row key={it} gap={8} align="flex-start">
                <View
                  style={{
                    width: sc(5),
                    height: sc(5),
                    borderRadius: 3,
                    backgroundColor: c.muted,
                    marginTop: sc(6),
                  }}
                />
                <Txt size={12} style={{ flex: 1 }}>
                  {it}
                </Txt>
              </Row>
            ),
          )}
        </View>
      </View>
      {onOther ? (
        <Press onPress={onOther}>
          <Row gap={6} style={{ justifyContent: "center", paddingBottom: sc(10) }}>
            <Icon name="plus" size={sc(13)} color={c.muted} />
            <Txt size={11.5} w={700} muted>
              {other
                ? ar
                  ? "عدّل ما تناولته"
                  : "Edit what I ate"
                : ar
                  ? "تناولت شيئاً آخر"
                  : "I ate something else"}
            </Txt>
          </Row>
        </Press>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: c.line,
        }}
      >
        {canSwap ? (
          <Press onPress={onSwap} style={{ flex: 1 }}>
            <Row
              gap={6}
              style={{
                justifyContent: "center",
                paddingVertical: sc(11),
                borderRightWidth: 1,
                borderRightColor: c.line,
              }}
            >
              <Icon name="swap" size={sc(15)} color={c.fg} />
              <Txt w={700} size={12}>
                {ar ? "بدّل الوجبة" : "Swap meal"}
              </Txt>
            </Row>
          </Press>
        ) : null}
        <Press onPress={onToggle} haptic={false} style={{ flex: 1 }}>
          <Row
            gap={6}
            style={{ justifyContent: "center", paddingVertical: sc(11) }}
          >
            <CheckDot done={done} size={18} />
            <Txt w={700} size={12} color={done ? c.limeText : c.fg}>
              {done
                ? ar
                  ? "تناولتها ✓"
                  : "Eaten"
                : ar
                  ? "تناولت هذه الوجبة"
                  : "Mark as eaten"}
            </Txt>
          </Row>
        </Press>
      </View>
    </Card>
  );
}

function MacroChip({
  letter,
  value,
  color,
}: {
  letter: string;
  value: number;
  color: string;
}) {
  const { c, lang } = useApp();
  return (
    <Row
      gap={4}
      style={{
        backgroundColor: c.panel2,
        borderRadius: 99,
        paddingHorizontal: sc(9),
        paddingVertical: sc(4),
      }}
    >
      <Txt size={10} w={800} color={color}>
        {letter}
      </Txt>
      <Txt size={11} w={700} latin={lang !== "ar"}>
        {lang === "ar" ? `${value} جم` : `${value}g`}
      </Txt>
    </Row>
  );
}

function ActionTile({
  icon,
  title,
  sub,
  onPress,
  on,
}: {
  icon: "cam" | "moon";
  title: string;
  sub: string;
  onPress: () => void;
  on?: boolean;
}) {
  const { c } = useApp();
  return (
    <Press onPress={onPress} style={{ flex: 1 }}>
      <Card highlight={on} pad={12}>
        <View style={{ gap: sc(8) }}>
          <View
            style={{
              width: sc(34),
              height: sc(34),
              borderRadius: sc(12),
              backgroundColor: on ? c.lime : c.panel2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon
              name={icon}
              size={sc(17)}
              color={on ? c.onLime : c.limeText}
            />
          </View>
          <View>
            <Txt w={800} size={13}>
              {title}
            </Txt>
            <Txt size={10} muted>
              {sub}
            </Txt>
          </View>
        </View>
      </Card>
    </Press>
  );
}

function SwapSheet({
  meal,
  foods,
  current,
  onClose,
  onPick,
}: {
  meal?: Dish & { id: string; alts: Dish[] };
  /** a meal built with swaps: its foods, each with its choices */
  foods?: MealItem[];
  /** the version of the meal chosen for today (0 = as planned) */
  current: number;
  onClose: () => void;
  onPick: (i: number) => void;
}) {
  const { c, lang, coached, myFoods, n } = useApp();
  const d = useDir();
  const insets = useSafeAreaInsets();
  const ar = lang === "ar";
  // choosing changes only this sheet; Done saves it
  const [picks, setPicks] = useState<number[] | null>(null);
  useEffect(() => setPicks(null), [meal?.id]);
  const now = foods ? (picks ?? picksOf(foods, current)) : [];
  const dish = foods && meal ? meal.alts[indexOf(foods, now)] : undefined;
  return (
    <Modal
      visible={!!meal}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          onPress={onClose}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
          }}
        />
        <View
          style={{
            backgroundColor: c.bg,
            borderTopLeftRadius: sc(28),
            borderTopRightRadius: sc(28),
            padding: sc(18),
            paddingBottom: insets.bottom + sc(16),
            gap: sc(10),
            maxHeight: "80%",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: sc(40),
              height: 4,
              borderRadius: 2,
              backgroundColor: c.line,
            }}
          />
          <Txt v="display" size={20} style={{ textAlign: d.start }}>
            {foods
              ? ar ? "ماذا ستأكل اليوم؟" : "What are you eating today?"
              : ar ? "اختر وجبة أخرى" : "Pick another dish"}
          </Txt>
          <Txt size={12} muted>
            {coached
              ? ar
                ? "كلها من خطة مدربك وبنفس الهدف تقريباً. التبديل لليوم فقط."
                : "All from your coach's plan, about the same targets. The swap is for today only."
              : ar
                ? "كلها من خطتك وبنفس الهدف تقريباً. التبديل لليوم فقط."
                : "All from your meal plan, about the same targets. The swap is for today only."}
          </Txt>
          {foods && dish ? (
            <>
              <ScrollView scrollsToTop={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: sc(14) }}>
                {foods.map((it, fi) =>
                  it.alts?.length ? (
                    <View key={it.id} style={{ gap: sc(6) }}>
                      {choicesOf(it).map((x, k) => {
                        const f = foodById(x.id, myFoods);
                        if (!f) return null;
                        const on = now[fi] === k;
                        return (
                          <Press
                            key={x.id}
                            onPress={() => {
                              tap();
                              setPicks(now.map((p, i) => (i === fi ? k : p)));
                            }}
                            accessibilityLabel={ar ? f.ar : f.en}
                            state={{ selected: on }}
                          >
                            <Card highlight={on} pad={10}>
                              <Row gap={10}>
                                <FoodThumb id={f.id} size={36} box />
                                <View style={{ flex: 1 }}>
                                  <Txt w={800} size={13.5}>
                                    {ar ? f.ar : f.en}
                                  </Txt>
                                  <Txt size={11} muted>
                                    {amountText(f, x.qty, lang, (v) => n(v))}
                                  </Txt>
                                </View>
                                {on ? <Icon name="check" size={sc(17)} color={c.limeText} strokeWidth={2.6} /> : null}
                              </Row>
                            </Card>
                          </Press>
                        );
                      })}
                    </View>
                  ) : null,
                )}
              </ScrollView>
              <Txt size={12} w={700} color={c.limeText} align="center">
                {ar
                  ? `${n(grouped(dish.kcal))} سعرة · بروتين ${n(dish.protein)} جم · نشويات ${n(dish.carbs)} جم · دهون ${n(dish.fat)} جم`
                  : `${grouped(dish.kcal)} kcal · P ${dish.protein}g · C ${dish.carbs}g · F ${dish.fat}g`}
              </Txt>
              <Btn title={ar ? "تم" : "Done"} onPress={() => onPick(indexOf(foods, now))} />
            </>
          ) : (
          <ScrollView scrollsToTop={false} contentContainerStyle={{ gap: sc(8) }}>
            {meal?.alts.map((a, i) => {
              const current = a.en === meal.en;
              return (
                <Press key={a.en} onPress={() => onPick(i)}>
                  <Card highlight={current} pad={12}>
                    <Row>
                      <View style={{ flex: 1, gap: sc(2) }}>
                        <Txt w={800} size={14}>
                          {ar ? a.ar : a.en}
                        </Txt>
                        <Txt size={11} muted numberOfLines={2}>
                          {ar ? a.itemsAr : a.itemsEn}
                        </Txt>
                        <Txt size={11} w={700} latin={!ar} color={c.limeText}>
                          {ar
                            ? `${grouped(a.kcal)} سعرة · بروتين ${a.protein} جم · نشويات ${a.carbs} جم · دهون ${a.fat} جم`
                            : `${grouped(a.kcal)} kcal · P ${a.protein}g · C ${a.carbs}g · F ${a.fat}g`}
                        </Txt>
                      </View>
                      {current ? (
                        <Icon
                          name="check"
                          size={sc(18)}
                          color={c.limeText}
                          strokeWidth={2.6}
                        />
                      ) : (
                        <Icon name="chev" size={sc(16)} color={c.muted} />
                      )}
                    </Row>
                  </Card>
                </Press>
              );
            })}
          </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Macro({
  label,
  grams,
  target,
  color,
}: {
  label: string;
  grams: number;
  target: number;
  color?: string;
}) {
  const { n, lang } = useApp();
  return (
    <View style={{ flex: 1, gap: sc(4) }}>
      <Row between gap={4}>
        <Txt size={11} w={700}>
          {label}
        </Txt>
        <Txt size={11} muted>
          {n(grams)}
          {lang === "ar" ? " جم" : "g"}
        </Txt>
      </Row>
      <Bar value={target ? grams / target : 0} color={color} />
    </View>
  );
}
