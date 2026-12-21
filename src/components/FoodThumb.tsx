// A small round photo of a food (the owner's food photo set). Foods without a photo
// (the ones the person adds themselves) show nothing, or a plain round box if `box` is set,
// so rows still line up.
import React from "react";
import { Image, View } from "react-native";

import { foodPhotos } from "../data/foodPhotos";
import { foods } from "../data/foods";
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

// a food name as written in a plan or the grocery list -> one of our foods with a photo ("Chicken breast",
// "Low-fat Greek yogurt", "صدر دجاج", "eggs"): the same words in any order first (cooking words and
// brackets left out), then the shortest food name that holds all the words
const SKIP = new Set(["cooked", "grilled", "dry", "raw", "boiled", "a", "of", "the", "no", "مطبوخ", "مشوي", "مسلوق"]);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[^a-z\u0600-\u06ff]+/)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .filter((w) => w && !SKIP.has(w));
let table: { id: string; w: string[] }[] | null = null;
export function photoIdByName(name: string): string | undefined {
  if (!table) {
    table = [];
    for (const f of foods) if (foodPhotos[f.id]) for (const n of [f.en, f.ar]) table.push({ id: f.id, w: words(n) });
  }
  const w = words(name);
  if (!w.length) return undefined;
  if (w.length === 1 && (w[0] === "egg" || w[0] === "بيض")) return "egg";
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const exact = table.find((t) => same(t.w, w));
  if (exact) return exact.id;
  let best: { id: string; w: string[] } | undefined;
  for (const t of table) if (w.every((x) => t.w.includes(x)) && (!best || t.w.length < best.w.length)) best = t;
  return best?.id;
}
