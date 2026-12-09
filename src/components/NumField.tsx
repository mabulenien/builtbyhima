import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Press } from './ui';
import { Txt } from './Txt';
import { latinDigits } from '../lib/digits';

type Props = {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  /** + / − step; a step below 1 allows one decimal */
  step: number;
  size?: number;
  label: string;
  /** hide the + / − buttons and keep only the typed box */
  noButtons?: boolean;
};

/**
 * A number the person can simply tap and type (number keypad), with small
 * − / + buttons for fine tuning. Out-of-range values are pulled back in on blur.
 */
export function NumField({ value, onChange, min, max, step, size = 24, label, noButtons }: Props) {
  const { c, lang, showToast } = useApp();
  const decimals = step < 1 ? 1 : 0;
  const show = (v: number) => (decimals && v % 1 !== 0 ? v.toFixed(1) : String(Math.round(v * 10) / 10));
  const [text, setText] = useState(show(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused]);

  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
  const commit = () => {
    const parsed = parseFloat(latinDigits(text).replace(/[,٫]/g, '.'));
    const v = Number.isFinite(parsed) ? clamp(parsed) : value;
    // a number outside the range is pulled back in: say so, never change it silently
    if (Number.isFinite(parsed) && (parsed < min || parsed > max))
      showToast(lang === 'ar' ? `${label}: يُقبل من ${min} إلى ${max}، فضُبط على ${show(v)}.` : `${label} must be ${min}–${max}, so it was set to ${show(v)}.`);
    onChange(v);
    setText(show(v));
    setFocused(false);
  };
  const nudge = (delta: number) => {
    const v = clamp(value + delta);
    onChange(v);
    setText(show(v));
  };
  const btn = (delta: number, sign: string) => (
    <Press onPress={() => nudge(delta)} accessibilityLabel={`${label} ${sign}`}>
      <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" latin size={15} align="center">
          {sign}
        </Txt>
      </View>
    </Press>
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(8) }}>
      {noButtons ? null : btn(-step, '−')}
      <TextInput
        value={text}
        onChangeText={(v) => {
          const cleaned = latinDigits(v).replace(/[,٫]/g, '.').replace(/[^0-9.]/g, '');
          setText(cleaned);
          const parsed = parseFloat(cleaned);
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(Math.round(parsed * 10) / 10);
        }}
        onFocus={() => setFocused(true)}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        selectTextOnFocus
        maxLength={5}
        accessibilityLabel={label}
        style={{
          fontFamily: 'Oswald_600SemiBold',
          fontSize: sc(size),
          color: c.fg,
          width: sc(Math.max(58, size * 3.1)),
          textAlign: 'center',
          paddingVertical: sc(4),
          paddingHorizontal: sc(6),
          borderRadius: sc(10),
          borderWidth: 1,
          borderColor: focused ? c.limeText : c.line,
          backgroundColor: c.panel2,
        }}
      />
      {noButtons ? null : btn(step, '+')}
    </View>
  );
}
