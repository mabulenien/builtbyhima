// A small picture of an exercise (a still of its 3D demo), so people who don't know the names can still
// find the move (owner, Dec 21: "many people don't know the names"). Male or female, like the 3D.
// Exercises without a 3D demo show a plain box, so rows still line up.
import React from 'react';
import { Image, View } from 'react-native';

import { exPhotos } from '../data/exPhotos';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { live3d } from './Live3D';

export function ExThumb({ id, size = 44 }: { id: string; size?: number }) {
  const { c, sex } = useApp();
  const pic = exPhotos[live3d[id] ?? id];
  const s = sc(size);
  const box = { width: s, height: s, borderRadius: sc(10) };
  if (!pic) return <View style={[box, { backgroundColor: c.panel2 }]} />;
  return <Image source={pic[sex === 'female' ? 1 : 0]} accessibilityIgnoresInvertColors style={[box, { backgroundColor: '#1b1e22' }]} />;
}
