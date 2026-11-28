import React from 'react';
import { Image } from 'react-native';

import { useApp } from '../state/app';

// The BuiltByHima character (drawn, no skin, muscle panels) in three views.
// Female users see the female character.
const art = {
  m: {
    front: { src: require('../../assets/brand/body/m-front.png'), ratio: 0.4263 },
    side: { src: require('../../assets/brand/body/m-side.png'), ratio: 0.1882 },
    back: { src: require('../../assets/brand/body/m-back.png'), ratio: 0.425 },
  },
  f: {
    front: { src: require('../../assets/brand/body/f-front.png'), ratio: 0.3684 },
    side: { src: require('../../assets/brand/body/f-side.png'), ratio: 0.2066 },
    back: { src: require('../../assets/brand/body/f-back.png'), ratio: 0.3592 },
  },
};

export type FigureView = 'front' | 'side' | 'back';
/** Background the character art is drawn on, so tiles can match it. */
export const FIGURE_BG = '#030A0D';

export function Figure({ view = 'front', height, opacity = 1, sex }: { view?: FigureView; height: number; opacity?: number; sex?: 'male' | 'female' }) {
  const app = useApp();
  const v = art[(sex ?? app.sex) === 'female' ? 'f' : 'm'][view];
  return <Image source={v.src} resizeMode="contain" style={{ height, width: height * v.ratio, opacity }} />;
}
