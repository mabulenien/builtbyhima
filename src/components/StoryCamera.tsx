import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "../state/app";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Txt } from "./Txt";
import { success } from "./ui";
import { SCALE } from "../theme/scale";

export type OverlayStat = { value: string; label: string };
/** 0 = quote, 1 = big day, 2 = glass card */
export type ShotLook = 0 | 1 | 2;
export const LOOKS: { en: string; ar: string }[] = [
  { en: "Quote", ar: "اقتباس" },
  { en: "Big day", ar: "رقم اليوم" },
  { en: "Glass", ar: "زجاجي" },
];

const ORANGE = "#FC931F";

/**
 * What sits on top of the photo ("Win Shot"): the bbh. logo and date at the top, and at the bottom
 * a motivational quote, the day number and the chosen stats, in one of 3 looks. `w` is the width it
 * is drawn at (camera screen or card); everything scales from it so the preview and the saved picture match.
 */
export function PhotoOverlay({
  w,
  h,
  day,
  stats,
  look = 2,
  quote,
  tag,
  scale = 1,
}: {
  w: number;
  h: number;
  day: string | null;
  stats: OverlayStat[];
  look?: ShotLook;
  quote?: string;
  /** small orange label under the logo (e.g. "Workout", the meal's name) */
  tag?: string;
  /** shrink everything (a 4:5 post is shorter than a 9:16 story) */
  scale?: number;
}) {
  const { lang } = useApp();
  const ar = lang === "ar";
  const u = (v: number) => (v * w * scale) / 236;
  const S = (v: number) => u(v) / SCALE;
  // Arabic: "8 ديسمبر" (Arabic month, Western digits); English: "DEC 08"
  const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const now = new Date();
  const date = ar
    ? `${now.getDate()} ${AR_MONTHS[now.getMonth()]}`
    : now.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase();
  const dayWord = ar ? "اليوم" : "DAY";
  const quoteTxt = quote ? (ar ? quote : `“${quote}”`) : null;

  const top = (
    <LinearGradient
      colors={["rgba(0,0,0,0.5)", "rgba(0,0,0,0)"]}
      style={{ height: u(70), paddingHorizontal: u(14), paddingTop: u(14) }}
    >
      <View style={{ flexDirection: ar ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <Logo kind="mark" height={u(13)} onDark />
        <Txt size={S(6.5)} w={700} latin={!ar} style={{ color: "rgba(255,255,255,0.75)", letterSpacing: ar ? 0 : u(1.2) }}>
          {date}
        </Txt>
      </View>
      {tag ? (
        <View style={{ alignSelf: ar ? "flex-end" : "flex-start", marginTop: u(8), borderRadius: 999, paddingVertical: u(2.5), paddingHorizontal: u(7), backgroundColor: ORANGE }}>
          <Txt size={S(6.5)} w={800} numberOfLines={1} style={{ color: "#020C0F", letterSpacing: ar ? 0 : u(0.6), maxWidth: u(180) }}>
            {ar ? tag : tag.toUpperCase()}
          </Txt>
        </View>
      ) : null}
    </LinearGradient>
  );
  const handle = (
    <Txt size={S(6.5)} w={700} latin style={{ color: "rgba(255,255,255,0.55)", textAlign: "center", letterSpacing: u(1.4), marginTop: u(10) }}>
      @BBH.APP
    </Txt>
  );
  const align = ar ? ("right" as const) : ("left" as const);

  let bottom: React.ReactNode;
  if (look === 0) {
    // the quote is the hero; day / streak / workouts in one clean line under a thin rule
    const items = [...(day ? [{ value: day, label: ar ? "اليوم" : "Day" }] : []), ...stats];
    bottom = (
      <>
        {quoteTxt ? (
          <>
            <View style={{ width: u(18), height: u(2.5), borderRadius: 2, backgroundColor: ORANGE, marginBottom: u(9), alignSelf: ar ? "flex-end" : "flex-start" }} />
            <Txt size={S(ar ? 15 : 15.5)} w={800} style={{ color: "#fff", lineHeight: u(ar ? 25 : 19.5), textAlign: align }}>
              {quote}
            </Txt>
          </>
        ) : null}
        {items.length ? (
          <View style={{ flexDirection: ar ? "row-reverse" : "row", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.22)", paddingTop: u(9), marginTop: u(12) }}>
            {items.slice(0, 3).map((s) => (
              <View key={s.label} style={{ flex: 1, alignItems: ar ? "flex-end" : "flex-start" }}>
                <Txt size={S(16)} v="num" latin style={{ color: "#fff" }}>
                  {s.value}
                </Txt>
                <Txt size={S(6)} w={700} style={{ color: "rgba(255,255,255,0.62)", letterSpacing: ar ? 0 : u(0.8) }}>
                  {ar ? s.label : s.label.toUpperCase()}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </>
    );
  } else if (look === 1) {
    // huge day number, the quote under it, stats as small pills
    bottom = (
      <>
        {day ? (
          <View style={{ alignItems: ar ? "flex-end" : "flex-start" }}>
            <Txt size={S(8)} w={800} style={{ color: ORANGE, letterSpacing: ar ? 0 : u(2.4) }}>
              {ar ? "يوم من رحلتي" : "DAY OF MY JOURNEY"}
            </Txt>
            <Txt size={S(92)} v="num" latin style={{ color: "#fff", lineHeight: u(92), marginTop: u(2) }}>
              {day}
            </Txt>
          </View>
        ) : null}
        {quoteTxt ? (
          <Txt size={S(11.5)} w={600} style={{ color: "rgba(255,255,255,0.95)", lineHeight: u(ar ? 20 : 16), marginTop: u(8), textAlign: align, fontStyle: ar ? "normal" : "italic" }}>
            {quoteTxt}
          </Txt>
        ) : null}
        {stats.length ? (
          <View style={{ flexDirection: ar ? "row-reverse" : "row", flexWrap: "wrap", gap: u(5), marginTop: u(12) }}>
            {stats.map((s) => (
              <View key={s.label} style={{ flexDirection: ar ? "row-reverse" : "row", gap: u(3), borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", paddingVertical: u(3.5), paddingHorizontal: u(8), backgroundColor: "rgba(0,0,0,0.25)" }}>
                <Txt size={S(7.5)} w={800} latin style={{ color: ORANGE }}>
                  {s.value}
                </Txt>
                <Txt size={S(7.5)} w={600} style={{ color: "#fff" }}>
                  {s.label}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </>
    );
  } else {
    // soft frosted card: day tag, quote, stats
    bottom = (
      <View style={{ borderRadius: u(15), overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)", backgroundColor: "rgba(18,18,18,0.55)", paddingHorizontal: u(13), paddingTop: u(12), paddingBottom: u(11) }}>
        {day ? (
          <Txt size={S(7)} w={800} style={{ color: ORANGE, letterSpacing: ar ? 0 : u(2), textAlign: align }}>
            {`${dayWord} ${day}`}
          </Txt>
        ) : null}
        {quote ? (
          <Txt size={S(ar ? 13 : 13.5)} w={800} style={{ color: "#fff", lineHeight: u(ar ? 22 : 17.5), marginTop: u(6), textAlign: align }}>
            {quote}
          </Txt>
        ) : null}
        {stats.length ? (
          <View style={{ flexDirection: ar ? "row-reverse" : "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.14)", paddingTop: u(8), marginTop: u(11) }}>
            {stats.slice(0, 3).map((s) => (
              <View key={s.label} style={{ alignItems: ar ? "flex-end" : "flex-start" }}>
                <Txt size={S(14)} v="num" latin style={{ color: "#fff" }}>
                  {s.value}
                </Txt>
                <Txt size={S(5.8)} w={700} style={{ color: "rgba(255,255,255,0.6)", letterSpacing: ar ? 0 : u(0.7) }}>
                  {ar ? s.label : s.label.toUpperCase()}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, justifyContent: "space-between" }}>
      {top}
      <LinearGradient
        colors={look === 2 ? ["rgba(0,0,0,0)", "rgba(0,0,0,0.35)"] : ["rgba(0,0,0,0)", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.88)"]}
        style={{ paddingHorizontal: u(look === 2 ? 11 : 16), paddingBottom: u(12), paddingTop: u(60) }}
      >
        {bottom}
        {handle}
      </LinearGradient>
    </View>
  );
}

/** Full-screen camera with the story overlay live on top. Calls back with the photo. */
export function StoryCamera({
  open,
  onClose,
  onPhoto,
  day,
  stats,
  look,
  quote,
  onLook,
  onQuote,
}: {
  open: boolean;
  onClose: () => void;
  onPhoto: (uri: string) => void;
  day: string | null;
  stats: OverlayStat[];
  look: ShotLook;
  quote: string;
  onLook: (l: ShotLook) => void;
  onQuote: () => void;
}) {
  const { lang } = useApp();
  const ar = lang === "ar";
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [permission, ask] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [busy, setBusy] = useState(false);
  const cam = useRef<CameraView>(null);
  const swipeX = useRef(0);
  const swipeY = useRef(0);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const pinched = useRef(false);
  // the back ultra-wide lens (0.5x) if this phone has one; Win Shot opens on it
  const [ultra, setUltra] = useState<string | null>(null);
  const [lensPick, setLensPick] = useState<0.5 | 1 | 2>(0.5);
  const [zoom, setZoom] = useState(0);
  const useUltra = facing === "back" && !!ultra && lensPick === 0.5;
  const zoomOpts: (0.5 | 1 | 2)[] = facing === "back" && ultra ? [0.5, 1, 2] : [1, 2];
  const pickLens = (z: 0.5 | 1 | 2) => {
    setLensPick(z);
    // zoom maps exponentially to the lens range; ~0.18 is about 2x on the main lens
    setZoom(z === 2 ? 0.18 : 0);
  };
  const onLenses = (list: { deviceType: string }[]) => {
    const u = list.find((l) => /ultrawide/i.test(l.deviceType));
    setUltra(u ? u.deviceType : null);
  };

  // a 9:16 frame centred on the screen, like the story it becomes;
  // leaves room for the top bar (52), the look pills (~48) and the shutter (96)
  const fw = Math.min(
    width - 16,
    (height - insets.top - insets.bottom - 52 - 48 - 96 - 12) * (9 / 16),
  );
  const fh = fw * (16 / 9);

  const shoot = async () => {
    if (busy || !cam.current) return;
    setBusy(true);
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.85 });
      if (pic?.uri) {
        success();
        onPhoto(pic.uri);
      }
    } catch {
      // camera not ready
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={open}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#000",
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <View
          style={{
            height: 52,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
          }}
        >
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityLabel="close"
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="close" size={20} color="#fff" />
          </Pressable>
          <Txt w={800} size={14} color="#fff">
            {ar ? "لقطة الإنجاز" : "Win Shot"}
          </Txt>
          <Pressable
            onPress={() => {
              setFacing((f) => (f === "back" ? "front" : "back"));
              setLensPick(facing === "back" ? 1 : 0.5);
              setZoom(0);
            }}
            hitSlop={12}
            accessibilityLabel="flip camera"
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="swap" size={22} color="#fff" />
          </Pressable>
        </View>

        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          {permission?.granted ? (
            <View
              onTouchStart={(e) => {
                swipeX.current = e.nativeEvent.pageX;
                swipeY.current = e.nativeEvent.pageY;
                pinched.current = false;
              }}
              onTouchMove={(e) => {
                const t = e.nativeEvent.touches;
                if (t.length < 2) return;
                // two fingers: pinch to zoom
                const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
                pinched.current = true;
                if (!pinch.current) {
                  pinch.current = { d, z: zoom };
                  return;
                }
                const next = Math.max(0, Math.min(1, pinch.current.z + (d - pinch.current.d) / 900));
                setZoom(next);
              }}
              onTouchEnd={(e) => {
                if (e.nativeEvent.touches.length === 0) pinch.current = null;
                if (pinched.current) return;
                const dx = e.nativeEvent.pageX - swipeX.current;
                const dy = e.nativeEvent.pageY - swipeY.current;
                // swipe down closes the camera
                if (dy > 90 && Math.abs(dx) < 70) {
                  onClose();
                  return;
                }
                if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
                // swipe left = next look (mirrored in Arabic)
                const step = (dx < 0) !== ar ? 1 : -1;
                onLook((((look + step) % 3) + 3) % 3 as ShotLook);
              }}
              style={{
                width: fw,
                height: fh,
                borderRadius: 18,
                overflow: "hidden",
                backgroundColor: "#111",
              }}
            >
              <CameraView
                ref={cam}
                style={{ width: fw, height: fh }}
                facing={facing}
                mirror={facing === "front"}
                zoom={zoom}
                selectedLens={useUltra ? ultra! : undefined}
                onAvailableLensesChanged={(e) => onLenses(e.lenses)}
                onCameraReady={() => {
                  cam.current?.getAvailableLensesAsync().then(onLenses).catch(() => {});
                }}
              />
              <PhotoOverlay w={fw} h={fh} day={day} stats={stats} look={look} quote={quote} />
              <View
                style={{ position: "absolute", top: fw * 0.2, alignSelf: "center", flexDirection: "row", gap: 6, backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 99, padding: 4 }}
              >
                {zoomOpts.map((z) => {
                  const on = lensPick === z || (z === 1 && lensPick === 0.5 && !useUltra);
                  return (
                    <Pressable
                      key={z}
                      onPress={() => pickLens(z)}
                      hitSlop={6}
                      accessibilityLabel={`zoom ${z}x`}
                      style={{ minWidth: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: on ? "rgba(255,255,255,0.22)" : "transparent" }}
                    >
                      <Txt w={800} size={12} latin color={on ? "#FC931F" : "#fff"}>
                        {z === 0.5 ? ".5" : `${z}${on ? "x" : ""}`}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View
              style={{ alignItems: "center", gap: 14, paddingHorizontal: 30 }}
            >
              <Icon name="cam" size={34} color="#FC931F" />
              <Txt w={700} size={14} color="#fff" align="center">
                {ar
                  ? "اسمح للكاميرا لتلتقط لقطة الإنجاز."
                  : "Allow the camera to take your Win Shot."}
              </Txt>
              <Pressable
                onPress={() =>
                  permission && !permission.canAskAgain
                    ? Linking.openSettings()
                    : ask()
                }
                style={{
                  backgroundColor: "#FC931F",
                  borderRadius: 99,
                  paddingVertical: 12,
                  paddingHorizontal: 22,
                }}
              >
                <Txt w={800} size={14} color="#000">
                  {permission && !permission.canAskAgain
                    ? ar
                      ? "افتح الإعدادات"
                      : "Open Settings"
                    : ar
                      ? "السماح بالكاميرا"
                      : "Allow camera"}
                </Txt>
              </Pressable>
            </View>
          )}
        </View>

        {permission?.granted ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: 10 }}>
            {LOOKS.map((l, i) => (
              <Pressable key={l.en} onPress={() => onLook(i as ShotLook)} style={{ borderRadius: 99, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: look === i ? "#FC931F" : "rgba(255,255,255,0.12)" }}>
                <Txt w={800} size={12} color={look === i ? "#000" : "#fff"}>
                  {ar ? l.ar : l.en}
                </Txt>
              </Pressable>
            ))}
            <Pressable onPress={onQuote} accessibilityLabel="new quote" style={{ borderRadius: 99, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.12)", flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Icon name="refresh" size={14} color="#fff" />
              <Txt w={800} size={12} color="#fff">
                {ar ? "اقتباس" : "Quote"}
              </Txt>
            </Pressable>
          </View>
        ) : null}
        <View
          style={{ height: 96, alignItems: "center", justifyContent: "center" }}
        >
          {permission?.granted ? (
            <Pressable
              onPress={shoot}
              accessibilityLabel="take photo"
              style={{
                width: 74,
                height: 74,
                borderRadius: 37,
                borderWidth: 4,
                borderColor: "#fff",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <View
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 29,
                    backgroundColor: "#FC931F",
                  }}
                />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
