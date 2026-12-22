import React from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

import { VISUALS, type VisualName } from '../data/visuals';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

/** Ink of the pictures' own background, so a picture sits in its frame without a seam. */
export const VISUAL_INK = '#020C0F';

/**
 * One of the app pictures (BBH man / woman on ink). `ratio` = width / height of the frame; the picture
 * fills it (centre crop). The man or woman version follows the person's sex unless `sex` is given.
 * Decorative: hidden from VoiceOver, the text next to it says what it means.
 */
export function Visual({
  name,
  ratio = 16 / 9,
  radius = 20,
  sex,
  style,
}: {
  name: VisualName;
  ratio?: number;
  radius?: number;
  sex?: 'male' | 'female';
  style?: StyleProp<ViewStyle>;
}) {
  const app = useApp();
  const who = (sex ?? app.sex) === 'male' ? 'm' : 'f';
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[{ width: '100%', aspectRatio: ratio, borderRadius: sc(radius), overflow: 'hidden', backgroundColor: VISUAL_INK }, style]}
    >
      <Image source={VISUALS[name][who]} resizeMode="cover" style={{ width: '100%', height: '100%' }} fadeDuration={150} />
    </View>
  );
}
