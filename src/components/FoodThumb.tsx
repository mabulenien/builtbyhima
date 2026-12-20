// A small round photo of a food (the owner's food photo set). Foods without a photo
// (the ones the person adds themselves) show nothing, or a plain round box if `box` is set,
// so rows still line up.
import React from "react";
import { Image, View } from "react-native";

import { foodPhotos } from "../data/foodPhotos";
import { useApp } from "../state/app";
import { sc } from "../theme/scale";

export const hasFoodPhoto = (id?: string) => !!id && !!foodPhotos[id];

export function FoodThumb({
  id,
  size = 40,
  box,
}: {
  id?: string;
  size?: number;
  box?: boolean;
}) {
  const { c } = useApp();
  const src = id ? foodPhotos[id] : undefined;
  const s = sc(size);
  if (!src)
    return box ? (
      <View
        style={{
          width: s,
          height: s,
          borderRadius: s / 2,
          backgroundColor: c.panel2,
        }}
      />
    ) : null;
  // the photos sit on a dark slate: a round crop of the plate looks right in light and dark mode
  return (
    <Image
      source={src}
      accessibilityIgnoresInvertColors
      style={{
        width: s,
        height: s,
        borderRadius: s / 2,
        backgroundColor: "#121212",
      }}
    />
  );
}
