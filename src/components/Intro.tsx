import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { useApp } from "../state/app";

// Opening animation (3 s), once per cold start. It starts exactly where the native splash
// screen ends (same dark colour, same logo at the same size), so the hand-over is invisible:
// a soft orange light blooms behind the logo, a thin orange line draws, the line
// "Train with Hima." appears, then everything opens up into the app.

const BG = "#030A0D";
const ORANGE = "#FC931F";
const LOGO_W = 170; // = imageWidth of expo-splash-screen in app.json
const LOGO_H = LOGO_W * (973 / 800);
const TOTAL = 3000;

let shown = false;

export function Intro() {
  const { lang } = useApp();
  const [done, setDone] = useState(shown);
  const glow = useRef(new Animated.Value(0)).current;
  const line = useRef(new Animated.Value(0)).current;
  const tag = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shown) return;
    shown = true;
    const ease = Easing.bezier(0.22, 1, 0.36, 1);
    const tap = setTimeout(() => {
      if (Platform.OS !== "web")
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    }, 450);
    Animated.parallel([
      Animated.timing(glow, {
        toValue: 1,
        duration: 1100,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(line, {
        toValue: 1,
        duration: 750,
        delay: 400,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(tag, {
        toValue: 1,
        duration: 800,
        delay: 900,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(out, {
        toValue: 1,
        duration: 650,
        delay: TOTAL - 650,
        easing: Easing.bezier(0.65, 0, 0.35, 1),
        useNativeDriver: true,
      }),
    ]).start(() => setDone(true));
    return () => clearTimeout(tap);
  }, [glow, line, tag, out]);

  if (done) return null;

  const { width, height } = Dimensions.get("window");
  const ar = lang === "ar";
  const fade = out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const fadeFast = out.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: BG, opacity: fade, zIndex: 100 },
      ]}
    >
      {/* orange light behind the logo */}
      <Animated.View
        style={{
          position: "absolute",
          left: width / 2 - 220,
          top: height / 2 - 220,
          width: 440,
          height: 440,
          opacity: glow.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 0.55],
          }),
          transform: [
            {
              scale: glow.interpolate({
                inputRange: [0, 1],
                outputRange: [0.6, 1.1],
              }),
            },
            {
              scale: out.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.5],
              }),
            },
          ],
        }}
      >
        <Svg width={440} height={440}>
          <Defs>
            <RadialGradient id="g" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={ORANGE} stopOpacity={0.55} />
              <Stop offset="0.45" stopColor={ORANGE} stopOpacity={0.14} />
              <Stop offset="1" stopColor={ORANGE} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={440} height={440} fill="url(#g)" />
        </Svg>
      </Animated.View>

      {/* the logo: same file, size and place as the native splash */}
      <Animated.Image
        source={require("../../assets/splash-icon.png")}
        resizeMode="contain"
        style={{
          position: "absolute",
          left: width / 2 - LOGO_W / 2,
          top: height / 2 - LOGO_H / 2,
          width: LOGO_W,
          height: LOGO_H,
          transform: [
            {
              scale: glow.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.03],
              }),
            },
            {
              scale: out.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.14],
              }),
            },
          ],
        }}
      />

      {/* thin orange line + tagline under the logo */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: height / 2 + LOGO_H / 2 + 30,
          alignItems: "center",
        }}
      >
        <Animated.View
          style={{
            width: 56,
            height: 2,
            borderRadius: 1,
            backgroundColor: ORANGE,
            opacity: fadeFast,
            transform: [{ scaleX: line }],
          }}
        />
        <Animated.View
          style={{
            marginTop: 16,
            opacity: Animated.multiply(tag, fadeFast),
            transform: [
              {
                translateY: tag.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          <Text
            style={{
              color: "rgba(242,239,233,0.72)",
              fontSize: ar ? 15 : 12,
              letterSpacing: ar ? 0 : 4.5,
              fontFamily: ar ? "Cairo_600SemiBold" : "Inter_600SemiBold",
            }}
          >
            {ar ? "تدرّب مع هيما." : "TRAIN WITH HIMA."}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
