// A small picture of an exercise (a still of its 3D demo), so people who don't know the names can still
// find the move (owner, Dec 21: "many people don't know the names"). Male or female, like the 3D.
// The pictures sit in a few sheets (see data/exPhotos.ts); this shows one cell of a sheet.
// Exercises without a 3D demo show a plain box, so rows still line up.
import React from 'react';
import { Image, View } from 'react-native';

import { EX_COLS, exPhotos, exSheets } from '../data/exPhotos';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { live3d } from './Live3D';

export function ExThumb({ id, size = 44 }: { id: string; size?: number }) {
  const { c, sex } = useApp();
  const at = exPhotos[live3d[id] ?? id];
  const s = sc(size);
  const box = { width: s, height: s, borderRadius: sc(10), overflow: 'hidden' as const, backgroundColor: at ? '#1b1e22' : c.panel2 };
  if (!at) return <View style={box} />;
  const sheet = exSheets[at[0]];
  const col = at[1] % EX_COLS;
  const row = Math.floor(at[1] / EX_COLS);
  return (
    <View style={box}>
      <Image
        source={sex === 'female' ? sheet.f : sheet.m}
        accessibilityIgnoresInvertColors
        style={{ position: 'absolute', width: s * EX_COLS, height: s * sheet.rows, left: -col * s, top: -row * s }}
      />
    </View>
  );
}
