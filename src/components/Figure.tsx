import React from 'react';
import { Image } from 'react-native';

// The approved BuiltByHima character (drawn, no skin, muscle panels), in three views.
// Sharper artwork and the female version replace these files when the character sheet is finished.
const views = {
  front: { src: require('../../assets/brand/char-front.png'), ratio: 330 / 688 },
  side: { src: require('../../assets/brand/char-side.png'), ratio: 240 / 688 },
  back: { src: require('../../assets/brand/char-back.png'), ratio: 330 / 688 },
};

export type FigureView = keyof typeof views;
/** Background the character art is drawn on, so tiles can match it. */
export const FIGURE_BG = '#030A0D';

export function Figure({ view = 'front', height, opacity = 1 }: { view?: FigureView; height: number; opacity?: number }) {
  const v = views[view];
  return <Image source={v.src} resizeMode="contain" style={{ height, width: height * v.ratio, opacity }} />;
}
