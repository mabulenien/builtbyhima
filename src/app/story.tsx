import * as Sharing from "expo-sharing";
import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, Share, View } from "react-native";
import Svg, {
  Defs,
  LinearGradient as SvgGrad,
  Path,
  Polyline,
  Stop,
} from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { captureRef } from "react-native-view-shot";

import { useActivity } from "../components/Activity";
import { Icon } from "../components/Icon";
import {
  LOOKS,
  PhotoOverlay,
  StoryCamera,
  type ShotLook,
  type OverlayStat,
} from "../components/StoryCamera";
import { Logo } from "../components/Logo";
import { Mannequin } from "../components/Mannequin";
import { Screen } from "../components/Screen";
import { Txt } from "../components/Txt";
import {
  Btn,
  Card,
  IconBtn,
  Press,
  Rise,
  Row,
  Seg,
  Toggle,
  success,
} from "../components/ui";
import { useInbody } from "../data/inbody";
import { shareQuote } from "../data/motivationPick";
import { goBack } from "../data/nav";
import { arCount } from "../i18n/arCount";
import { useL } from "../i18n/local";
import { useApp, useDir } from "../state/app";
import { useData } from "../state/data";
import { sc } from "../theme/scale";

const W = {
  title: ["Share your story", "شارك قصتك"],
  sub: [
    "Made for Instagram, Snapchat and TikTok stories",
    "مصمَّمة لقصص إنستغرام وسناب شات وتيك توك",
  ],
  photo: ["Win Shot", "لقطة الإنجاز"],
  look: ["Look", "الشكل"],
  newQuote: ["New quote", "اقتباس آخر"],
  doneTitle: ["Workout done. Great job 💪", "انتهى التمرين. أحسنت 💪"],
  doneSub: ["Take your Win Shot and share it.", "التقط لقطة الإنجاز وشاركها."],
  notNow: ["Not now", "ليس الآن"],
  takePhoto: ["Open camera", "افتح الكاميرا"],
  retake: ["Retake", "إعادة"],
  photoHint: [
    "Take a photo. Your logo and progress go on it.",
    "التقط صورة وسيُضاف الشعار وتقدّمك عليها.",
  ],
  show: ["Show on photo", "اعرض على الصورة"],
  stepsL: ["steps", "خطوة"],
  days: ["Day count", "عدّاد الأيام"],
  progress: ["Progress", "التقدّم"],
  ba: ["Before / after", "قبل / بعد"],
  style: ["Style", "الشكل"],
  ink: ["Dark", "داكن"],
  lime: ["Lime", "ليموني"],
  light: ["Light", "فاتح"],
  hideKg: ["Hide my weight", "إخفاء وزني"],
  share: ["Share to story", "شارك في القصة"],
  shared: ["Ready to post", "جاهزة للنشر"],
  day: ["DAY", "اليوم"],
  ofJourney: ["of my transformation", "من رحلة تحوّلي"],
  workouts: ["workouts", "تمرين"],
  streak: ["day streak", "أيام متتالية"],
  lost: ["kg down", "كجم أقل"],
  gained: ["kg up", "كجم أكثر"],
  kg: ["kg", "كجم"],
  inWeeks: ["in {x} weeks", "خلال {x} أسابيع"],
  muscle: ["muscle", "عضلات"],
  bodyFat: ["body fat", "دهون"],
  before: ["DAY 1", "اليوم 1"],
  now: ["DAY {x}", "اليوم {x}"],
  tag: ["Coached on the BBH app", "بتدريب تطبيق BBH"],
  webNote: [
    "On the phone this saves a picture for your story. In the browser it shares text.",
    "على الهاتف تُحفظ صورة لقصتك. في المتصفح تُشارك نصاً.",
  ],
  shareText: [
    "Day {x} of my transformation with the BBH app.",
    "اليوم {x} من رحلة تحوّلي مع تطبيق BBH.",
  ],
} as const;

type Kind = "photo" | "days" | "progress" | "ba";
type Pick = "day" | "streak" | "steps" | "workouts";
type Theme = "ink" | "lime" | "light";

const THEMES: Record<
  Theme,
  {
    bg: [string, string];
    fg: string;
    muted: string;
    accent: string;
    logoDark: boolean;
    chip: string;
  }
> = {
  ink: {
    bg: ["#14170F", "#030A0D"],
    fg: "#F2F3F0",
    muted: "#A3A8A0",
    accent: "#D4FF3F",
    logoDark: true,
    chip: "rgba(255,255,255,0.08)",
  },
  lime: {
    bg: ["#D4FF3F", "#B8E81E"],
    fg: "#0B0C0E",
    muted: "#3D4A0B",
    accent: "#0B0C0E",
    logoDark: false,
    chip: "rgba(11,12,14,0.10)",
  },
  light: {
    bg: ["#F3F4EF", "#E3E6DC"],
    fg: "#0E1012",
    muted: "#62675F",
    accent: "#4F6E00",
    logoDark: false,
    chip: "rgba(14,16,18,0.06)",
  },
};

export default function Story() {
  const { c, showToast } = useApp();
  const L = useL(W);
  const d = useDir();
  const shot = useRef<React.ComponentRef<typeof View>>(null);
  const [kind, setKind] = useState<Kind>("photo");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cam, setCam] = useState(false);
  const [picks, setPicks] = useState<Record<Pick, boolean>>({
    day: true,
    streak: true,
    steps: true,
    workouts: true,
  });
  const [theme, setTheme] = useState<Theme>("ink");
  const { lang } = useApp();
  const params = useLocalSearchParams<{ done?: string }>();
  const fromWorkout = params.done === "1";
  // after a workout the exercise screens are closed already: leaving goes to the tabs
  const toTabs = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)" as never));
  const [look, setLook] = useState<ShotLook>(2);
  const [quote, setQuote] = useState(() => shareQuote(lang === "ar" ? "ar" : "en"));
  const newQuote = () => setQuote((q) => shareQuote(lang === "ar" ? "ar" : "en", q));
  const [hideKg, setHideKg] = useState(false);
  const { dayNumber, streak, workoutsDone, session } = useData();
  const activity = useActivity();
  const demo = !session;
  const steps = activity.real
    ? (activity.days[activity.days.length - 1]?.steps ?? 0)
    : null;
  const dayText = picks.day ? String(demo ? 84 : dayNumber) : null;
  const overlayStats: OverlayStat[] = [
    picks.streak
      ? { value: String(demo ? 9 : streak), label: L("streak") }
      : null,
    picks.steps && steps != null
      ? { value: steps.toLocaleString("en-US"), label: L("stepsL") }
      : null,
    picks.workouts
      ? { value: String(demo ? 46 : workoutsDone), label: L("workouts") }
      : null,
  ].filter((x) => x && x.value !== "0") as OverlayStat[];
  const [busy, setBusy] = useState(false);

  async function share() {
    if (kind === "photo" && !photo) {
      setCam(true);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (Platform.OS === "web" || !(await Sharing.isAvailableAsync())) {
        await Share.share({ message: L("shareText", { x: dayNumber }) });
      } else {
        const uri = await captureRef(shot as never, {
          format: "png",
          quality: 1,
          width: 1080,
          height: 1920,
          result: "tmpfile",
        });
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: L("share"),
        });
      }
      success();
      showToast(L("shared"));
    } catch {
      // closed the share sheet
    } finally {
      setBusy(false);
    }
  }

  const kinds: { id: Kind; label: string }[] = [
    { id: "photo", label: L("photo") },
    { id: "days", label: L("days") },
    { id: "progress", label: L("progress") },
    { id: "ba", label: L("ba") },
  ];

  return (
    <Screen
      footer={
        <View style={{ paddingHorizontal: sc(18), gap: sc(6) }}>
          <Btn
            glow
            icon={kind === "photo" && !photo ? "cam" : "share"}
            title={kind === "photo" && !photo ? L("takePhoto") : L("share")}
            onPress={share}
          />
          {Platform.OS === "web" ? (
            <Txt size={9.5} muted align="center">
              {L("webNote")}
            </Txt>
          ) : null}
        </View>
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={fromWorkout ? toTabs : goBack} />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={24}>
              {L("title")}
            </Txt>
            <Txt size={11} muted>
              {L("sub")}
            </Txt>
          </View>
        </Row>
      </Rise>

      {fromWorkout ? (
        <Rise i={0}>
          <Card highlight>
            <Txt w={800} size={15}>
              {L("doneTitle")}
            </Txt>
            <Txt size={11.5} muted style={{ marginTop: sc(2) }}>
              {L("doneSub")}
            </Txt>
            <Btn ghost title={L("notNow")} onPress={toTabs} style={{ marginTop: sc(10) }} />
          </Card>
        </Rise>
      ) : null}

      <Rise i={1}>
        <View style={{ flexDirection: d.row, gap: sc(6), flexWrap: "wrap" }}>
          {kinds.map((k) => {
            const on = k.id === kind;
            return (
              // each chip is as wide as its words (then shares what is left), so "Before / after" is never cut
              <Press
                key={k.id}
                style={{ flexGrow: 1, flexShrink: 0 }}
                onPress={() => setKind(k.id)}
              >
                <View
                  style={{
                    borderRadius: 999,
                    paddingVertical: sc(9),
                    paddingHorizontal: sc(7),
                    alignItems: "center",
                    backgroundColor: on ? c.lime : c.panel2,
                  }}
                >
                  <Txt w={800} size={10.5} numberOfLines={1} color={on ? c.onLime : c.muted}>
                    {k.label}
                  </Txt>
                </View>
              </Press>
            );
          })}
        </View>
      </Rise>

      <Rise i={2} style={{ alignItems: "center" }}>
        <View
          ref={shot}
          collapsable={false}
          style={{
            width: sc(236),
            height: sc(236) * (16 / 9),
            borderRadius: sc(18),
            overflow: "hidden",
          }}
        >
          {kind === "photo" ? (
            <PhotoCard
              uri={photo}
              day={dayText}
              stats={overlayStats}
              look={look}
              quote={quote}
              onOpen={() => setCam(true)}
              hint={L("photoHint")}
            />
          ) : (
            <StoryCard kind={kind} theme={theme} hideKg={hideKg} />
          )}
        </View>
      </Rise>

      {kind === "photo" ? (
        <Rise i={3}>
          <View style={{ gap: sc(8) }}>
            <View style={{ flexDirection: d.row, gap: sc(6), flexWrap: "wrap" }}>
              {LOOKS.map((l, i) => {
                const on = look === i;
                return (
                  <Press key={l.en} onPress={() => setLook(i as ShotLook)}>
                    <View style={{ borderRadius: 999, paddingVertical: sc(7), paddingHorizontal: sc(12), backgroundColor: on ? c.lime : c.panel2 }}>
                      <Txt w={800} size={11.5} color={on ? c.onLime : c.muted}>
                        {lang === "ar" ? l.ar : l.en}
                      </Txt>
                    </View>
                  </Press>
                );
              })}
              <Press onPress={newQuote}>
                <View style={{ flexDirection: d.row, alignItems: "center", gap: sc(5), borderRadius: 999, paddingVertical: sc(7), paddingHorizontal: sc(12), backgroundColor: c.panel2 }}>
                  <Icon name="refresh" size={sc(13)} color={c.limeText} />
                  <Txt w={800} size={11.5} color={c.limeText}>
                    {L("newQuote")}
                  </Txt>
                </View>
              </Press>
            </View>
            <Row between>
              <Txt w={700} size={12.5}>
                {L("show")}
              </Txt>
              {photo ? (
                <Press onPress={() => setCam(true)}>
                  <Row gap={4}>
                    <Icon name="cam" size={sc(14)} color={c.limeText} />
                    <Txt w={800} size={12} color={c.limeText}>
                      {L("retake")}
                    </Txt>
                  </Row>
                </Press>
              ) : null}
            </Row>
            <View
              style={{ flexDirection: d.row, gap: sc(6), flexWrap: "wrap" }}
            >
              {(
                [
                  ["day", L("day")],
                  ["streak", L("streak")],
                  ...(steps != null ? [["steps", L("stepsL")]] : []),
                  ["workouts", L("workouts")],
                ] as [Pick, string][]
              ).map(([k, label]) => {
                const on = picks[k];
                return (
                  <Press
                    key={k}
                    onPress={() => setPicks({ ...picks, [k]: !on })}
                  >
                    <View
                      style={{
                        borderRadius: 999,
                        paddingVertical: sc(7),
                        paddingHorizontal: sc(12),
                        backgroundColor: on ? c.lime : c.panel2,
                      }}
                    >
                      <Txt w={800} size={11.5} color={on ? c.onLime : c.muted}>
                        {label}
                      </Txt>
                    </View>
                  </Press>
                );
              })}
            </View>
          </View>
        </Rise>
      ) : null}

      <StoryCamera
        open={cam}
        onClose={() => setCam(false)}
        day={dayText}
        stats={overlayStats}
        look={look}
        quote={quote}
        onLook={setLook}
        onQuote={newQuote}
        onPhoto={(uri) => {
          setPhoto(uri);
          setCam(false);
        }}
      />

      {kind === "photo" ? null : (
        <>
          <Rise i={3}>
            <Row between style={{ marginTop: sc(4) }}>
              <Txt w={700} size={12.5}>
                {L("style")}
              </Txt>
              <Seg
                value={theme}
                onChange={setTheme}
                options={[
                  { value: "ink", label: L("ink") },
                  { value: "lime", label: L("lime") },
                  { value: "light", label: L("light") },
                ]}
              />
            </Row>
          </Rise>
          <Rise i={4}>
            <Row between>
              <Txt w={700} size={12.5}>
                {L("hideKg")}
              </Txt>
              <Toggle on={hideKg} onChange={setHideKg} />
            </Row>
          </Rise>
        </>
      )}
    </Screen>
  );
}

/** Photo story: the person's photo with the logo and progress on top. */
function PhotoCard({
  uri,
  day,
  stats,
  look,
  quote,
  onOpen,
  hint,
}: {
  uri: string | null;
  day: string | null;
  stats: OverlayStat[];
  look: ShotLook;
  quote: string;
  onOpen: () => void;
  hint: string;
}) {
  const { c } = useApp();
  const Wd = sc(236);
  const Hd = Wd * (16 / 9);
  if (!uri)
    return (
      <Press onPress={onOpen} style={{ flex: 1 }}>
        <View
          style={{
            width: Wd,
            height: Hd,
            backgroundColor: c.panel2,
            alignItems: "center",
            justifyContent: "center",
            gap: sc(10),
            padding: sc(20),
          }}
        >
          <View
            style={{
              width: sc(64),
              height: sc(64),
              borderRadius: sc(32),
              backgroundColor: c.lime,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="cam" size={sc(28)} color={c.onLime} />
          </View>
          <Txt w={700} size={12} muted align="center">
            {hint}
          </Txt>
        </View>
      </Press>
    );
  return (
    <View style={{ width: Wd, height: Hd }}>
      <Image
        source={{ uri }}
        style={{ width: Wd, height: Hd }}
        resizeMode="cover"
      />
      <PhotoOverlay w={Wd} h={Hd} day={day} stats={stats} look={look} quote={quote} />
    </View>
  );
}

/** The 9:16 picture. Everything is sized from the card width so the saved image matches. */
function StoryCard({
  kind,
  theme,
  hideKg,
}: {
  kind: Kind;
  theme: Theme;
  hideKg: boolean;
}) {
  const { n, lang } = useApp();
  const L = useL(W);
  const t = THEMES[theme];
  const {
    weights,
    streak,
    workoutsDone,
    dayNumber,
    program,
    session,
    checkins,
    photoUrl,
  } = useData();
  const { scans, sample } = useInbody(session?.user.id ?? null);
  const demo = !session;
  const day = demo ? 84 : dayNumber;
  const lost = demo ? 6.2 : weights[0] - weights[weights.length - 1];
  const weeks = demo ? 12 : Math.max(1, program.week);
  const work = demo ? 46 : workoutsDone;
  const str = demo ? 9 : streak;
  const first = scans[0];
  const last = scans[scans.length - 1];
  const useScan = (demo || !sample) && first && last && first !== last;
  const muscle =
    useScan && first.smm_kg != null && last.smm_kg != null
      ? last.smm_kg - first.smm_kg
      : null;
  const pbf =
    useScan && first.pbf != null && last.pbf != null
      ? last.pbf - first.pbf
      : null;
  const sgn = (v: number, dg = 1) =>
    n(`${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(dg)}`);
  const ar = lang === "ar";
  // the word under a count agrees with it (1 workout / 2 workouts; Arabic: 3–10 plural, 11+ singular)
  const arForm = (k: number, one: string, two: string, few: string, many: string) => {
    const h = k % 100;
    return k === 2 ? two : h >= 3 && h <= 10 ? few : h >= 11 ? many : one;
  };
  const workLabel = (k: number) => (ar ? arForm(k, "تمرين", "تمرينان", "تمارين", "تمرينًا") : k === 1 ? "workout" : "workouts");
  const streakLabel = (k: number) => (ar ? arForm(k, "يوم متتالٍ", "يومان متتاليان", "أيام متتالية", "يومًا متتاليًا") : "day streak");

  // before/after photos: the first check-in and the latest one
  const withPhoto = checkins.filter((x) => x.photo_front);
  const [urls, setUrls] = useState<{ a?: string; b?: string }>({});
  const pa = withPhoto[0]?.photo_front;
  const pb =
    withPhoto.length > 1 ? withPhoto[withPhoto.length - 1].photo_front : null;
  useEffect(() => {
    if (!pa || !pb) return;
    Promise.all([photoUrl(pa), photoUrl(pb)]).then(([a, b]) =>
      setUrls({ a: a ?? undefined, b: b ?? undefined }),
    );
  }, [pa, pb, photoUrl]);

  const Wd = sc(236);
  const u = (v: number) => (v * Wd) / 236; // design units -> card points

  const stat = (value: string, label: string) => (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        paddingVertical: u(9),
        borderRadius: u(12),
        backgroundColor: t.chip,
      }}
    >
      <Txt v="num" size={19} style={{ color: t.fg }} latin>
        {value}
      </Txt>
      <Txt size={7.5} style={{ color: t.muted, marginTop: u(1) }}>
        {label}
      </Txt>
    </View>
  );

  return (
    <View style={{ flex: 1, padding: u(16), justifyContent: "space-between" }}>
      <Svg
        style={{ position: "absolute", left: 0, top: 0 }}
        width={Wd}
        height={Wd * (16 / 9)}
      >
        <Defs>
          <SvgGrad id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.bg[0]} />
            <Stop offset="1" stopColor={t.bg[1]} />
          </SvgGrad>
        </Defs>
        <Path d={`M0 0H${Wd}V${Wd * (16 / 9)}H0Z`} fill="url(#bg)" />
        {theme === "ink" ? (
          <Path
            d={`M${Wd * 0.2} 0 Q${Wd * 1.1} ${Wd * 0.4} ${Wd} ${Wd * 0.95} V0Z`}
            fill="#D4FF3F"
            opacity={0.06}
          />
        ) : null}
      </Svg>

      {/* top: logo */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Logo
          kind="mark"
          height={u(15)}
          onDark={t.logoDark}
          ink={!t.logoDark}
        />
        <View
          style={{
            borderRadius: 999,
            paddingVertical: u(3),
            paddingHorizontal: u(8),
            backgroundColor: t.chip,
          }}
        >
          <Txt
            w={800}
            latin
            size={7.5}
            style={{ color: t.fg, letterSpacing: u(1) }}
          >
            BBH APP
          </Txt>
        </View>
      </View>

      {kind === "days" ? (
        <View style={{ alignItems: "center" }}>
          <Txt
            v="display"
            size={22}
            style={{ color: t.accent, letterSpacing: ar ? 0 : u(4) }}
          >
            {L("day")}
          </Txt>
          <Txt v="num" latin size={118} style={{ color: t.fg }}>
            {n(day)}
          </Txt>
          <Txt w={700} size={11} style={{ color: t.muted }}>
            {L("ofJourney")}
          </Txt>
          <View
            style={{
              flexDirection: "row",
              gap: u(6),
              marginTop: u(18),
              alignSelf: "stretch",
            }}
          >
            {stat(n(work), workLabel(work))}
            {stat(n(str), streakLabel(str))}
            {hideKg
              ? null
              : stat(
                  n(Math.abs(lost).toFixed(1)),
                  L(lost >= 0 ? "lost" : "gained"),
                )}
          </View>
        </View>
      ) : kind === "progress" ? (
        <View style={{ gap: u(10) }}>
          {hideKg ? (
            <Txt v="num" latin size={64} style={{ color: t.fg }}>
              {L("now", { x: n(day) })}
            </Txt>
          ) : (
            <View>
              <Txt v="num" latin size={76} style={{ color: t.fg }}>
                {sgn(-lost)}
                <Txt v="num" size={26} style={{ color: t.accent }}>
                  {" "}
                  KG
                </Txt>
              </Txt>
              <Txt w={700} size={11} style={{ color: t.muted }}>
                {lang === "ar" ? arCount(weeks, { one: "خلال أسبوع واحد", two: "خلال أسبوعين", few: "خلال {n} أسابيع", many: "خلال {n} أسبوعًا" }, n) : L("inWeeks", { x: n(weeks) })}
              </Txt>
            </View>
          )}
          {hideKg ? null : (
            <Spark
              data={
                demo
                  ? [87.9, 86.8, 86.1, 85.2, 84.6, 83.4, 82.9, 81.7]
                  : weights
              }
              color={t.accent}
              w={u(204)}
              h={u(70)}
            />
          )}
          <View style={{ flexDirection: "row", gap: u(6) }}>
            {muscle != null
              ? stat(`${sgn(muscle)}`, `${L("kg")} ${L("muscle")}`)
              : stat(n(work), workLabel(work))}
            {pbf != null
              ? stat(`${sgn(pbf)}%`, L("bodyFat"))
              : stat(n(str), streakLabel(str))}
          </View>
        </View>
      ) : !demo && !(pa && pb) ? (
        // a real account without two check-in photos yet: no made-up before/after
        <View style={{ alignItems: "center", gap: u(8), paddingHorizontal: u(10) }}>
          <Icon name="cam" size={u(28)} color={t.accent} />
          <Txt w={800} size={13} align="center" style={{ color: t.fg }}>
            {ar ? "أضف صورتين أماميتين لترى قبل / بعد" : "Add two front photos to see your before / after"}
          </Txt>
          <Txt size={9.5} align="center" style={{ color: t.muted, lineHeight: u(14) }}>
            {ar
              ? "أضف صورة أمامية في متابعتك الأولى ثم في متابعة لاحقة، وستظهر المقارنة هنا."
              : "Add a front photo at your first check-in and at a later one, and the comparison shows here."}
          </Txt>
        </View>
      ) : (
        <View style={{ gap: u(8) }}>
          <View style={{ flexDirection: "row", gap: u(6), height: u(250) }}>
            {[urls.a, urls.b].map((uri, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  borderRadius: u(14),
                  overflow: "hidden",
                  backgroundColor: theme === "ink" ? "#1E2125" : "#030A0D",
                  alignItems: "center",
                  justifyContent: "flex-end",
                }}
              >
                {uri ? (
                  <Image
                    source={{ uri }}
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: 0,
                      bottom: 0,
                    }}
                    resizeMode="cover"
                  />
                ) : (
                  <Mannequin
                    bare
                    height={u(230)}
                    opacity={i ? 1 : 0.55}
                    colors={
                      i
                        ? { abs: "#A9CC32", quads: "#D4FF3F", chest: "#D4FF3F" }
                        : {}
                    }
                  />
                )}
                <View
                  style={{
                    position: "absolute",
                    top: u(7),
                    left: u(7),
                    borderRadius: 999,
                    paddingVertical: u(3),
                    paddingHorizontal: u(7),
                    backgroundColor: i ? "#D4FF3F" : "rgba(0,0,0,0.55)",
                  }}
                >
                  <Txt
                    w={800}
                    size={8}
                    style={{ color: i ? "#0B0C0E" : "#F2F3F0" }}
                  >
                    {i ? L("now", { x: n(day) }) : L("before")}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: u(6) }}>
            {hideKg ? stat(n(work), workLabel(work)) : stat(sgn(-lost), L("kg"))}
            {muscle != null
              ? stat(sgn(muscle), `${L("kg")} ${L("muscle")}`)
              : stat(n(str), streakLabel(str))}
          </View>
        </View>
      )}

      {/* bottom: brand line */}
      <View style={{ alignItems: "center", gap: u(3) }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: u(4) }}>
          <Icon name="fire" size={u(10)} color={t.accent} />
          <Txt w={700} size={8.5} style={{ color: t.fg }}>
            {L("tag")}
          </Txt>
        </View>
        <Txt
          w={700}
          latin
          size={8}
          style={{ color: t.muted, letterSpacing: u(0.6) }}
        >
          @bbh.app
        </Txt>
      </View>
    </View>
  );
}

function Spark({
  data,
  color,
  w,
  h,
}: {
  data: number[];
  color: string;
  w: number;
  h: number;
}) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((v, i) => [
    4 + (i * (w - 8)) / Math.max(1, data.length - 1),
    4 + ((max - v) / Math.max(0.1, max - min)) * (h - 8),
  ]);
  return (
    <Svg width={w} height={h}>
      <Polyline
        points={pts.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
