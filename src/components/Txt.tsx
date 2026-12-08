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
  /** user content (names, captions, messages): take the direction from its first strong letter, not from the app language */
  autoDir?: boolean;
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

const STRONG = /[A-Za-z\u00C0-\u024F\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const RTL_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const ARABIC = /[\u0600-\u06FF\u0750-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** The plain text inside children; `deep` also reads nested <Txt> (which otherwise pick their own font). */
function textOf(node: React.ReactNode, deep = false): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((x) => textOf(x, deep)).join('');
  if (deep && React.isValidElement(node)) return textOf((node.props as { children?: React.ReactNode }).children, deep);
  return '';
}

/** 'rtl' or 'ltr' from the first strong letter (like dir="auto" on the web); null when there is none. */
export function detectDir(s: string): 'rtl' | 'ltr' | null {
  const m = s.match(STRONG);
  return m ? (RTL_CHAR.test(m[0]) ? 'rtl' : 'ltr') : null;
}

/**
 * Keeps a number, range, price or signed value in one left-to-right piece inside Arabic text,
 * so "+1.2 kg", "18–28%" or "$39.99" are not reversed (Unicode LTR isolate).
 */
// LRM marks inside the isolate: renderers that ignore isolates (some web engines) still keep the order
export const iso = (s: string | number) => `\u2066\u200E${s}\u200E\u2069`;

/** A signed number ("+1.2", "−0.5", "0.0") kept left-to-right; with a unit it stays on one line. */
export function signedIso(v: number, digits = 1, unit?: string) {
  const sign = v > 0 ? '+' : v < 0 ? '\u2212' : '';
  const num = iso(`${sign}${Math.abs(v).toFixed(digits)}`);
  return unit ? `${num}\u00A0${unit}` : num;
}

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
  autoDir,
  upper,
  style,
  children,
  ...rest
}: Props) {
  const { c, rtl } = useApp();
  const d = useDir();
  const text = v === 'num' ? textOf(children) : '';
  // user content follows its own first strong letter; app text follows the app language
  const contentDir = autoDir ? detectDir(textOf(children, true)) : null;
  const useArabic = arabic || (contentDir ? contentDir === 'rtl' : rtl && !latin);
  const fs = sc(size);

  let fontFamily: string;
  let lineHeight: number;
  let letterSpacing = 0;
  let textTransform: TextStyle['textTransform'] = upper ? 'uppercase' : 'none';

  // numbers are Oswald in both languages (digits are Western in Arabic too); only a "number" that
  // carries Arabic words (e.g. "اليوم 1") stays in Cairo, since Oswald has no Arabic letters
  const oswaldNum = v === 'num' && !ARABIC.test(text);
  if (useArabic && !oswaldNum) {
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

  // content written the other way from the app aligns to its own start (unless an align is given)
  const other = contentDir != null && (contentDir === 'rtl') !== rtl;
  const textAlign = align === 'center' ? 'center' : align === 'end' ? d.end : align === 'start' || !other ? d.start : d.end;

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
