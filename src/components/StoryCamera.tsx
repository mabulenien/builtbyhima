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

/**
 * What sits on top of the photo: the bbh. logo at the top, and at the bottom a soft dark fade
 * with the day number and the chosen stats. `w` is the width it is drawn at (camera screen or card),
 * everything scales from it so the live preview and the saved picture look the same.
 */
export function PhotoOverlay({
  w,
  h,
  day,
  stats,
}: {
  w: number;
  h: number;
  day: string | null;
  stats: OverlayStat[];
}) {
  const u = (v: number) => (v * w) / 236;
  const S = (v: number) => u(v) / SCALE;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: w,
        height: h,
        justifyContent: "space-between",
      }}
    >
      <LinearGradient
        colors={["rgba(0,0,0,0.45)", "rgba(0,0,0,0)"]}
        style={{ height: u(70), paddingHorizontal: u(14), paddingTop: u(14) }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Logo kind="mark" height={u(16)} onDark />
          <View
            style={{
              borderRadius: 999,
              paddingVertical: u(3),
              paddingHorizontal: u(8),
              backgroundColor: "rgba(255,255,255,0.16)",
            }}
          >
            <Txt
              size={S(7.5)}
              w={800}
              latin
              style={{ color: "#fff", letterSpacing: u(1) }}
            >
              BBH APP
            </Txt>
          </View>
        </View>
      </LinearGradient>
      <LinearGradient
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.78)"]}
        style={{
          paddingHorizontal: u(14),
          paddingBottom: u(14),
          paddingTop: u(50),
          gap: u(8),
        }}
      >
        {day ? (
          <View
            style={{ flexDirection: "row", alignItems: "flex-end", gap: u(6) }}
          >
            <Txt size={S(54)} v="num" latin style={{ color: "#fff" }}>
              {day}
            </Txt>
            <View style={{ paddingBottom: u(8) }}>
              <Txt
                size={S(10)}
                w={800}
                latin
                style={{ color: "#FC931F", letterSpacing: u(2) }}
              >
                DAY
              </Txt>
              <View
                style={{
                  width: u(18),
                  height: u(2),
                  backgroundColor: "#FC931F",
                  borderRadius: 1,
                  marginTop: u(2),
                }}
              />
            </View>
          </View>
        ) : null}
        {stats.length ? (
          <View style={{ flexDirection: "row", gap: u(5) }}>
            {stats.map((s) => (
              <View
                key={s.label}
                style={{
                  flex: 1,
                  borderRadius: u(10),
                  paddingVertical: u(6),
                  alignItems: "center",
                  backgroundColor: "rgba(255,255,255,0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.18)",
                }}
              >
                <Txt size={S(15)} v="num" latin style={{ color: "#fff" }}>
                  {s.value}
                </Txt>
                <Txt
                  size={S(6.8)}
                  w={700}
                  style={{ color: "rgba(255,255,255,0.75)" }}
                >
                  {s.label}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        <Txt
          size={S(7.5)}
          w={700}
          latin
          style={{
            color: "rgba(255,255,255,0.7)",
            textAlign: "center",
            letterSpacing: u(0.6),
          }}
        >
          @bbh.app
        </Txt>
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
}: {
  open: boolean;
  onClose: () => void;
  onPhoto: (uri: string) => void;
  day: string | null;
  stats: OverlayStat[];
}) {
  const { lang } = useApp();
  const ar = lang === "ar";
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [permission, ask] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [busy, setBusy] = useState(false);
  const cam = useRef<CameraView>(null);

  // a 9:16 frame centred on the screen, like the story it becomes
  const fw = Math.min(
    width,
    (height - insets.top - insets.bottom - 120) * (9 / 16),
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
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="close">
            <Icon name="close" size={22} color="#fff" />
          </Pressable>
          <Txt w={800} size={14} color="#fff">
            {ar ? "ستوري بصورة" : "Photo story"}
          </Txt>
          <Pressable
            onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}
            hitSlop={12}
            accessibilityLabel="flip camera"
          >
            <Icon name="swap" size={22} color="#fff" />
          </Pressable>
        </View>

        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          {permission?.granted ? (
            <View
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
              />
              <PhotoOverlay w={fw} h={fh} day={day} stats={stats} />
            </View>
          ) : (
            <View
              style={{ alignItems: "center", gap: 14, paddingHorizontal: 30 }}
            >
              <Icon name="cam" size={34} color="#FC931F" />
              <Txt w={700} size={14} color="#fff" align="center">
                {ar
                  ? "اسمح للكاميرا لتلتقط صورة الستوري."
                  : "Allow the camera to take your story photo."}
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
