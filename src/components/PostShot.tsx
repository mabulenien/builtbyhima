import { LinearGradient } from "expo-linear-gradient";
import React, { forwardRef } from "react";
import { Image, View } from "react-native";

import { useApp } from "../state/app";
import { Logo } from "./Logo";
import { PhotoOverlay, type OverlayStat, type ShotLook } from "./StoryCamera";
import { Txt } from "./Txt";
import { SCALE } from "../theme/scale";

export type ShotKind = "workout" | "meal" | "before_after" | "proof";

/**
 * A community post drawn like the Win Shot: the photo (or before + after side by side) with the
 * bbh. logo, the day, the post's own numbers and a headline, in one of 3 looks. `w` is the width it
 * is drawn at; the saved picture is captured from this view at 1080 x 1350.
 */
export const PostShot = forwardRef<
  any,
  {
    w: number;
    kind: ShotKind;
    photo?: string | null;
    before?: string | null;
    after?: string | null;
    look: ShotLook;
    headline: string;
    day: string | null;
    stats: OverlayStat[];
    tag?: string;
  }
>(function PostShot({ w, kind, photo, before, after, look, headline, day, stats, tag }, ref) {
  const { lang } = useApp();
  const ar = lang === "ar";
  const h = Math.round((w * 5) / 4);
  const u = (v: number) => (v * w) / 236;
  const S = (v: number) => u(v) / SCALE;

  let bg: React.ReactNode;
  if (kind === "before_after") {
    // before on the reading start side, after on the other; a thin line between them
    const sides = [before, after];
    if (ar) sides.reverse();
    bg = (
      <View style={{ position: "absolute", left: 0, top: 0, width: w, height: h, flexDirection: "row", backgroundColor: "#020C0F" }}>
        {sides.map((uri, i) => {
          const isAfter = ar ? i === 0 : i === 1;
          return (
            <View key={i} style={{ flex: 1, overflow: "hidden", borderLeftWidth: i ? 1.5 : 0, borderLeftColor: "#F5F5F0" }}>
              {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : null}
              <View
                style={{
                  position: "absolute",
                  top: u(46),
                  alignSelf: "center",
                  borderRadius: 999,
                  paddingVertical: u(2.5),
                  paddingHorizontal: u(8),
                  backgroundColor: isAfter ? "#FC931F" : "rgba(2,12,15,0.7)",
                }}
              >
                <Txt size={S(7)} w={800} style={{ color: isAfter ? "#020C0F" : "#F5F5F0", letterSpacing: ar ? 0 : u(1) }}>
                  {isAfter ? (ar ? "بعد" : "AFTER") : ar ? "قبل" : "BEFORE"}
                </Txt>
              </View>
            </View>
          );
        })}
      </View>
    );
  } else if (photo) {
    bg = <Image source={{ uri: photo }} style={{ position: "absolute", left: 0, top: 0, width: w, height: h }} resizeMode="cover" />;
  } else {
    // a workout without a photo: the brand's dark card with a large faint monogram
    bg = (
      <LinearGradient colors={["#3A2408", "#020C0F", "#020C0F"]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
        <View style={{ position: "absolute", top: h * 0.2, alignSelf: "center", opacity: 0.08 }}>
          <Logo kind="mark" height={u(70) / SCALE} onDark />
        </View>
      </LinearGradient>
    );
  }

  return (
    <View ref={ref} collapsable={false} style={{ width: w, height: h, overflow: "hidden", backgroundColor: "#020C0F" }}>
      {bg}
      <PhotoOverlay w={w} h={h} day={day} stats={stats} look={look} quote={headline} tag={kind === "before_after" ? undefined : tag} scale={0.82} />
    </View>
  );
});
