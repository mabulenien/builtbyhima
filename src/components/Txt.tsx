import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

type Weight = 400 | 500 | 600 | 700 | 800;

type Props = TextProps & {
  /** display = Oswald condensed headline (uppercase in English); num = Oswald numbers; body = Inter */
  v?: 'body' | 'display' | 'num';
  w?: Weight;
  size?: number;
  color?: string;
  muted?: boolean;
  lime?: boolean;
  /** force Arabic font even in English (for Arabic sub-labels) */
  arabic?: boolean;
  /** force Latin font even in Arabic (brand words like "BBH Pro") */
  latin?: boolean;
  align?: 'start' | 'end' | 'center';
  upper?: boolean;
  style?: StyleProp<TextStyle>;
};

const inter: Record<Weight, string> = {
  400: 'Inter_400Regular',
  500: 'Inter_500Medium',
  600: 'Inter_600SemiBold',
  700: 'Inter_700Bold',
  800: 'Inter_800ExtraBold',
};
const cairo: Record<Weight, string> = {
  400: 'Cairo_400Regular',
  500: 'Cairo_600SemiBold',
  600: 'Cairo_600SemiBold',
  700: 'Cairo_700Bold',
  800: 'Cairo_800ExtraBold',
};

export function Txt({
  v = 'body',
  w = 400,
  size = 12,
  color,
  muted,
  lime,
  arabic,
  latin,
  align,
  upper,
  style,
  children,
  ...rest
}: Props) {
  const { c, rtl } = useApp();
  const d = useDir();
  const useArabic = arabic || (rtl && !latin);
  const fs = sc(size);

  let fontFamily: string;
  let lineHeight: number;
  let letterSpacing = 0;
  let textTransform: TextStyle['textTransform'] = upper ? 'uppercase' : 'none';

  if (useArabic) {
    // Cairo for all Arabic text; headlines get the heaviest weight
    fontFamily = v === 'display' ? cairo[800] : cairo[v === 'num' ? 700 : w];
    lineHeight = v === 'display' ? fs * 1.35 : fs * 1.55;
  } else if (v === 'display' || v === 'num') {
    fontFamily = w >= 700 ? 'Oswald_700Bold' : 'Oswald_600SemiBold';
    lineHeight = v === 'display' ? fs * 1.08 : fs * 1.2;
    if (v === 'display') {
      textTransform = 'uppercase';
      letterSpacing = fs * 0.01;
    }
  } else {
    fontFamily = inter[w];
    lineHeight = fs * 1.4;
  }

  const textAlign = align === 'center' ? 'center' : align === 'end' ? d.end : d.start;

  return (
    <Text
      // follow the phone's larger text setting, up to 1.6x (layouts are checked at that size)
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        {
          fontFamily,
          fontSize: fs,
          lineHeight,
          letterSpacing,
          textTransform,
          color: color ?? (lime ? c.limeText : muted ? c.muted : c.fg),
          textAlign,
          writingDirection: useArabic ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Small uppercase label like "TODAY · COACH PLAN". */
export function Label({ children, lime, style }: { children: React.ReactNode; lime?: boolean; style?: StyleProp<TextStyle> }) {
  const { rtl } = useApp();
  return (
    <Txt
      w={700}
      size={rtl ? 11 : 9.5}
      muted={!lime}
      lime={lime}
      upper={!rtl}
      style={[{ letterSpacing: rtl ? 0 : 1.05 }, style]}
    >
      {children}
    </Txt>
  );
}
