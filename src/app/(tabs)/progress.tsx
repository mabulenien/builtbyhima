import { router, useLocalSearchParams } from "expo-router";
import { Visual } from "../../components/Visual";
import { CommunitySection } from "../community";
import { Press } from "../../components/ui";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Image, PanResponder, View } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Polyline,
  Text as SvgText,
} from "react-native-svg";

import { Icon } from "../../components/Icon";
import { Mannequin } from "../../components/Mannequin";
import { Screen } from "../../components/Screen";
import { iso, Label, signedIso, Txt } from "../../components/Txt";
import { Btn, Card, IconBtn, Pill, Rise, Row } from "../../components/ui";
import { useApp } from "../../state/app";
import { goalProgress, useData } from "../../state/data";
import { InbodyCard } from "../../components/InbodyCard";
import { sc } from "../../theme/scale";

// 08 · Progress: weight curve, distance to goal, before/after slider, share card
export default function Progress() {
  const { c, t, n, lang, goalWeight, goal } = useApp();
  const { weights, checkins, program, profile } = useData();
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<"me" | "community">(
    params.view === "community" ? "community" : "me",
  );
  useEffect(() => {
    if (params.view === "community" || params.view === "me")
      setView(params.view);
  }, [params.view]);
  const current = weights[weights.length - 1];
  const lost = weights[0] - current;
  // a signed number with its unit, kept left-to-right and on one line (the "+" stays before the number in Arabic)
  const sgn = (v: number, unit: string, digits = 1) => signedIso(v, digits, unit);
  // the weight change is good news when it goes the way of the goal (down when cutting, up when building)
  const gp = goalProgress(goal, weights[0], current, goalWeight);
  const change = current - weights[0];
  const goodWay =
    Math.abs(change) < 0.05 || (gp.way === 0 ? Math.abs(current - goalWeight) < 0.5 : gp.way === 1 ? change < 0 : change > 0);
  // the start and every check-in, each placed at the program week of its date (no made-up points)
  // the same start as the program week (data.tsx): the package for a coached client, else the account
  const begin = program.begin;
  const weekOfDate = (date?: string) =>
    begin && date
      ? Math.max(
          1,
          // whole days first (Math.round: a clock change makes one day 23 or 25 hours), then weeks
          Math.floor(
            Math.round((Date.parse(`${date}T12:00:00`) - Date.parse(`${begin}T12:00:00`)) / 86400000) / 7,
          ) + 1,
        )
      : 1;
  const series = [
    { w: weights[0], week: 1 },
    ...checkins.map((ci) => ({ w: ci.weight_kg, week: weekOfDate(ci.checkin_date) })),
  ];
  // check-in weeks done so far (one per week, never more than the weeks passed)
  const loggedWeeks = Math.min(
    program.week,
    new Set(checkins.map((ci) => weekOfDate(ci.checkin_date))).size,
  );
  // past the goal (the way he is going) counts as reached
  const reached = checkins.length > 0 && gp.reached;
  // change between the first and the latest check-in
  const firstCi = checkins[0];
  const lastCi = checkins[checkins.length - 1];
  const delta = (k: "waist_cm" | "body_fat_pct") =>
    firstCi &&
    lastCi &&
    firstCi !== lastCi &&
    firstCi[k] != null &&
    lastCi[k] != null
      ? Number(lastCi[k]) - Number(firstCi[k])
      : null;
  const waistD = delta("waist_cm");
  const bfD = delta("body_fat_pct");
  // one check-in so far (no change to show yet): the tile shows the number itself instead of a dash
  const latest = (k: "waist_cm" | "body_fat_pct") => {
    const ci = [...checkins].reverse().find((x) => x[k] != null);
    return ci ? Number(ci[k]) : null;
  };
  // x-axis: up to 4 labels spread over the points
  const ticks = useMemo(() => {
    const last = series.length - 1;
    return [
      ...new Set([0, Math.round(last / 3), Math.round((2 * last) / 3), last]),
    ];
  }, [series.length]);
  const toGoal = Math.abs(current - goalWeight);

  // chart geometry (same proportions as the mockup)
  const W = 290;
  const H = 112;
  const sw = series.map((p) => p.w);
  const top = Math.ceil(Math.max(goalWeight, ...sw)) + 1;
  const bottom = Math.floor(Math.min(goalWeight, ...sw)) - 1;
  const x = (i: number) =>
    series.length > 1 ? 24 + (i * (W - 42)) / (series.length - 1) : 24;
  const y = (w: number) => 10 + ((top - w) / (top - bottom)) * 84;
  const pts = sw
    .map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`)
    .join(" ");
  const area = `M${sw.map((w, i) => `${x(i).toFixed(1)} ${y(w).toFixed(1)}`).join(" L")} L${x(series.length - 1)} 94 L${x(0)} 94 Z`;
  const font = lang === "ar" ? "Cairo_600SemiBold" : "Inter_500Medium";
  const mid = (top + bottom) / 2;

  return (
    <Screen>
      <Rise i={0}>
        <Row between>
          {/* Progress opens from Home as its own page: back arrow, no tab bar (see (tabs)/_layout.tsx) */}
          <Row gap={10}>
            <IconBtn
              name="back"
              mirror
              onPress={() => router.navigate("/(tabs)")}
              label={t("common.back")}
            />
            <Txt v="display" size={26}>
              {t("pr.title")}
            </Txt>
          </Row>
          <Pill big>{t("pr.weekN", { n: program.week })}</Pill>
        </Row>
      </Rise>

      <Rise i={0}>
        <View
          style={{
            flexDirection: lang === "ar" ? "row-reverse" : "row",
            padding: 3,
            borderRadius: 999,
            backgroundColor: c.panel2,
          }}
        >
          {(["me", "community"] as const).map((k) => (
            <Press key={k} style={{ flex: 1 }} onPress={() => setView(k)} role="tab" state={{ selected: view === k }}>
              <View
                style={{
                  minHeight: 38,
                  justifyContent: "center",
                  paddingVertical: sc(6),
                  borderRadius: 999,
                  alignItems: "center",
                  backgroundColor: view === k ? c.lime : "transparent",
                }}
              >
                <Txt
                  w={800}
                  size={12.5}
                  color={view === k ? c.onLime : c.muted}
                >
                  {k === "me"
                    ? lang === "ar"
                      ? "تقدّمي"
                      : "My progress"
                    : lang === "ar"
                      ? "المجتمع"
                      : "Community"}
                </Txt>
              </View>
            </Press>
          ))}
        </View>
      </Rise>

      {view === "community" ? <CommunitySection /> : null}
      {view === "community" ? null : (
        <>
          <Rise i={1}>
            <Card>
              <Row between align="flex-start">
                <View>
                  <Label>{t("pr.weight")}</Label>
                  <Txt v="num" size={26}>
                    {n(current.toFixed(1))}{" "}
                    <Txt size={11} muted>
                      {t("common.kg")}
                    </Txt>
                  </Txt>
                </View>
                <View>
                  <Txt
                    v="num"
                    size={18}
                    lime={checkins.length === 0 || goodWay}
                    color={checkins.length > 0 && !goodWay ? c.orange : undefined}
                    align="end"
                  >
                    {checkins.length === 0 ? t("home.day1") : sgn(-lost, t("common.kg"))}
                  </Txt>
                  <Txt size={11} muted align="end">
                    {toGoal < 0.1 || reached ? t("home.atGoal") : t("pr.toGoal", { n: toGoal.toFixed(1) })}
                  </Txt>
                </View>
              </Row>
              <Svg
                width="100%"
                height={sc(118)}
                viewBox={`0 0 ${W} ${H}`}
                style={{ marginTop: sc(6) }}
              >
                <G stroke={c.line} strokeWidth={1}>
                  <Line x1="24" y1="10" x2="282" y2="10" />
                  <Line x1="24" y1="52" x2="282" y2="52" />
                  <Line x1="24" y1="94" x2="282" y2="94" />
                </G>
                <G fill={c.muted} fontSize={8} fontFamily={font}>
                  <SvgText x="0" y="13">
                    {n(top)}
                  </SvgText>
                  <SvgText x="0" y="55">
                    {n(mid % 1 ? mid.toFixed(1) : mid)}
                  </SvgText>
                  <SvgText x="0" y="97">
                    {n(bottom)}
                  </SvgText>
                </G>
                <Line
                  x1="24"
                  y1={y(goalWeight)}
                  x2="282"
                  y2={y(goalWeight)}
                  stroke={c.limeText}
                  strokeDasharray="3 4"
                  opacity={0.5}
                />
                <SvgText
                  x="282"
                  y={y(goalWeight) - 3}
                  fill={c.limeText}
                  fontSize={8}
                  fontFamily={font}
                  textAnchor="end"
                >
                  {t("pr.goal", { n: goalWeight })}
                </SvgText>
                <Path
                  d={area}
                  fill={c.lime}
                  opacity={c.mode === "dark" ? 0.1 : 0.25}
                />
                {series.length > 1 ? (
                <Polyline
                  points={pts}
                  fill="none"
                  stroke={c.limeText}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                ) : null}
                <Circle
                  cx={x(series.length - 1)}
                  cy={y(current)}
                  r={4.5}
                  fill={c.limeText}
                  stroke={c.panel}
                  strokeWidth={2}
                />
                <G
                  fill={c.muted}
                  fontSize={8}
                  fontFamily={font}
                  textAnchor="middle"
                >
                  {ticks.map((i) => (
                    <SvgText key={i} x={x(i)} y="108">
                      {lang === "ar" ? `أ${n(series[i].week)}` : `W${series[i].week}`}
                    </SvgText>
                  ))}
                </G>
              </Svg>
            </Card>
          </Rise>

          <Rise i={2}>
            <Card pad={10}>
              <Row between>
                <Label>{t("pr.ba")}</Label>
                <Txt size={11} muted>
                  {t("pr.baWeeks")}
                </Txt>
              </Row>
              <BeforeAfter />
            </Card>
          </Rise>

          <Rise i={3}>
            <Row gap={8} align="stretch">
              <Card pad={10} style={{ flex: 1 }}>
                <Label>{t("pr.waist")}</Label>
                <Tile value={waistD} now={latest("waist_cm")} unit={t("common.cm")} />
              </Card>
              <Card pad={10} style={{ flex: 1 }}>
                <Label>{t("pr.bf")}</Label>
                <Tile value={bfD} now={latest("body_fat_pct")} unit="%" />
              </Card>
              <Card pad={10} style={{ flex: 1 }}>
                <Label>{t("pr.logged")}</Label>
                <Txt v="num" size={18} numberOfLines={1}>
                  {iso(`${loggedWeeks}/${program.week}`)}
                </Txt>
              </Card>
            </Row>
          </Rise>

          <Rise i={4}>
            <InbodyCard />
          </Rise>

          <Rise i={5}>
            <Row gap={8} align="stretch">
              <Card
                pad={12}
                style={{ flex: 1 }}
                onPress={() => router.push("/story" as never)}
              >
                <Icon name="cam" size={sc(19)} color={c.limeText} />
                <Txt w={800} size={13} style={{ marginTop: sc(6) }}>
                  {lang === "ar" ? "لقطة الإنجاز" : "Win Shot"}
                </Txt>
                <Txt size={10.5} muted>
                  {lang === "ar"
                    ? "صورتك مع تقدّمك"
                    : "Your photo + your progress"}
                </Txt>
              </Card>
              <Card
                pad={12}
                style={{ flex: 1 }}
                onPress={() => router.push("/supplements" as never)}
              >
                <Icon name="pill" size={sc(19)} color={c.limeText} />
                <Txt w={800} size={13} style={{ marginTop: sc(6) }}>
                  {lang === "ar" ? "المكمّلات" : "Supplements"}
                </Txt>
                <Txt size={10.5} muted>
                  {lang === "ar" ? "تذكير يومي" : "Daily reminders"}
                </Txt>
              </Card>
            </Row>
          </Rise>

          <Rise i={6}>
            <Btn
              glow
              icon="share"
              title={lang === "ar" ? "شارك قصتك" : "Share my story"}
              onPress={() => router.push("/story" as never)}
            />
          </Rise>
        </>
      )}
    </Screen>
  );
}

/** Drag the lime handle to compare week 1 with week 8 (placeholder figures until real photos exist). */
function BeforeAfter() {
  const { c, lang, n } = useApp();
  const { checkins, photoUrl } = useData();
  // front, side or back; and any two check-ins (by default the very first vs the latest)
  const [pose, setPose] = useState<"front" | "side" | "back">("front");
  const key = `photo_${pose}` as const;
  const withPhoto = checkins.filter((x) => x[key]);
  const [pa, setPa] = useState<number | null>(null);
  const [pb, setPb] = useState<number | null>(null);
  const lastI = withPhoto.length - 1;
  const ib = pb != null && pb <= lastI ? pb : lastI;
  // owner rule (Dec 14): Before = the very first check-in photo of this pose, forever; After = the newest
  const ia = pa != null && pa <= lastI && pa !== ib ? pa : 0;
  // the older photo is always "before" (left), the newer one "after" (right), whichever was picked last
  const [oi, ni] = ia < ib ? [ia, ib] : [ib, ia];
  const b = withPhoto.length > 1 ? withPhoto[ni] : undefined;
  // owner (Dec 21): the first check-in's photo shows as Before right away, even before a second check-in
  const a = withPhoto.length === 1 ? withPhoto[0] : withPhoto.length > 1 && ia !== ib ? withPhoto[oi] : undefined;
  // tap a week to step to the next check-in that has this photo
  const step = (i: number, other: number) => {
    if (withPhoto.length < 2) return i;
    let j = (i + 1) % withPhoto.length;
    if (j === other) j = (j + 1) % withPhoto.length;
    return j;
  };
  const [urls, setUrls] = useState<{ a?: string; b?: string }>({});
  const pa0 = a?.[key];
  const pb0 = b?.[key];
  useEffect(() => {
    let live = true;
    setUrls({});
    if (pa0) {
      Promise.all([photoUrl(pa0), pb0 ? photoUrl(pb0) : Promise.resolve(null)]).then(([ua, ub]) => {
        if (live) setUrls({ a: ua ?? undefined, b: ub ?? undefined });
      });
    }
    return () => {
      live = false;
    };
  }, [pa0, pb0, photoUrl]);
  const real = !!(urls.a && urls.b);
  // only the Before photo so far (one check-in with photos)
  const onlyA = !!urls.a && !pb0;
  const weekOf = (x?: { checkin_date: string }) =>
    x && checkins[0]
      ? Math.floor(
          (Date.parse(x.checkin_date) - Date.parse(checkins[0].checkin_date)) /
            604800000,
        ) + 1
      : 1;
  const wA = real || onlyA ? weekOf(a) : 1;
  const wB = real ? weekOf(b) : 8;
  const [width, setWidth] = useState(0);
  // the divider follows the finger directly (no re-render on every move), so the drag stays smooth
  const x = useRef(new Animated.Value(0)).current;
  const frac = useRef(0.5);
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef(0);
  const h = sc(130);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => move(e.nativeEvent.pageX),
        onPanResponderMove: (e) => move(e.nativeEvent.pageX),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width],
  );
  function move(pageX: number) {
    if (!width) return;
    frac.current = Math.min(
      0.92,
      Math.max(0.08, (pageX - left.current) / width),
    );
    x.setValue(frac.current * width);
  }

  const wk = (i: number) => (lang === "ar" ? `أ${n(i)}` : `W${i}`);
  // week and date of each photo ("W3 · 12 Mar"), so it is clear which check-in is shown
  const shortDate = (x?: { checkin_date: string }) =>
    x ? new Date(`${x.checkin_date}T12:00:00`).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short" }) : "";
  // no real photos yet: the example figures say Before / After, not made-up week numbers
  const tag = (w: number, x?: { checkin_date: string }, after?: boolean) =>
    onlyA && !after && x
      ? `${lang === "ar" ? "قبل" : "Before"} · ${shortDate(x)}`
      : onlyA && after
        ? lang === "ar" ? "بعد: المتابعة القادمة" : "After: next check-in"
        : real && x ? `${wk(w)} · ${shortDate(x)}` : real ? wk(w) : lang === "ar" ? (after ? "بعد" : "قبل") : after ? "After" : "Before";
  const poses: { k: "front" | "side" | "back"; en: string; ar: string }[] = [
    { k: "front", en: "Front", ar: "أمام" },
    { k: "side", en: "Side", ar: "جانب" },
    { k: "back", en: "Back", ar: "خلف" },
  ];
  // no check-in photo yet: the picture and what the first photo becomes
  if (!checkins.some((x) => x.photo_front || x.photo_side || x.photo_back)) {
    return (
      <Row gap={12} style={{ marginTop: sc(8) }}>
        <Visual name="before-photo" ratio={4 / 5} radius={14} style={{ width: sc(110) }} />
        <Txt size={12} muted style={{ flex: 1, lineHeight: sc(18) }}>
          {lang === "ar"
            ? "صور أول تسجيل متابعة تصبح صورة «قبل». كل تسجيل بعدها يُظهر لك الفرق."
            : "Your first check-in photos become your Before. Every check-in after that shows you the difference."}
        </Txt>
      </Row>
    );
  }
  return (
    <View>
    {checkins.some((x) => x.photo_front || x.photo_side || x.photo_back) ? (
      <View style={{ flexDirection: "row", gap: sc(6), marginTop: sc(8), flexWrap: "wrap", alignItems: "center" }}>
        {poses.map((p) => (
          <Press key={p.k} onPress={() => setPose(p.k)} accessibilityLabel={lang === "ar" ? p.ar : p.en}>
            <Pill lime={pose === p.k}>{lang === "ar" ? p.ar : p.en}</Pill>
          </Press>
        ))}
        {withPhoto.length > 2 ? (
          <>
            <View style={{ flex: 1 }} />
            <Press onPress={() => setPa(step(ia, ib))} accessibilityLabel={lang === "ar" ? "غيّر صورة قبل" : "Change before photo"}>
              <Pill>{`${wk(weekOf(withPhoto[ia]))} ▾`}</Pill>
            </Press>
            <Press onPress={() => setPb(step(ib, ia))} accessibilityLabel={lang === "ar" ? "غيّر صورة بعد" : "Change after photo"}>
              <Pill lime>{`${wk(weekOf(withPhoto[ib]))} ▾`}</Pill>
            </Press>
          </>
        ) : null}
      </View>
    ) : null}
    <View
      ref={box}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        x.setValue(frac.current * e.nativeEvent.layout.width);
        box.current?.measureInWindow((px: number) => {
          left.current = px;
        });
      }}
      {...pan.panHandlers}
      style={{
        height: h,
        borderRadius: sc(12),
        overflow: "hidden",
        marginTop: sc(8),
        backgroundColor: c.mode === "light" ? "#030A0D" : c.panel2,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: sc(6),
          alignItems: "center",
        }}
      >
        {real || onlyA ? null : <Mannequin bare height={sc(118)} opacity={0.7} />}
      </View>
      {real || onlyA ? (
        <Image
          source={{ uri: urls.a }}
          style={{ position: "absolute", left: 0, top: 0, width, height: h }}
          resizeMode="cover"
        />
      ) : null}
      <Pill
        style={{
          position: "absolute",
          left: sc(6),
          top: sc(6),
          backgroundColor: c.panel,
        }}
      >
        {tag(wA, a)}
      </Pill>

      <Animated.View
        style={{
          position: "absolute",
          left: x,
          right: 0,
          top: 0,
          bottom: 0,
          overflow: "hidden",
          backgroundColor: "#20251A",
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            left: Animated.multiply(x, -1),
            width,
            top: sc(6),
            alignItems: "center",
          }}
        >
          {real ? (
            <Image
              source={{ uri: urls.b }}
              style={{ width, height: h, marginTop: -sc(6) }}
              resizeMode="cover"
            />
          ) : (
            <Mannequin
              bare
              height={sc(118)}
              colors={{ abs: "#A9CC32", quads: "#D4FF3F" }}
            />
          )}
        </Animated.View>
        {/* sits on the dark photo: a solid pill reads in both themes (the light theme's text lime is too dark here) */}
        <Pill solid style={{ position: "absolute", right: sc(6), top: sc(6) }}>
          {tag(wB, b, true)}
        </Pill>
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: Animated.subtract(x, 1.5),
          top: 0,
          bottom: 0,
          width: 3,
          backgroundColor: c.lime,
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          left: Animated.subtract(x, sc(15)),
          top: h / 2 - sc(15),
          width: sc(30),
          height: sc(30),
          borderRadius: sc(15),
          backgroundColor: c.lime,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="swap" size={sc(15)} color={c.onLime} strokeWidth={2.4} />
      </Animated.View>
    </View>
    {withPhoto.length === 1 ? (
      <Txt size={11} muted style={{ marginTop: sc(6) }}>
        {lang === "ar"
          ? "هذه صورة «قبل» من أول متابعة. صور متابعتك القادمة تصبح «بعد»."
          : "This is your Before from your first check-in. Your next check-in photos become After."}
      </Txt>
    ) : null}
    {checkins.some((x) => x.photo_front || x.photo_side || x.photo_back) && withPhoto.length === 0 ? (
      <Txt size={11} muted style={{ marginTop: sc(6) }}>
        {lang === "ar" ? "لا توجد صورتان لهذه الزاوية بعد." : "No two photos from this angle yet."}
      </Txt>
    ) : null}
    {withPhoto.length >= 2 ? (
      <Txt size={11} muted style={{ marginTop: sc(6) }}>
        {lang === "ar"
          ? "صور أول متابعة هي «قبل» دائماً، وأحدث صورك هي «بعد». نحتفظ بصور أول متابعة وآخر متابعتين، وتبقى كل الأرقام."
          : "Your first check-in is always Before; your newest photos are After. We keep the first check-in's photos and your last two. All numbers stay."}
      </Txt>
    ) : null}
    </View>
  );
}

/** A small progress tile value: the signed change and its unit, always on one line (it shrinks to fit
 * a narrow tile rather than wrapping "سم" onto its own line). Down is good, up is orange. */
function Tile({ value, now, unit }: { value: number | null | undefined; now?: number | null; unit: string }) {
  const { c, n } = useApp();
  if (value == null && now != null)
    return (
      <Txt v="num" size={18} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {n(now.toFixed(1))}
        <Txt size={11} w={700} muted>
          {`\u00A0${unit}`}
        </Txt>
      </Txt>
    );
  if (value == null)
    return (
      <Txt v="num" size={18}>
        –
      </Txt>
    );
  const color = value > 0 ? c.orange : c.limeText;
  return (
    <Txt v="num" size={18} color={color} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
      {signedIso(value, 1)}
      <Txt size={11} w={700} color={color}>
        {`\u00A0${unit}`}
      </Txt>
    </Txt>
  );
}
