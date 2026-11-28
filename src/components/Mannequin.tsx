import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { useApp } from '../state/app';

// Placeholder BBH mannequin (front view) from the approved design. Each muscle
// group can be lit with its own color. It will be swapped for the real
// male/female BBH mannequin artwork once it's made.

export type Muscle = 'head' | 'delts' | 'chest' | 'abs' | 'arms' | 'glutes' | 'quads' | 'calves';

type Props = {
  height: number;
  colors?: Partial<Record<Muscle, string>>;
  opacity?: number;
  scaleX?: number;
};

export function Mannequin({ height, colors = {}, opacity = 1, scaleX = 1 }: Props) {
  const { c } = useApp();
  const col = (m: Muscle, fallback = c.body) => colors[m] ?? fallback;
  const width = (height * 120) / 250;
  return (
    <Svg width={width} height={height} viewBox="0 0 120 250" opacity={opacity} style={scaleX !== 1 ? { transform: [{ scaleX }] } : undefined}>
      <G stroke={c.manStroke} strokeWidth={1.6}>
        <Circle cx="60" cy="20" r="13" fill={col('head', c.bodyHead)} />
        <Rect x="54" y="31" width="12" height="11" rx="4" fill={c.body} />
        <Ellipse cx="37" cy="54" rx="11" ry="10" fill={col('delts')} />
        <Ellipse cx="83" cy="54" rx="11" ry="10" fill={col('delts')} />
        <Path d="M47 46 Q60 42 59.5 48 L59.5 74 Q48 76 45 66 Z" fill={col('chest')} />
        <Path d="M73 46 Q60 42 60.5 48 L60.5 74 Q72 76 75 66 Z" fill={col('chest')} />
        <Path d="M45 68 Q44 96 47 118 L52 120 L52 76 Z" fill={c.body} />
        <Path d="M75 68 Q76 96 73 118 L68 120 L68 76 Z" fill={c.body} />
        <Rect x="52" y="76" width="16" height="44" rx="5" fill={col('abs')} />
        <Rect x="23" y="62" width="12" height="36" rx="6" fill={col('arms')} />
        <Rect x="85" y="62" width="12" height="36" rx="6" fill={col('arms')} />
        <Rect x="19" y="99" width="11" height="36" rx="5.5" fill={c.body} />
        <Rect x="90" y="99" width="11" height="36" rx="5.5" fill={c.body} />
        <Path d="M46 118 L74 118 L77 136 L43 136 Z" fill={col('glutes')} />
        <Rect x="41" y="134" width="18" height="58" rx="9" fill={col('quads')} />
        <Rect x="61" y="134" width="18" height="58" rx="9" fill={col('quads')} />
        <Rect x="43" y="194" width="14" height="46" rx="7" fill={col('calves')} />
        <Rect x="63" y="194" width="14" height="46" rx="7" fill={col('calves')} />
      </G>
    </Svg>
  );
}

/** Lime shades for primary / secondary / tertiary muscles. */
export const limeShades = { a: '#D4FF3F', b: '#9DBE2C', c: '#7E9A22' };
