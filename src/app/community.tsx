import { router } from "expo-router";
import { Visual } from "../components/Visual";
import React, { useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import * as ImagePicker from "expo-image-picker";

import { Icon, IconName } from "../components/Icon";
import { Mannequin } from "../components/Mannequin";
import { PostShot, type ShotKind } from "../components/PostShot";
import { type OverlayStat, type ShotLook } from "../components/StoryCamera";
import { postHeadline } from "../data/postCaptions";
import { alternatives } from "../data/sample";
import { Screen } from "../components/Screen";
import { Label, Txt } from "../components/Txt";
import {
  Btn,
  Card,
  IconBtn,
  Pill,
  Press,
  Rise,
  Row,
  success,
  Toggle,
} from "../components/ui";
import {
  cleanCaption,
  Metric,
  Post,
  RankRow,
  ReportReason,
  useCommunity,
} from "../data/community";
import { avatarImage } from "../data/avatars";
import { goBack } from "../data/nav";
import { supportMailto } from "./legal";
import { useL } from "../i18n/local";
import { useApp, useDir } from "../state/app";
import { useData } from "../state/data";
import { sc } from "../theme/scale";

const W = {
  title: ["Community", "المجتمع"],
  sub: [
    "Train together. Compete with yourself and others.",
    "تدرّب مع الآخرين. نافس نفسك ونافسهم.",
  ],
  board: ["Leaderboard", "الترتيب"],
  wall: ["Wall", "الحائط"],
  workouts: ["Workouts", "التمارين"],
  progress: ["Progress", "التقدّم"],
  steps: ["Steps", "الخطوات"],
  calories: ["Calories", "السعرات"],
  thisWeek: ["Last 7 days", "آخر 7 أيام"],
  unitWorkouts: ["training days", "أيام التمرين"],
  unitProgress: ["of the way to goal", "من الطريق إلى الهدف"],
  unitSteps: ["steps / day", "خطوة / يوم"],
  unitCalories: ["kcal / day", "سعرة / يوم"],
  you: ["You", "أنت"],
  empty: [
    "Nobody here yet this week. Be the first.",
    "لا أحد هنا هذا الأسبوع بعد. كن الأول.",
  ],
  healthOff: [
    "Share your Apple Watch / phone steps in Settings above to appear here.",
    "شارك خطوات ساعتك أو هاتفك من الإعدادات بالأعلى لتظهر هنا.",
  ],
  sample: ["Sample", "مثال"],
  more: ["Show more posts", "عرض منشورات أخرى"],
  joinTitle: ["Train together", "تدرّب مع الآخرين"],
  j1: [
    "Weekly leaderboards: workouts, progress, steps and calories",
    "ترتيب أسبوعي: التمارين والتقدّم والخطوات والسعرات",
  ],
  j2: ["A wall of real before / after results", "حائط لنتائج حقيقية قبل وبعد"],
  today: ["Post today", "انشر يومك"],
  todayD: ["Your workout, a meal, your before & after or proof you showed up", "تمرينك أو وجبتك أو صورك قبل وبعد أو دليل على التزامك"],
  kBA: ["Before & after", "قبل وبعد"],
  swipe: ["Swipe: 3 looks", "اسحب: 3 أشكال"],
  newCaption: ["New caption", "عبارة أخرى"],
  pickBefore: ["Before photo", "صورة قبل"],
  pickAfter: ["After photo", "صورة بعد"],
  needBA: ["Add a before and an after photo.", "أضف صورة قبل وصورة بعد."],
  baFrom: ["Your first and latest check-in photos. Tap to use other photos.", "صورتك الأمامية في أول وآخر متابعة. اضغط لاختيار صور أخرى."],
  whichMeal: ["Which meal?", "أي وجبة؟"],
  sSets: ["Sets", "مجموعات"],
  sLifted: ["kg lifted", "كجم مرفوعة"],
  sStreak: ["Days in a row", "أيام متتالية"],
  sKcal: ["kcal", "سعرة"],
  sProtein: ["g protein", "جم بروتين"],
  sCarbs: ["g carbs", "جم نشويات"],
  sWeeks: ["Weeks", "أسابيع"],
  sKg: ["kg", "كجم"],
  sWorkouts: ["Workouts", "تمارين"],
  kWorkout: ["Workout", "تمرين"],
  kMeal: ["Meal", "وجبة"],
  kProof: ["Proof", "دليل"],
  tracked: ["Tracked in BBH", "مسجّل في BBH"],
  addPhoto: ["Add a photo", "أضف صورة"],
  changePhoto: ["Change photo", "غيّر الصورة"],
  needPhoto: ["Add a photo first.", "أضف صورة أولًا."],
  noWorkout: ["Log a workout today first.", "سجّل تمرين اليوم أولًا."],
  limit: ["3 posts a day. Post again tomorrow.", "3 منشورات في اليوم. انشر مجددًا غدًا."],
  wSets: ["{x} sets", "{x} جولة"],
  wKg: ["{x} kg lifted", "{x} كجم مرفوعة"],
  j3: [
    "You choose what others see. Photos only when you post them.",
    "أنت تختار ما يراه الآخرون. الصور فقط عندما تنشرها.",
  ],
  name: ["Name shown to others", "الاسم الظاهر للآخرين"],
  nameHint: ["e.g. Omar Khaled", "مثال: عمر خالد"],
  shareProgress: ["Show my progress to goal (%)", "أظهر نسبة تقدّمي نحو الهدف"],
  shareHealth: ["Show my steps and calories", "أظهر خطواتي وسعراتي"],
  shareHealthD: [
    "From Apple Watch, Apple Health or Health Connect",
    "من Apple Watch أو Apple Health أو Health Connect",
  ],
  rules: [
    "Community rules: be respectful, no nudity, no hate or spam, only your own photos. A reported post is hidden for everyone right away until we review it (within 24 hours), and accounts that break the rules are removed. Posts from people you block are hidden from you.",
    "قواعد المجتمع: الاحترام، لا عُري، لا كراهية أو رسائل مزعجة، وصورك فقط. يُخفى المنشور المُبلَّغ عنه عن الجميع فوراً إلى أن نراجعه (خلال 24 ساعة)، ويُحذف الحساب المخالف. ولا تظهر لك منشورات من تحظرهم.",
  ],
  join: ["Agree and join", "أوافق وأنضم"],
  contact: ["Contact us / Report a problem", "تواصل معنا / أبلغ عن مشكلة"],
  signIn: [
    "Sign in to join the community.",
    "سجّل الدخول للانضمام إلى المجتمع.",
  ],
  shortName: [
    "Use 2 to 24 letters for your name.",
    "استخدم من 2 إلى 24 حرفاً للاسم.",
  ],
  failed: ["Something went wrong. Try again.", "حدث خطأ. حاول مجدداً."],
  settings: ["Privacy", "الخصوصية"],
  leave: ["Leave the community", "غادر المجتمع"],
  save: ["Save", "حفظ"],
  shareBA: ["Post my before / after", "انشر صوري قبل وبعد"],
  willShow: ["Everyone will see: your first and latest front photos, day {d}, {k} kg.", "سيرى الجميع: صورتك الأمامية الأولى والأحدث، واليوم {d}، و{k} كجم."],
  shareBAD: [
    "Your first and latest check-in photos, side by side",
    "صور أول وآخر متابعة جنباً إلى جنب",
  ],
  caption: ["Say something (optional)", "اكتب شيئاً (اختياري)"],
  post: ["Post", "انشر"],
  cancel: ["Cancel", "إلغاء"],
  posted: ["Posted", "نُشر"],
  needPhotos: [
    "You need photos in 2 check-ins first. Nothing was posted.",
    "تحتاج إلى صور في متابعتين أولاً. لم يُنشر شيء.",
  ],
  words: ["Please keep it clean.", "رجاءً التزم بلغة لائقة."],
  day: ["Day {x}", "يوم {x}"],
  before: ["Before", "قبل"],
  after: ["Now", "الآن"],
  respect: ["Respect", "احترام"],
  report: ["Report", "إبلاغ"],
  block: ["Block", "حظر"],
  delete: ["Delete", "حذف"],
  why: ["Why are you reporting this?", "لماذا تبلّغ عن هذا؟"],
  spam: ["Spam", "مزعج"],
  nudity: ["Nudity", "عُري"],
  abuse: ["Abuse", "إساءة"],
  fake: ["Fake result", "نتيجة مزيفة"],
  other: ["Other", "أخرى"],
  reported: [
    "Thanks. The post is hidden for you and will be reviewed.",
    "شكراً. أُخفي المنشور عنك وستتم مراجعته.",
  ],
  blocked: [
    "Blocked. You will not see this person again.",
    "تم الحظر. لن ترى هذا الشخص مجدداً.",
  ],
  ago: ["{x} ago", "منذ {x}"],
  h: ["{x}h", "{x} س"],
  dd: ["{x}d", "{x} ي"],
  m: ["{x}m", "{x} د"],
  kgDown: ["{x} kg", "{x} كجم"],
  muscle: ["{x} kg muscle", "{x} كجم عضل"],
} as const;

type Key = keyof typeof W;
const METRICS: { id: Metric; icon: IconName; label: Key; unit: Key }[] = [
  { id: "workouts", icon: "train", label: "workouts", unit: "unitWorkouts" },
  { id: "progress", icon: "chart", label: "progress", unit: "unitProgress" },
  { id: "steps", icon: "steps", label: "steps", unit: "unitSteps" },
  { id: "calories", icon: "fire", label: "calories", unit: "unitCalories" },
];

const MEDAL = ["#F5C542", "#C9CED6", "#D08B4E"];
const hue = (s: string) =>
  ["#D4FF3F", "#5AB8FF", "#FF7A3D", "#B79CFF", "#4FD1C5", "#F5C542", "#FF5A8A"][
    [...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7
  ];

/** Members who joined with the old short name ("Omar K.") get their first and second name.
 *  Also sends the avatar picked in Profile, so other members see it. */
function useFullName(cm: CM) {
  const { name, avatar, avatarPhoto, avatarSent, set } = useApp();
  const m = cm.member;
  const want = avatar === "photo" ? (avatarPhoto ? `photo:${avatarPhoto}` : null) : avatar ?? null;
  useEffect(() => {
    // sent already, and the server still has one (someone who left and joined again gets it sent again)
    if (!m || cm.demo || !want || (want === avatarSent && m.avatar)) return;
    let live = true;
    cm.setAvatar(avatar === "photo" ? "photo" : want, avatarPhoto).then((err) => {
      if (live && !err) set({ avatarSent: want });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!m, m?.avatar, want, avatarSent]);
  useEffect(() => {
    if (!m || cm.demo) return;
    const parts = (name || "").trim().split(/\s+/);
    if (parts.length < 2) return;
    const old = `${parts[0]} ${parts[1][0]}.`;
    const full = parts.slice(0, 2).join(" ").slice(0, 24);
    if (m.display_name === old && full !== old) {
      cm.join({ display_name: full, share_progress: m.share_progress, share_health: m.share_health });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.display_name, name]);
}

export default function Community() {
  const { c, lang } = useApp();
  const d = useDir();
  const L = useL(W);
  const { session } = useData();
  const cm = useCommunity(session?.user.id ?? null, lang);
  useFullName(cm);
  const [tab, setTab] = useState<"board" | "wall">("board");
  const [settings, setSettings] = useState(false);

  if (cm.member === null || settings)
    return (
      <Join cm={cm} editing={settings} onDone={() => setSettings(false)} />
    );

  return (
    <Screen>
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={26}>
              {L("title")}
            </Txt>
            <Txt size={11} muted>
              {L("sub")}
            </Txt>
          </View>
          {cm.demo ? (
            <Pill>{L("sample")}</Pill>
          ) : (
            <IconBtn
              name="lock"
              onPress={() => setSettings(true)}
              label={L("settings")}
            />
          )}
        </Row>
      </Rise>
      <Rise i={1}>
        <View
          style={{
            flexDirection: d.row,
            padding: 3,
            borderRadius: 999,
            backgroundColor: c.panel2,
          }}
        >
          {(["board", "wall"] as const).map((k) => (
            <Press key={k} style={{ flex: 1 }} onPress={() => setTab(k)}>
              <View
                style={{
                  paddingVertical: sc(9),
                  borderRadius: 999,
                  alignItems: "center",
                  backgroundColor: tab === k ? c.fg : "transparent",
                }}
              >
                <Txt w={800} size={12.5} color={tab === k ? c.bg : c.muted}>
                  {L(k)}
                </Txt>
              </View>
            </Press>
          ))}
        </View>
      </Rise>
      {tab === "board" ? <Board cm={cm} /> : <Wall cm={cm} />}
    </Screen>
  );
}

/** Community inside the Progress tab: leaderboard and wall, no page header. */
export function CommunitySection() {
  const { c } = useApp();
  const d = useDir();
  const L = useL(W);
  const { session } = useData();
  const cm = useCommunity(session?.user.id ?? null, useApp().lang);
  useFullName(cm);
  const [tab, setTab] = useState<"board" | "wall">("board");

  if (cm.member === null)
    return (
      <Rise i={1}>
        <Card highlight>
          <View style={{ gap: sc(8) }}>
            <Icon name="trophy" size={sc(24)} color={c.limeText} />
            <Txt v="display" size={20}>
              {L("title")}
            </Txt>
            <Txt size={12} muted>
              {L("sub")}
            </Txt>
            <Btn
              icon="users"
              title={L("title")}
              onPress={() => router.push("/community" as never)}
            />
          </View>
        </Card>
      </Rise>
    );

  return (
    <>
      <Rise i={1}>
        <Row gap={8}>
          <View
            style={{
              flex: 1,
              flexDirection: d.row,
              padding: 3,
              borderRadius: 999,
              backgroundColor: c.panel2,
            }}
          >
            {(["board", "wall"] as const).map((k) => (
              <Press key={k} style={{ flex: 1 }} onPress={() => setTab(k)}>
                <View
                  style={{
                    paddingVertical: sc(9),
                    borderRadius: 999,
                    alignItems: "center",
                    backgroundColor: tab === k ? c.fg : "transparent",
                  }}
                >
                  <Txt w={800} size={12.5} color={tab === k ? c.bg : c.muted}>
                    {L(k)}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>
          {cm.demo ? (
            <Pill>{L("sample")}</Pill>
          ) : (
            <IconBtn
              name="lock"
              onPress={() => router.push("/community" as never)}
              label={L("settings")}
            />
          )}
        </Row>
      </Rise>
      {tab === "board" ? <Board cm={cm} /> : <Wall cm={cm} />}
    </>
  );
}

type CM = ReturnType<typeof useCommunity>;

function Board({ cm }: { cm: CM }) {
  const { c, n } = useApp();
  const d = useDir();
  const L = useL(W);
  const [metric, setMetric] = useState<Metric>("workouts");
  const [rows, setRows] = useState<RankRow[] | null>(null);
  useEffect(() => {
    let live = true;
    setRows(null);
    cm.board(metric).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [metric, cm]);
  const meta = METRICS.find((m) => m.id === metric)!;
  // big numbers grouped (12,950), progress as a percent; always Western digits
  const fmt = (v: number) =>
    n(
      metric === "progress"
        ? `${Math.max(0, Math.min(100, Math.round(v)))}%`
        : metric === "steps" || metric === "calories"
          ? Math.round(v).toLocaleString("en-US")
          : String(Math.round(v)),
    );
  const top = (rows ?? []).slice(0, 3);
  const health = metric === "steps" || metric === "calories";

  return (
    <>
      <Rise i={2}>
        <View style={{ flexDirection: d.row, gap: sc(6) }}>
          {METRICS.map((m) => {
            const on = m.id === metric;
            return (
              <Press
                key={m.id}
                style={{ flex: 1 }}
                onPress={() => setMetric(m.id)}
              >
                <View
                  style={{
                    alignItems: "center",
                    gap: sc(4),
                    paddingVertical: sc(9),
                    borderRadius: sc(16),
                    backgroundColor: on ? c.lime : c.panel,
                    borderWidth: 1,
                    borderColor: on ? c.lime : c.cardBorder,
                  }}
                >
                  <Icon
                    name={m.icon}
                    size={sc(17)}
                    color={on ? c.onLime : c.muted}
                  />
                  <Txt w={800} size={10.5} color={on ? c.onLime : c.muted}>
                    {L(m.label)}
                  </Txt>
                </View>
              </Press>
            );
          })}
        </View>
      </Rise>

      <Rise i={3}>
        <Card highlight padV={16}>
          <Row between>
            <Label lime>{L("thisWeek")}</Label>
            <Txt size={10.5} muted>
              {L(meta.unit)}
            </Txt>
          </Row>
          {rows && rows.length ? (
            <View
              style={{
                flexDirection: d.row,
                alignItems: "flex-end",
                justifyContent: "center",
                gap: sc(10),
                marginTop: sc(14),
              }}
            >
              {[top[1], top[0], top[2]].map((r, i) =>
                r ? (
                  <View
                    key={r.user_id}
                    style={{ flex: 1, alignItems: "center", gap: sc(5) }}
                  >
                    <View>
                      <Initials
                        name={r.me ? L("you") : r.display_name}
                        av={r.av}
                        me={r.me}
                        size={i === 1 ? 64 : 50}
                        ring={MEDAL[r.rank - 1] ?? c.line}
                      />
                      <View
                        style={{
                          position: "absolute",
                          bottom: -sc(6),
                          alignSelf: "center",
                          width: sc(20),
                          height: sc(20),
                          borderRadius: sc(10),
                          backgroundColor: MEDAL[r.rank - 1] ?? c.line,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Txt v="num" size={11} color="#0B0C0E" latin>
                          {r.rank}
                        </Txt>
                      </View>
                    </View>
                    <Txt
                      w={800}
                      size={12}
                      numberOfLines={1}
                      autoDir
                      align="center"
                      style={{ marginTop: sc(9) }}
                    >
                      {r.me ? L("you") : r.display_name}
                    </Txt>
                    <Txt v="num" size={i === 1 ? 20 : 16} lime>
                      {fmt(r.value)}
                    </Txt>
                    <View
                      style={{
                        width: "100%",
                        height: sc(i === 1 ? 46 : i === 0 ? 30 : 20),
                        borderTopLeftRadius: sc(10),
                        borderTopRightRadius: sc(10),
                        backgroundColor: c.limeSoft,
                      }}
                    />
                  </View>
                ) : (
                  <View key={i} style={{ flex: 1 }} />
                ),
              )}
            </View>
          ) : (
            <Txt size={12} muted style={{ marginTop: sc(10) }}>
              {rows
                ? health && !cm.member?.share_health
                  ? L("healthOff")
                  : L("empty")
                : "…"}
            </Txt>
          )}
        </Card>
      </Rise>

      {rows && rows.length > 3 ? (
        <Rise i={4}>
          <Card padV={4}>
            {rows.slice(3).map((r, i) => (
              <View
                key={r.user_id}
                style={{
                  flexDirection: d.row,
                  alignItems: "center",
                  gap: sc(10),
                  paddingVertical: sc(9),
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: c.line,
                  marginHorizontal: r.me ? -sc(8) : 0,
                  paddingHorizontal: r.me ? sc(8) : 0,
                  borderRadius: r.me ? sc(12) : 0,
                  backgroundColor: r.me ? c.limeSoft : "transparent",
                }}
              >
                <Txt
                  v="num"
                  size={14}
                  muted
                  style={{ width: sc(22) }}
                  align="center"
                  latin
                >
                  {r.rank}
                </Txt>
                <Initials name={r.me ? L("you") : r.display_name} av={r.av} me={r.me} size={30} />
                <Txt
                  w={r.me ? 800 : 700}
                  size={13}
                  style={{ flex: 1 }}
                  numberOfLines={1}
                  autoDir
                  align="start"
                >
                  {r.me ? L("you") : r.display_name}
                </Txt>
                <Txt v="num" size={15}>
                  {fmt(r.value)}
                </Txt>
              </View>
            ))}
          </Card>
        </Rise>
      ) : null}
    </>
  );
}

function Wall({ cm }: { cm: CM }) {
  const L = useL(W);
  // Only a few posts are drawn at a time: each one holds a full-width photo (two for before & after), and
  // drawing all 40 at once used so much memory that iPhones closed the app (Dec 22 crash fix).
  const { c } = useApp();
  const [shown, setShown] = useState(6);
  // before & after now lives in "Post today" with workout, meal and proof
  return (
    <>
      <PostToday cm={cm} />
      {cm.posts.slice(0, shown).map((p, i) => (
        <Rise key={p.id} i={3 + Math.min(i, 3)}>
          <PostCard p={p} cm={cm} />
        </Rise>
      ))}
      {cm.posts.length > shown ? (
        <Pressable
          onPress={() => setShown((n) => n + 6)}
          accessibilityRole="button"
          hitSlop={8}
          style={{ alignSelf: 'center', marginTop: sc(6), paddingVertical: sc(12), paddingHorizontal: sc(22) }}
        >
          <Txt size={13} w={700} color={c.limeText}>
            {L("more")}
          </Txt>
        </Pressable>
      ) : null}
      {cm.posts.length === 0 ? (
        <View style={{ alignItems: "center", gap: sc(10), marginTop: sc(10) }}>
          <Visual name="community-empty" ratio={4 / 5} radius={18} style={{ width: sc(170) }} />
          <Txt size={12} muted align="center">
            {L("empty")}
          </Txt>
        </View>
      ) : null}
    </>
  );
}

function PostCard({ p, cm }: { p: Post; cm: CM }) {
  const { c, n, showToast } = useApp();
  const d = useDir();
  const L = useL(W);
  const [menu, setMenu] = useState<"none" | "menu" | "report">("none");
  const mins = Math.max(
    1,
    Math.round((Date.now() - Date.parse(p.created_at)) / 60000),
  );
  const ago =
    mins < 60
      ? L("m", { x: n(mins) })
      : mins < 1440
        ? L("h", { x: n(Math.round(mins / 60)) })
        : L("dd", { x: n(Math.round(mins / 1440)) });
  const reasons: ReportReason[] = ["spam", "nudity", "abuse", "fake", "other"];
  return (
    <Card pad={12}>
      <View style={{ flexDirection: d.row, alignItems: "center", gap: sc(10) }}>
        <Initials name={p.name} av={p.av} me={p.mine} size={36} />
        <View style={{ flex: 1 }}>
          <Txt w={800} size={13.5} autoDir align="start">
            {p.name}
          </Txt>
          <Txt size={10.5} muted>
            {p.stats.days ? `${L("day", { x: n(p.stats.days) })} · ` : ""}
            {L("ago", { x: ago })}
          </Txt>
        </View>
        <Press
          onPress={() => setMenu(menu === "none" ? "menu" : "none")}
          accessibilityLabel={L("report")}
        >
          <View style={{ padding: sc(6) }}>
            <Icon
              name={p.mine ? "trash" : "flag"}
              size={sc(16)}
              color={c.muted}
            />
          </View>
        </Press>
      </View>

      {menu !== "none" ? (
        <View
          style={{
            marginTop: sc(8),
            padding: sc(10),
            borderRadius: sc(12),
            backgroundColor: c.panel2,
            gap: sc(8),
          }}
        >
          {p.mine ? (
            <Btn
              small
              ghost
              icon="trash"
              title={L("delete")}
              onPress={async () => {
                if (await cm.remove(p)) showToast(L("failed"));
              }}
            />
          ) : menu === "menu" ? (
            <Row gap={8}>
              <Btn
                small
                ghost
                icon="flag"
                title={L("report")}
                onPress={() => setMenu("report")}
              />
              <Btn
                small
                ghost
                icon="ban"
                title={L("block")}
                onPress={() => {
                  cm.block(p);
                  showToast(L("blocked"));
                }}
              />
            </Row>
          ) : (
            <>
              <Txt w={700} size={12}>
                {L("why")}
              </Txt>
              <View
                style={{ flexDirection: d.row, flexWrap: "wrap", gap: sc(6) }}
              >
                {reasons.map((r) => (
                  <Pill
                    key={r}
                    big
                    onPress={async () => {
                      // "hidden" only once the report is really saved
                      if (await cm.report(p, r)) return showToast(L("failed"));
                      showToast(L("reported"));
                    }}
                  >
                    {L(r)}
                  </Pill>
                ))}
              </View>
            </>
          )}
        </View>
      ) : null}

      {p.caption ? (
        <Txt size={13} autoDir style={{ marginTop: sc(10), lineHeight: sc(19) }}>
          {p.caption}
        </Txt>
      ) : null}

      {p.kind === "before_after" && p.stats.shot && p.after ? (
        <Image source={{ uri: p.after }} style={{ width: "100%", aspectRatio: 4 / 5, borderRadius: sc(14), marginTop: sc(10) }} resizeMode="cover" />
      ) : p.kind === "before_after" ? (
        <View
          style={{
            flexDirection: d.row,
            gap: sc(6),
            height: sc(210),
            marginTop: sc(10),
          }}
        >
          {[p.before, p.after].map((uri, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                borderRadius: sc(14),
                overflow: "hidden",
                backgroundColor: c.mode === "dark" ? "#1E2125" : "#030A0D",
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
                  height={sc(196)}
                  opacity={i ? 1 : 0.55}
                  colors={
                    i
                      ? { abs: "#A9CC32", chest: "#D4FF3F", quads: "#D4FF3F" }
                      : {}
                  }
                />
              )}
              <View
                style={{
                  position: "absolute",
                  top: sc(7),
                  [i ? "right" : "left"]: sc(7),
                  borderRadius: 999,
                  paddingVertical: sc(3),
                  paddingHorizontal: sc(8),
                  backgroundColor: i ? c.lime : "rgba(0,0,0,0.55)",
                }}
              >
                <Txt w={800} size={9.5} color={i ? c.onLime : "#F2F3F0"}>
                  {L(i ? "after" : "before")}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      ) : p.kind === "workout" || p.kind === "meal" || p.kind === "proof" ? (
        <TodayPost p={p} />
      ) : (
        <View
          style={{
            marginTop: sc(10),
            paddingVertical: sc(18),
            borderRadius: sc(14),
            backgroundColor: c.limeSoft,
            alignItems: "center",
          }}
        >
          <Icon name="medal" size={sc(26)} color={c.limeText} />
          <Txt v="display" size={22} style={{ marginTop: sc(4) }}>
            {L("day", { x: n(p.stats.days ?? 1) })}
          </Txt>
        </View>
      )}

      <Row between style={{ marginTop: sc(10) }}>
        <Row gap={6}>
          {p.stats.kg ? (
            // lime when the weight went the way of the goal (gaining while cutting = orange)
            <Pill
              lime
              warn={p.stats.goal === "muscle" ? p.stats.kg < 0 : p.stats.kg > 0}
            >
              {L("kgDown", {
                x: `\u2066${p.stats.kg > 0 ? "+" : "−"}${Math.abs(p.stats.kg).toFixed(1)}\u2069`,
              })}
            </Pill>
          ) : null}
          {p.stats.muscle ? (
            <Pill lime warn={p.stats.muscle < 0}>
              {L("muscle", { x: `\u2066${p.stats.muscle > 0 ? "+" : ""}${p.stats.muscle.toFixed(1)}\u2069` })}
            </Pill>
          ) : null}
        </Row>
        <Press onPress={() => cm.cheer(p)} accessibilityLabel={L("respect")}>
          <View
            style={{
              flexDirection: d.row,
              alignItems: "center",
              gap: sc(5),
              borderRadius: 999,
              paddingVertical: sc(6),
              paddingHorizontal: sc(11),
              backgroundColor: p.cheered ? c.lime : c.panel2,
            }}
          >
            <Icon
              name="fire"
              size={sc(14)}
              color={p.cheered ? c.onLime : c.orange}
            />
            <Txt w={800} size={11.5} color={p.cheered ? c.onLime : c.fg}>
              {n(p.cheers)}
            </Txt>
          </View>
        </Press>
      </Row>
    </Card>
  );
}

function Initials({
  name,
  size,
  ring,
  av,
  me,
}: {
  name: string;
  size: number;
  ring?: string;
  /** their avatar: an icon id ('m01'...) or a link to their photo */
  av?: string | null;
  /** my own row: show the avatar I picked on this phone */
  me?: boolean;
}) {
  const { avatar, avatarPhoto } = useApp();
  const s = sc(size);
  const mine = me ? (avatar === "photo" ? avatarPhoto : avatar) : null;
  const pick = mine ?? av;
  const icon = avatarImage(pick);
  const uri = !icon && pick && /^(https?|file|blob|data|ph|content):/.test(pick) ? pick : null;
  if (icon || uri)
    return (
      <View
        style={{
          width: s,
          height: s,
          borderRadius: s / 2,
          backgroundColor: "#030A0D",
          borderWidth: ring ? 2.5 : 1.5,
          borderColor: ring ?? "#FC931F",
          overflow: "hidden",
        }}
      >
        <Image source={icon ?? { uri: uri! }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
      </View>
    );
  const col = hue(name);
  // Arabic letters join together, so Arabic names show one letter
  const arabic = /[\u0600-\u06FF]/.test(name);
  const letters = arabic
    ? name.trim()[0]
    : name
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
  return (
    <View
      style={{
        width: s,
        height: s,
        borderRadius: s / 2,
        backgroundColor: `${col}2E`,
        borderWidth: ring ? 2.5 : 0,
        borderColor: ring,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Txt w={800} size={size * 0.36} color={col}>
        {letters}
      </Txt>
    </View>
  );
}

function Join({
  cm,
  editing,
  onDone,
}: {
  cm: CM;
  editing: boolean;
  onDone: () => void;
}) {
  const { c, name: myName, showToast, lang } = useApp();
  const d = useDir();
  const L = useL(W);
  const first = (myName || "").trim().split(/\s+/);
  // first and second name (e.g. "Omar Khaled"), as the owner asked
  const suggested = first.slice(0, 2).join(" ").slice(0, 24);
  const [name, setName] = useState(cm.member?.display_name ?? suggested);
  const [sp, setSp] = useState(cm.member?.share_progress ?? true);
  const [sh, setSh] = useState(cm.member?.share_health ?? false);
  const bullet = (icon: IconName, text: string) => (
    <View style={{ flexDirection: d.row, alignItems: "center", gap: sc(10) }}>
      <View
        style={{
          width: sc(30),
          height: sc(30),
          borderRadius: sc(10),
          backgroundColor: c.limeSoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={sc(15)} color={c.limeText} />
      </View>
      <Txt size={12.5} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
  return (
    <Screen
      footer={
        <View style={{ paddingHorizontal: sc(18), gap: sc(8) }}>
          <Btn
            glow={!editing}
            icon={editing ? "check" : "users"}
            title={L(editing ? "save" : "join")}
            onPress={async () => {
              if (cm.demo) return showToast(L("signIn"));
              const nm = name.trim();
              if (nm.length < 2 || nm.length > 24)
                return showToast(L("shortName"));
              if (!cleanCaption(nm))
                return showToast(lang === "ar" ? "اختر اسمًا آخر للعرض." : "Please pick another display name.");
              const err = await cm.join({
                display_name: nm,
                share_progress: sp,
                share_health: sh,
              });
              if (err)
                return showToast(
                  L(err === "not_signed_in" ? "signIn" : "failed"),
                );
              success();
              onDone();
            }}
          />
          {editing ? (
            <Btn
              ghost
              title={L("leave")}
              onPress={async () => {
                if (await cm.leave()) return showToast(L("failed"));
                onDone();
                router.back();
              }}
            />
          ) : null}
        </View>
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={editing ? onDone : goBack} />
          <Txt v="display" size={24}>
            {L(editing ? "settings" : "title")}
          </Txt>
        </Row>
      </Rise>
      {!editing ? (
        <Rise i={1}>
          <Card highlight padV={18}>
            <Txt v="display" size={26}>
              {L("joinTitle")}
            </Txt>
            <View style={{ gap: sc(10), marginTop: sc(12) }}>
              {bullet("trophy", L("j1"))}
              {bullet("swap", L("j2"))}
              {bullet("lock", L("j3"))}
            </View>
          </Card>
        </Rise>
      ) : null}
      <Rise i={2}>
        <Card>
          <Txt w={700} size={12} muted>
            {L("name")}
          </Txt>
          <TextInput
            value={name}
            onChangeText={(v) => setName(v.slice(0, 24))}
            placeholder={L("nameHint")}
            placeholderTextColor={c.muted}
            style={{
              marginTop: sc(6),
              padding: sc(11),
              borderRadius: sc(12),
              backgroundColor: c.panel2,
              color: c.fg,
              fontFamily:
                lang === "ar" ? "Cairo_600SemiBold" : "Inter_600SemiBold",
              fontSize: sc(14),
              textAlign: d.start,
            }}
          />
          <View
            style={{
              height: 1,
              backgroundColor: c.line,
              marginVertical: sc(12),
            }}
          />
          <Row between>
            <Txt w={700} size={13} style={{ flex: 1 }}>
              {L("shareProgress")}
            </Txt>
            <Toggle on={sp} onChange={setSp} label={L("shareProgress")} />
          </Row>
          <Row between style={{ marginTop: sc(12) }}>
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {L("shareHealth")}
              </Txt>
              <Txt size={10.5} muted>
                {L("shareHealthD")}
              </Txt>
            </View>
            <Toggle on={sh} onChange={setSh} label={L("shareHealth")} />
          </Row>
        </Card>
      </Rise>
      <Rise i={3}>
        <Txt
          size={10.5}
          muted
          style={{ lineHeight: sc(16), paddingHorizontal: sc(4) }}
        >
          {L("rules")}
        </Txt>
        <Press
          onPress={() => Linking.openURL(supportMailto("Community"))}
          accessibilityLabel={L("contact")}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Txt size={11.5} w={700} lime style={{ paddingHorizontal: sc(4), textDecorationLine: "underline" }}>
            {L("contact")}
          </Txt>
        </Press>
      </Rise>
    </Screen>
  );
}

/** "Post today": a workout, a meal, a before & after or proof, drawn like the Win Shot
 * (logo, the day, its numbers, a headline you can swap, 3 looks to swipe). Max 3 a day. */
function PostToday({ cm }: { cm: CM }) {
  const { c, showToast, lang, goal, mealsDone, mealSwap } = useApp();
  const d = useDir();
  const L = useL(W);
  const { week, todaySets, streak, workoutsDone, dayNumber, checkins, photoUrl, weights, meals, planMeals } = useData();
  const ar = lang === "ar";
  const [kind, setKind] = useState<ShotKind | null>(null);
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [ba, setBa] = useState<{ before: string | null; after: string | null; own: boolean }>({ before: null, after: null, own: false });
  const [mealId, setMealId] = useState<string | null>(null);
  const [look, setLook] = useState<ShotLook>(0);
  const [line, setLine] = useState(0);
  const [busy, setBusy] = useState(false);
  const [cw, setCw] = useState(0);
  const shots = useRef<any[]>([]);

  // today's logged sets, from the plan day they belong to. Each exercise counts once: the same
  // exercise sits in several plan days, and must not be added again for each of them
  let sets = 0;
  let lifted = 0;
  let title = "";
  const counted = new Set<string>();
  for (const day of week) {
    let daySets = 0;
    for (const e of [...day.exercises, ...(day.abs ?? [])]) {
      if (counted.has(e.id)) continue;
      counted.add(e.id);
      const done = todaySets(e.id);
      daySets += done.length;
      lifted += done.reduce((a, x) => a + x.kg * x.reps, 0);
    }
    if (daySets > 0 && !title) title = ar ? day.ar : day.en;
    sets += daySets;
  }
  lifted = Math.round(lifted);

  // today's meals with the person's swaps; the first eaten one is picked by default
  const todayMeals = meals.meals.map((m) => {
    const alts = alternatives(planMeals.meals.find((r) => r.id === m.id));
    const pick = mealSwap[m.id];
    return { ...m, ...(pick != null && alts[pick] ? alts[pick] : {}), slot: m.id };
  });
  const meal = todayMeals.find((m) => m.slot === mealId) ?? todayMeals.find((m) => mealsDone[m.slot]) ?? todayMeals[0];

  // before & after: first and latest check-in front photos, unless the person picked their own
  const withPhoto = checkins.filter((x) => x.photo_front);
  const kgNow = weights.length > 1 ? Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10 : 0;
  useEffect(() => {
    if (kind !== "before_after" || ba.own || ba.before) return;
    if (withPhoto.length < 2) return;
    let live = true;
    Promise.all([photoUrl(withPhoto[0].photo_front!), photoUrl(withPhoto[withPhoto.length - 1].photo_front!)]).then(([a, b]) => {
      if (live) setBa({ before: a, after: b, own: false });
    });
    return () => {
      live = false;
    };
  }, [kind, withPhoto.length]);

  const fmt = (x: number) => x.toLocaleString("en-US");
  const stats: OverlayStat[] =
    kind === "workout"
      ? [
          { value: fmt(sets), label: L("sSets") },
          { value: fmt(lifted), label: L("sLifted") },
          ...(streak > 1 ? [{ value: String(streak), label: L("sStreak") }] : []),
        ]
      : kind === "meal" && meal
        ? [
            { value: fmt(Math.round(meal.kcal)), label: L("sKcal") },
            { value: String(Math.round(meal.protein)), label: L("sProtein") },
            { value: String(Math.round(meal.carbs)), label: L("sCarbs") },
          ]
        : kind === "before_after"
          ? [
              ...(kgNow ? [{ value: `${kgNow > 0 ? "+" : "−"}${Math.abs(kgNow).toFixed(1)}`, label: L("sKg") }] : []),
              { value: String(Math.max(1, Math.ceil(dayNumber / 7))), label: L("sWeeks") },
            ]
          : [
              ...(streak > 0 ? [{ value: String(streak), label: L("sStreak") }] : []),
              { value: fmt(workoutsDone), label: L("sWorkouts") },
            ];
  const tag =
    kind === "workout" ? title || L("kWorkout") : kind === "meal" && meal ? (ar ? meal.ar : meal.en) : kind === "proof" ? L("kProof") : undefined;
  const headline = kind ? postHeadline(kind, ar ? "ar" : "en", line) : "";

  function choose(k: ShotKind) {
    setKind(kind === k ? null : k);
    setLine((x) => x + 3);
  }

  async function pick(camera: boolean, which?: "before" | "after") {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: which ? [2, 5] : [4, 5] };
    let res: ImagePicker.ImagePickerResult;
    try {
      if (camera) await ImagePicker.requestCameraPermissionsAsync();
      res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    } catch {
      res = await ImagePicker.launchImageLibraryAsync(opts);
    }
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;
    if (which) setBa((x) => ({ ...x, [which]: uri, own: true }));
    else setPhoto(uri);
  }

  async function post() {
    if (!kind || busy) return;
    if (cm.demo) return showToast(L("signIn"));
    if (kind === "workout" && sets === 0) return showToast(L("noWorkout"));
    if (kind === "before_after" && (!ba.before || !ba.after)) return showToast(L("needBA"));
    if ((kind === "meal" || kind === "proof") && !photo) return showToast(L("needPhoto"));
    setBusy(true);
    // the designed picture, exactly as shown, at 1080 x 1350
    let uri: string | null = null;
    try {
      const v = shots.current[look];
      if (v && Platform.OS !== "web") uri = await captureRef(v as never, { format: "jpg", quality: 0.9, width: 1080, height: 1350, result: "tmpfile" });
    } catch {
      uri = null;
    }
    if (!uri && kind === "before_after") {
      setBusy(false);
      return showToast(L("failed"));
    }
    const shot = !!uri;
    const base = { shot, days: dayNumber };
    const st =
      kind === "workout"
        ? { ...base, tracked: true, title, sets, lifted }
        : kind === "meal"
          ? { ...base, kcal: meal ? Math.round(meal.kcal) : undefined }
          : kind === "before_after"
            ? { ...base, kg: kgNow || undefined, goal }
            : base;
    const err = await cm.postToday(kind, caption.trim(), uri ?? photo, st);
    setBusy(false);
    if (err === "words") return showToast(L("words"));
    if (err === "limit") return showToast(L("limit"));
    if (err) return showToast(L("failed"));
    success();
    setKind(null);
    setCaption("");
    setPhoto(null);
    setBa({ before: null, after: null, own: false });
    showToast(L("posted"));
  }

  const kinds: { k: ShotKind; icon: IconName; label: string }[] = [
    { k: "workout", icon: "train" as IconName, label: L("kWorkout") },
    { k: "meal", icon: "food" as IconName, label: L("kMeal") },
    { k: "before_after", icon: "image" as IconName, label: L("kBA") },
    { k: "proof", icon: "cam" as IconName, label: L("kProof") },
  ];
  const canShow = kind === "workout" || (kind === "before_after" ? !!(ba.before && ba.after) : !!photo);

  return (
    <Rise i={2}>
      <Card>
        <Txt w={800} size={14}>
          {L("today")}
        </Txt>
        <Txt size={11} muted>
          {L("todayD")}
        </Txt>
        <View style={{ flexDirection: d.row, gap: sc(6), marginTop: sc(10) }}>
          {kinds.map((x) => (
            <Press key={x.k} onPress={() => choose(x.k)} style={{ flex: 1 }} accessibilityLabel={x.label}>
              <View
                style={{
                  alignItems: "center",
                  gap: sc(4),
                  paddingVertical: sc(10),
                  paddingHorizontal: sc(2),
                  borderRadius: sc(14),
                  backgroundColor: kind === x.k ? c.lime : c.panel2,
                }}
              >
                <Icon name={x.icon} size={sc(18)} color={kind === x.k ? c.onLime : c.fg} />
                <Txt w={700} size={11} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} color={kind === x.k ? c.onLime : c.fg}>
                  {x.label}
                </Txt>
              </View>
            </Press>
          ))}
        </View>
        {kind ? (
          <View style={{ marginTop: sc(10), gap: sc(8) }} onLayout={(e) => setCw(Math.floor(e.nativeEvent.layout.width))}>
            {kind === "meal" && todayMeals.length > 1 ? (
              <>
                <Txt size={11} w={700} muted>
                  {L("whichMeal")}
                </Txt>
                <View style={{ flexDirection: d.row, flexWrap: "wrap", gap: sc(6) }}>
                  {todayMeals.map((m) => (
                    <Pill key={m.slot} lime={m.slot === meal?.slot} onPress={() => setMealId(m.slot)}>
                      {ar ? m.ar : m.en}
                    </Pill>
                  ))}
                </View>
              </>
            ) : null}
            {kind === "before_after" ? (
              <>
                <Txt size={11} muted>
                  {L("baFrom")}
                </Txt>
                <Row gap={8}>
                  <Btn small ghost icon="image" title={L("pickBefore")} onPress={() => pick(false, "before")} />
                  <Btn small ghost icon="image" title={L("pickAfter")} onPress={() => pick(false, "after")} />
                </Row>
              </>
            ) : null}
            {canShow && cw > 0 ? (
              <View>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={(e) => {
                    const i = Math.round(e.nativeEvent.contentOffset.x / cw);
                    setLook(Math.max(0, Math.min(2, i)) as ShotLook);
                  }}
                  onScroll={Platform.OS === "web" ? (e) => setLook(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / cw))) as ShotLook) : undefined}
                  scrollEventThrottle={64}
                  style={{ width: cw, borderRadius: sc(14) }}
                >
                  {([0, 1, 2] as ShotLook[]).map((lk) => (
                    <PostShot
                      key={lk}
                      ref={(v) => {
                        shots.current[lk] = v;
                      }}
                      w={cw}
                      kind={kind}
                      photo={photo}
                      before={ba.before}
                      after={ba.after}
                      look={lk}
                      headline={headline}
                      day={String(dayNumber)}
                      stats={stats}
                      tag={tag}
                    />
                  ))}
                </ScrollView>
                <Row between gap={8} style={{ marginTop: sc(8) }}>
                  <Row gap={5} style={{ flex: 1 }}>
                    {[0, 1, 2].map((i) => (
                      <View key={i} style={{ width: sc(i === look ? 16 : 6), height: sc(6), borderRadius: sc(3), backgroundColor: i === look ? c.lime : c.line }} />
                    ))}
                    <Txt size={10.5} muted numberOfLines={1} style={{ marginStart: sc(4), flexShrink: 1 }}>
                      {L("swipe")}
                    </Txt>
                  </Row>
                  <Pill onPress={() => setLine((x) => x + 1)}>{`↻ ${L("newCaption")}`}</Pill>
                </Row>
              </View>
            ) : null}
            {kind !== "before_after" ? (
              <Row gap={8}>
                <Btn small ghost icon="cam" title={photo ? L("changePhoto") : L("addPhoto")} onPress={() => pick(true)} />
                <Btn small ghost icon="image" title="" onPress={() => pick(false)} />
              </Row>
            ) : null}
            <TextInput
              value={caption}
              onChangeText={(v) => setCaption(v.slice(0, 280))}
              placeholder={L("caption")}
              placeholderTextColor={c.muted}
              multiline
              style={{
                minHeight: sc(52),
                padding: sc(10),
                borderRadius: sc(12),
                backgroundColor: c.panel2,
                color: c.fg,
                fontFamily: "Inter_500Medium",
                fontSize: sc(13),
                textAlign: d.start,
                textAlignVertical: "top",
              }}
            />
            <Btn small stretch icon="send" title={busy ? "…" : L("post")} onPress={post} />
          </View>
        ) : null}
      </Card>
    </Rise>
  );
}

/** A workout / meal / proof post in the feed. */
function TodayPost({ p }: { p: Post }) {
  const { c, n } = useApp();
  const L = useL(W);
  const label = p.kind === "workout" ? L("kWorkout") : p.kind === "meal" ? L("kMeal") : L("kProof");
  return (
    <View style={{ marginTop: sc(10), gap: sc(8) }}>
      {p.after ? (
        <Image
          source={{ uri: p.after }}
          style={p.stats.shot ? { width: "100%", aspectRatio: 4 / 5, borderRadius: sc(14) } : { width: "100%", height: sc(260), borderRadius: sc(14) }}
          resizeMode="cover"
        />
      ) : null}
      {p.kind === "workout" && p.stats.sets && !p.stats.shot ? (
        <View style={{ padding: sc(12), borderRadius: sc(14), backgroundColor: c.limeSoft }}>
          <Txt w={800} size={14}>
            {p.stats.title || label}
          </Txt>
          <Txt size={12} muted>
            {`${L("wSets", { x: n(p.stats.sets) })} · ${L("wKg", { x: n((p.stats.lifted ?? 0).toLocaleString("en-US")) })}`}
          </Txt>
        </View>
      ) : null}
      <Row gap={6}>
        <Pill>{label}</Pill>
        {p.stats.tracked ? <Pill lime>{`✓ ${L("tracked")}`}</Pill> : null}
      </Row>
    </View>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
