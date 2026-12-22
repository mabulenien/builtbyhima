import * as ImagePicker from "expo-image-picker";
import { router, useIsFocused } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { daysSince } from "../data/coach";
import { useK } from "../i18n/coach";
import { useApp, useDir } from "../state/app";
import { useThread, type ProgressCard } from "../state/coach";
import { useData } from "../state/data";
import { supabase } from "../lib/supabase";
import { startTour } from "../state/tour";
import { Spot } from "./Tour";
import { sc } from "../theme/scale";
import { useWhen } from "./CoachUI";
import { Btn } from "./ui";
import { Icon } from "./Icon";
import { TAB_SPACE } from "./Screen";
import { Txt } from "./Txt";
import { Press, thud } from "./ui";
import { previewOf, RecordBar, VoiceBubble } from "./Voice";

/** The direction of a text from its first strong letter (Arabic/Hebrew = right to left). */
export function textDir(body: string): "rtl" | "ltr" | null {
  const m = body.match(/[A-Za-z\u00C0-\u024F\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/);
  if (!m) return null;
  return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(m[0]) ? "rtl" : "ltr";
}

/** A computer (mouse and keyboard): Enter sends, Shift+Enter makes a new line. */
const enterSends =
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

/**
 * One live conversation: the messages, day by day, and the box to write in.
 * The client's Coach tab and the coach's chat screen are both this.
 */
export function Chat({
  clientId,
  header,
  empty,
  locked,
  lockedAction,
  tabs,
}: {
  clientId: string | null;
  header: React.ReactNode;
  empty: string;
  /** shown instead of the writing box */ locked?: string;
  /** a button under the locked note, so it is never a dead end */ lockedAction?: { label: string; onPress: () => void };
  /** leave room for the floating tab bar */ tabs?: boolean;
}) {
  const { c, rtl, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const insets = useSafeAreaInsets();
  const { msgs, ready, send, sendVoice, sendPhoto, sendCard, me } = useThread(
    locked ? null : clientId,
  );
  const data = useData();
  const [attach, setAttach] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const isClient = !!me && clientId === me;
  const ar = rtl;

  const pickPhoto = async (camera: boolean) => {
    setAttach(false);
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 0.8,
    };
    try {
      let res: ImagePicker.ImagePickerResult;
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        res = perm.granted
          ? await ImagePicker.launchCameraAsync(opts)
          : await ImagePicker.launchImageLibraryAsync(opts);
      } else res = await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets[0]) {
        thud();
        sendPhoto(res.assets[0].uri);
      }
    } catch {
      const res = await ImagePicker.launchImageLibraryAsync(opts).catch(
        () => null,
      );
      if (res && !res.canceled && res.assets[0]) sendPhoto(res.assets[0].uri);
    }
  };
  const progressCard = (): ProgressCard => {
    const w = data.weights;
    return {
      day: data.dayNumber,
      week: data.program.week,
      weight: w[w.length - 1],
      change: Math.round((w[w.length - 1] - w[0]) * 10) / 10,
      streak: data.streak,
      workouts: data.workoutsDone,
    };
  };
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const focused = useIsFocused();
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKb(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKb(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const submit = () => {
    if (!text.trim()) return;
    thud();
    send(text);
    setText("");
  };

  // "Seen" goes under the last message of mine that the other side has read
  const lastSeen = [...msgs]
    .reverse()
    .find((m) => m.sender_id === me && m.read_at && !m.state)?.id;
  const lastMine = [...msgs].reverse().find((m) => m.sender_id === me)?.id;
  // Only the newest messages are drawn (more on tap): a long chat with many photos drew all 300 at once
  // and used so much memory that iPhones closed the app (Dec 22 crash fix).
  const [showN, setShowN] = useState(60);
  const keepPlace = useRef(false);
  const from = Math.max(0, msgs.length - showN);
  const welcomeId = msgs.find((m) => m.sender_id !== me && (m.body.startsWith("Welcome to 1-on-1 coaching") || m.body.startsWith("أهلًا بك في التدريب الخاص")))?.id;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={{
          paddingHorizontal: sc(16),
          paddingTop: sc(6),
          paddingBottom: sc(10),
          borderBottomWidth: 1,
          borderBottomColor: c.line,
        }}
      >
        {header}
      </View>

      <ScrollView
        ref={scroll}
        scrollsToTop={focused}
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: sc(16),
          paddingTop: sc(12),
          paddingBottom: sc(12),
          gap: sc(4),
        }}
        onContentSizeChange={() => {
          // "Show earlier" keeps your place; anything else (open, new message) goes to the newest
          if (keepPlace.current) {
            keepPlace.current = false;
            return;
          }
          scroll.current?.scrollToEnd({ animated: false });
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {locked || (ready && msgs.length === 0) ? (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: sc(24),
              gap: sc(10),
            }}
          >
            <View
              style={{
                width: sc(46),
                height: sc(46),
                borderRadius: sc(23),
                backgroundColor: c.panel2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="coach" size={sc(20)} color={c.muted} />
            </View>
            <Txt
              size={12.5}
              muted
              align="center"
              style={{ lineHeight: sc(19) }}
            >
              {locked ?? empty}
            </Txt>
            {locked && lockedAction ? (
              <Btn small title={lockedAction.label} onPress={lockedAction.onPress} style={{ marginTop: sc(6) }} />
            ) : null}
          </View>
        ) : null}
        {from > 0 ? (
          <Pressable
            onPress={() => {
              keepPlace.current = true;
              setShowN((n) => n + 60);
            }}
            accessibilityRole="button"
            hitSlop={8}
            style={{ alignSelf: "center", paddingVertical: sc(10), paddingHorizontal: sc(18) }}
          >
            <Txt size={12.5} muted>
              {rtl ? "عرض الرسائل الأقدم" : "Show earlier messages"}
            </Txt>
          </Pressable>
        ) : null}
        {msgs.slice(from).map((m, j) => {
          // Hima's welcome: the guided tour points at it
          const i = from + j;
          const mine = m.sender_id === me;
          const prev = msgs[i - 1];
          const newDay =
            !prev || daysSince(prev.created_at) !== daysSince(m.created_at);
          const joined = !newDay && prev && prev.sender_id === m.sender_id;
          const r = sc(17);
          // the "tail" corner sits on the sender's side
          const tailLeft = mine === rtl;
          return (
            <Spot key={m.id} id={m.id === welcomeId ? "chat.welcome" : `msg:${m.id}`} style={{ marginTop: joined ? 0 : sc(6) }}>
              {newDay ? (
                <Txt
                  size={10.5}
                  muted
                  align="center"
                  style={{ marginBottom: sc(8), marginTop: i ? sc(6) : 0 }}
                >
                  {when.day(m.created_at)}
                </Txt>
              ) : null}
              {(() => {
                const bubble = (
                  <>
                    <View
                      style={{
                        backgroundColor: mine ? c.lime : c.panel2,
                        opacity: m.state === "sending" ? 0.6 : 1,
                        paddingVertical: sc(8),
                        paddingHorizontal: sc(12),
                        borderTopLeftRadius: r,
                        borderTopRightRadius: r,
                        borderBottomLeftRadius: tailLeft ? 5 : r,
                        borderBottomRightRadius: tailLeft ? r : 5,
                        borderWidth: m.state === "failed" ? 1.5 : 0,
                        borderColor: c.red,
                      }}
                    >
                      {m.kind === "voice" ? (
                        <VoiceBubble msg={m} mine={mine} />
                      ) : m.kind === "photo" ? (
                        <PhotoBubble
                          path={m.image_path ?? null}
                          local={m.local_uri}
                          onOpen={setViewer}
                        />
                      ) : m.kind === "card" ? (
                        <CardBubble body={m.body} mine={mine} />
                      ) : (
                        (() => {
                          // follow the message's own language, so "Hi coach!" in the Arabic app
                          // keeps its "!" at the end (and Arabic in the English app reads right to left)
                          const dir = textDir(m.body) ?? (rtl ? "rtl" : "ltr");
                          return (
                            <Txt
                              size={13.5}
                              color={mine ? c.onLime : c.fg}
                              arabic={dir === "rtl"}
                              latin={dir === "ltr"}
                              style={{
                                lineHeight: sc(20),
                                writingDirection: dir,
                                textAlign: dir === "rtl" ? "right" : "left",
                              }}
                            >
                              {m.body}
                            </Txt>
                          );
                        })()
                      )}
                      <Txt
                        size={9.5}
                        color={mine ? c.onLime : c.muted}
                        align="end"
                        style={{ opacity: mine ? 0.6 : 1, marginTop: sc(1) }}
                      >
                        {when.clock(m.created_at)}
                      </Txt>
                    </View>
                  </>
                );
                // only a message that failed is a button (tap to try again); a voice note has its own play button
                return m.state === "failed" ? (
                  <Press
                    haptic={false}
                    onPress={() =>
                      m.kind === "voice"
                        ? m.local_uri
                          ? sendVoice(m.local_uri, m.duration_ms ?? 0, m.id)
                          : undefined
                        : m.kind === "photo"
                          ? m.local_uri
                            ? sendPhoto(m.local_uri, m.id)
                            : undefined
                          : m.kind === "card"
                            ? sendCard(JSON.parse(m.body), m.id)
                            : send(m.body, m.id)
                    }
                    style={{
                      alignSelf: mine ? d.alignEnd : d.alignStart,
                      maxWidth: "82%",
                    }}
                  >
                    {bubble}
                  </Press>
                ) : (
                  <View
                    style={{
                      alignSelf: mine ? d.alignEnd : d.alignStart,
                      maxWidth: "82%",
                    }}
                  >
                    {bubble}
                  </View>
                );
              })()}
              {m.state === "failed" ? (
                <Txt
                  size={10.5}
                  color={c.red}
                  align={mine ? "end" : "start"}
                  style={{ marginTop: sc(2) }}
                >
                  {k("sendFailed")}
                </Txt>
              ) : m.id === lastSeen && m.id === lastMine ? (
                <Txt size={10} muted align="end" style={{ marginTop: sc(2) }}>
                  {k("seen")}
                </Txt>
              ) : null}
            </Spot>
          );
        })}
      </ScrollView>

      {locked ? (
        <View
          style={{
            height: tabs ? sc(TAB_SPACE) + insets.bottom : insets.bottom,
          }}
        />
      ) : (
        <View
          style={{
            flexDirection: d.row,
            alignItems: "flex-end",
            gap: sc(8),
            paddingHorizontal: sc(14),
            paddingTop: sc(6),
            paddingBottom: kb
              ? sc(8)
              : tabs
                ? sc(TAB_SPACE) + insets.bottom - sc(8)
                : insets.bottom + sc(10),
          }}
        >
          {recording ? (
            <RecordBar
              onSend={(uri, ms) => {
                setRecording(false);
                sendVoice(uri, ms);
              }}
              onCancel={() => setRecording(false)}
              onDenied={() => {
                setRecording(false);
                showToast(k("voiceDenied"));
              }}
            />
          ) : (
            <>
              <Spot id="chat.attach">
              <Press
                onPress={() => {
                  Keyboard.dismiss();
                  setAttach(true);
                }}
                accessibilityLabel={ar ? "إرفاق" : "Attach"}
              >
                <View
                  style={{
                    width: sc(42),
                    height: sc(42),
                    borderRadius: sc(21),
                    backgroundColor: c.panel2,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="plus" size={sc(18)} color={c.fg} />
                </View>
              </Press>
              </Spot>
              <Spot
                id="chat.input"
                style={{
                  flex: 1,
                  borderRadius: sc(22),
                  backgroundColor: c.panel,
                  borderWidth: 1,
                  borderColor: c.cardBorder,
                }}
              >
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={k("typeMsg")}
                  placeholderTextColor={c.muted}
                  multiline
                  maxLength={4000}
                  accessibilityLabel={k("typeMsg")}
                  onKeyPress={
                    enterSends
                      ? (e) => {
                          const ev = e as unknown as {
                            key?: string;
                            shiftKey?: boolean;
                            nativeEvent?: { key?: string; shiftKey?: boolean; isComposing?: boolean };
                            preventDefault?: () => void;
                          };
                          const key = ev.key ?? ev.nativeEvent?.key;
                          const shift = ev.shiftKey ?? ev.nativeEvent?.shiftKey;
                          if (key !== "Enter" || shift || ev.nativeEvent?.isComposing) return;
                          ev.preventDefault?.();
                          submit();
                        }
                      : undefined
                  }
                  style={{
                    color: c.fg,
                    fontFamily: rtl ? "Cairo_400Regular" : "Inter_400Regular",
                    fontSize: sc(14),
                    paddingHorizontal: sc(14),
                    paddingTop: sc(10),
                    paddingBottom: sc(10),
                    maxHeight: sc(110),
                    textAlign: d.start,
                  }}
                />
              </Spot>
              {text.trim() ? (
                <Press
                  onPress={submit}
                  haptic={false}
                  accessibilityLabel="send"
                >
                  <View
                    style={{
                      width: sc(42),
                      height: sc(42),
                      borderRadius: sc(21),
                      backgroundColor: c.lime,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="send" size={sc(18)} color={c.onLime} />
                  </View>
                </Press>
              ) : (
                <Press
                  onPress={() => {
                    Keyboard.dismiss();
                    setRecording(true);
                  }}
                  accessibilityLabel={k("voiceRecord")}
                >
                  <View
                    style={{
                      width: sc(42),
                      height: sc(42),
                      borderRadius: sc(21),
                      backgroundColor: c.panel2,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="mic" size={sc(18)} color={c.fg} />
                  </View>
                </Press>
              )}
            </>
          )}
        </View>
      )}

      <Modal
        visible={attach}
        transparent
        animationType="fade"
        onRequestClose={() => setAttach(false)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            onPress={() => setAttach(false)}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.45)",
            }}
          />
          <View
            style={{
              margin: sc(12),
              marginBottom: insets.bottom + sc(12),
              borderRadius: sc(24),
              backgroundColor: c.panel,
              borderWidth: 1,
              borderColor: c.cardBorder,
              padding: sc(8),
            }}
          >
            {(
              [
                [
                  "cam",
                  ar ? "التقط صورة" : "Take a photo",
                  () => pickPhoto(true),
                ],
                [
                  "image",
                  ar ? "اختر من الصور" : "Choose from photos",
                  () => pickPhoto(false),
                ],
                ...(isClient
                  ? ([
                      [
                        "chart",
                        ar ? "أرسل بطاقة تقدّمي" : "Send my progress card",
                        () => {
                          setAttach(false);
                          thud();
                          sendCard(progressCard());
                        },
                      ],
                    ] as const)
                  : []),
              ] as const
            ).map(([icon, label, fn]) => (
              <Press key={label} onPress={fn}>
                <View
                  style={{
                    flexDirection: d.row,
                    alignItems: "center",
                    gap: sc(12),
                    paddingVertical: sc(12),
                    paddingHorizontal: sc(10),
                  }}
                >
                  <View
                    style={{
                      width: sc(36),
                      height: sc(36),
                      borderRadius: sc(12),
                      backgroundColor: c.panel2,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name={icon} size={sc(18)} color={c.limeText} />
                  </View>
                  <Txt w={700} size={14}>
                    {label}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!viewer}
        transparent
        animationType="fade"
        onRequestClose={() => setViewer(null)}
      >
        <Pressable
          onPress={() => setViewer(null)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.94)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {viewer ? (
            <Image
              source={{ uri: viewer }}
              style={{ width: "100%", height: "80%" }}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const photoUrls = new Map<string, { url: string; until: number }>();

/** A photo in the chat: the copy on this phone, or a short-lived link to the private file. */
function PhotoBubble({
  path,
  local,
  onOpen,
}: {
  path: string | null;
  local?: string;
  onOpen: (uri: string) => void;
}) {
  const { c } = useApp();
  const [uri, setUri] = useState<string | null>(local ?? null);
  useEffect(() => {
    if (local || !path) return;
    const hit = photoUrls.get(path);
    if (hit && hit.until > Date.now()) {
      setUri(hit.url);
      return;
    }
    let live = true;
    supabase.storage
      .from("chat-photos")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (!data?.signedUrl) return;
        photoUrls.set(path, {
          url: data.signedUrl,
          until: Date.now() + 3000_000,
        });
        if (live) setUri(data.signedUrl);
      });
    return () => {
      live = false;
    };
  }, [path, local]);
  return (
    <Pressable
      onPress={() => uri && onOpen(uri)}
      style={{ marginHorizontal: -sc(6), marginTop: -sc(2) }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: sc(200), height: sc(250), borderRadius: sc(12) }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={{
            width: sc(200),
            height: sc(250),
            borderRadius: sc(12),
            backgroundColor: c.line,
          }}
        />
      )}
    </Pressable>
  );
}

/** One line for a chat list: a photo or a progress card reads as words, never "[photo]" or raw JSON. */
export function chatPreview(body: string | null | undefined, voiceLabel: string, lang: "en" | "ar") {
  const b = (body ?? "").trim();
  if (b === "[photo]") return lang === "ar" ? "📷 صورة" : "📷 Photo";
  if (b.startsWith("{")) {
    try {
      const p = JSON.parse(b);
      if (p && typeof p === "object" && "weight" in p && "week" in p)
        return lang === "ar" ? "📈 بطاقة التقدّم" : "📈 Progress card";
    } catch {}
  }
  return previewOf(body, voiceLabel);
}

/** A progress card in the chat. */
function CardBubble({ body, mine }: { body: string; mine: boolean }) {
  const { c, rtl } = useApp();
  // useDir knows whether the phone already lays rows out right-to-left (no double flip that cuts the card)
  const d = useDir();
  let p: ProgressCard | null = null;
  try {
    p = JSON.parse(body);
  } catch {}
  if (!p) return null;
  if ((p as unknown as { type?: string }).type === "tour") return <TourCard mine={mine} />;
  const fg = mine ? c.onLime : c.fg;
  const sub = mine ? c.onLime : c.muted;
  const stat = (v: string, l: string) => (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        paddingVertical: sc(6),
        borderRadius: sc(10),
        backgroundColor: mine ? "rgba(0,0,0,0.08)" : c.panel,
      }}
    >
      <Txt v="num" size={16} color={fg} latin>
        {v}
      </Txt>
      <Txt size={9} color={sub} style={{ opacity: 0.8 }}>
        {l}
      </Txt>
    </View>
  );
  const sign = p.change > 0 ? "+" : p.change < 0 ? "−" : "";
  return (
    <View style={{ width: sc(220), gap: sc(8), paddingVertical: sc(2) }}>
      <View
        style={{
          flexDirection: d.row,
          alignItems: "center",
          justifyContent: "space-between",
          gap: sc(6),
        }}
      >
        <Txt w={800} size={10} color={sub} style={{ flexShrink: 1 }} numberOfLines={1}>
          {rtl ? "بطاقة التقدّم" : "PROGRESS CARD"}
        </Txt>
        <Txt w={800} size={10} color={sub} latin={!rtl}>
          {rtl ? `الأسبوع ${p.week}` : `WEEK ${p.week}`}
        </Txt>
      </View>
      <View
        style={{
          flexDirection: d.row,
          alignItems: "flex-end",
          gap: sc(6),
        }}
      >
        <Txt v="num" size={30} color={fg} latin>
          {p.weight.toFixed(1)}
        </Txt>
        <Txt
          w={700}
          size={12}
          color={sub}
          style={{ paddingBottom: sc(5), flexShrink: 1 }}
        >
          {rtl ? "كجم" : "kg"} · {`\u2066${sign}${Math.abs(p.change).toFixed(1)}\u2069`}
        </Txt>
      </View>
      <View style={{ flexDirection: d.row, gap: sc(5) }}>
        {stat(String(p.day), rtl ? "يوم" : "day")}
        {stat(String(p.streak), rtl ? "أيام متتالية" : "streak")}
        {stat(String(p.workouts), rtl ? "تمارين" : "workouts")}
      </View>
    </View>
  );
}

// Under Hima's welcome (owner, Dec 16): one tap starts the "Coach with Hima" tour inside the app.
function TourCard({ mine }: { mine: boolean }) {
  const { c, rtl, isCoach } = useApp();
  const fg = mine ? c.onLime : c.fg;
  const go = () => {
    if (isCoach) return;
    router.navigate("/(tabs)" as never);
    setTimeout(() => startTour("hima"), 600);
  };
  return (
    <View style={{ width: sc(230), gap: sc(8), paddingVertical: sc(2) }}>
      <Txt w={800} size={10} color={mine ? c.onLime : c.limeText}>
        {rtl ? "جولة سريعة · دقيقة واحدة" : "QUICK TOUR · 1 MIN"}
      </Txt>
      <Txt w={800} size={15} color={fg}>
        {rtl ? "ابدأ من هنا مع هيما" : "Start here with Hima"}
      </Txt>
      <Txt size={12.5} color={mine ? c.onLime : c.muted} style={{ lineHeight: sc(18) }}>
        {rtl
          ? "سأريك خطوة بخطوة كيف ترسل ما أحتاجه، وأين تصلك خطتك، وما عليك فعله كل يوم."
          : "I’ll show you, step by step, how to send what I need, where your plan arrives, and what to do each day."}
      </Txt>
      {isCoach ? null : <Btn small title={rtl ? "ابدأ الجولة" : "Start the tour"} onPress={go} />}
    </View>
  );
}
