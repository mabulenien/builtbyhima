import React from 'react';
import { Image, View } from 'react-native';

import { useApp } from '../state/app';

// The BuiltByHima character with the muscles of the day lit up.
// The artwork is one drawing per view, plus one mask per muscle group that is
// tinted with the highlight colour. Female users get the female character.

export type Muscle = 'head' | 'delts' | 'chest' | 'abs' | 'arms' | 'back' | 'glutes' | 'hams' | 'quads' | 'calves';
export type BodyView = 'front' | 'back';

const art = {
  m: {
    front: {
      ratio: 0.4263,
      base: require('../../assets/brand/body/m-front.png'),
      masks: {
        delts: require('../../assets/brand/body/m-front-delts.png'),
        chest: require('../../assets/brand/body/m-front-chest.png'),
        abs: require('../../assets/brand/body/m-front-abs.png'),
        arms: require('../../assets/brand/body/m-front-arms.png'),
        quads: require('../../assets/brand/body/m-front-quads.png'),
        calves: require('../../assets/brand/body/m-front-calves.png'),
      },
    },
    back: {
      ratio: 0.425,
      base: require('../../assets/brand/body/m-back.png'),
      masks: {
        delts: require('../../assets/brand/body/m-back-delts.png'),
        back: require('../../assets/brand/body/m-back-back.png'),
        arms: require('../../assets/brand/body/m-back-arms.png'),
        glutes: require('../../assets/brand/body/m-back-glutes.png'),
        hams: require('../../assets/brand/body/m-back-hams.png'),
        calves: require('../../assets/brand/body/m-back-calves.png'),
      },
    },
  },
  f: {
    front: {
      ratio: 0.3684,
      base: require('../../assets/brand/body/f-front.png'),
      masks: {
        delts: require('../../assets/brand/body/f-front-delts.png'),
        chest: require('../../assets/brand/body/f-front-chest.png'),
        abs: require('../../assets/brand/body/f-front-abs.png'),
        arms: require('../../assets/brand/body/f-front-arms.png'),
        quads: require('../../assets/brand/body/f-front-quads.png'),
        calves: require('../../assets/brand/body/f-front-calves.png'),
      },
    },
    back: {
      ratio: 0.3592,
      base: require('../../assets/brand/body/f-back.png'),
      masks: {
        delts: require('../../assets/brand/body/f-back-delts.png'),
        back: require('../../assets/brand/body/f-back-back.png'),
        arms: require('../../assets/brand/body/f-back-arms.png'),
        glutes: require('../../assets/brand/body/f-back-glutes.png'),
        hams: require('../../assets/brand/body/f-back-hams.png'),
        calves: require('../../assets/brand/body/f-back-calves.png'),
      },
    },
  },
} as const;

/** Which view shows more of the lit muscles. */
export function bestView(colors: Partial<Record<Muscle, string>>): BodyView {
  const keys = Object.keys(colors) as Muscle[];
  const count = (v: BodyView) => keys.filter((k) => k in art.m[v].masks).length;
  return count('back') > count('front') ? 'back' : 'front';
}

type Props = {
  height: number;
  colors?: Partial<Record<Muscle, string>>;
  opacity?: number;
  /** 'auto' picks the side that shows the lit muscles best */
  view?: BodyView | 'auto';
  /** kept for older callers, no longer used */
  scaleX?: number;
  /** force a character instead of following the user's choice */
  sex?: 'male' | 'female';
  /** draw only the lit muscles (used to fade highlights over a base figure) */
  maskOnly?: boolean;
  /** no dark plate behind the figure in the light theme (the caller already gives it a dark background) */
  bare?: boolean;
};

/** The character is drawn light on dark, so in the light theme it sits on a dark plate. */
export const BODY_BG = '#030A0D';

/** Three matching shades for primary / secondary / third muscle. */
export const limeShades = { a: '#D4FF3F', b: '#A9CC32', c: '#7F9A2A' };

export function Mannequin({ height, colors = {}, opacity = 1, view = 'auto', sex: sexProp, maskOnly, bare }: Props) {
  const app = useApp();
  const sex = sexProp ?? app.sex;
  const v = view === 'auto' ? bestView(colors) : view;
  const a = art[sex === 'female' ? 'f' : 'm'][v];
  const width = height * a.ratio;
  const fill = { position: 'absolute' as const, left: 0, top: 0, width, height };
  const masks = a.masks as Record<string, number>;
  const plate = !bare && !maskOnly && app.c.mode === 'light';
  const pad = plate ? Math.max(4, height * 0.06) : 0;
  return (
    <View
      style={
        plate
          ? { width: width + pad * 2.4, height: height + pad * 2, paddingVertical: pad, paddingHorizontal: pad * 1.2, borderRadius: Math.min(18, height * 0.16), backgroundColor: BODY_BG, opacity }
          : { width, height, opacity }
      }
      accessible={false}
    >
      <View style={{ width, height }}>
      {maskOnly ? null : <Image source={a.base} style={fill} resizeMode="stretch" />}
      {(Object.keys(colors) as Muscle[]).map((m) =>
        masks[m] && colors[m] ? (
          <Image key={m} source={masks[m]} style={[fill, { tintColor: colors[m], opacity: 0.86 }]} resizeMode="stretch" />
        ) : null,
      )}
      </View>
    </View>
  );
}
