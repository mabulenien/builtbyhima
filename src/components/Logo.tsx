import React from 'react';
import { Image } from 'react-native';

import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// The real BuiltByHima logo files (from the owner's logo system).
// "stacked" = built / by / hima on three lines, "wordmark" = one line, "mark" = the bbh. monogram.
const files = {
  stacked: { light: require('../../assets/brand/stacked-offwhite.png'), ink: require('../../assets/brand/stacked-ink.png'), ratio: 900 / 1094 },
  wordmark: { light: require('../../assets/brand/wordmark-offwhite.png'), ink: require('../../assets/brand/wordmark-ink.png'), ratio: 900 / 218 },
  mark: { light: require('../../assets/brand/monogram-bbh-offwhite.png'), ink: require('../../assets/brand/monogram-bbh-ink.png'), ratio: 900 / 417 },
};

type Props = {
  kind?: keyof typeof files;
  /** height in design points (scaled like everything else) */
  height?: number;
  /** force the off-white version (for screens that are always dark) */
  onDark?: boolean;
  /** force the ink version (for light pictures, e.g. a shared story) */
  ink?: boolean;
};

export function Logo({ kind = 'mark', height = 24, onDark, ink }: Props) {
  const { isDark } = useApp();
  const f = files[kind];
  const h = sc(height);
  return (
    <Image
      source={ink ? f.ink : onDark || isDark ? f.light : f.ink}
      accessibilityLabel="BuiltByHima"
      resizeMode="contain"
      style={{ height: h, width: h * f.ratio }}
    />
  );
}
