import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Keyboard, type LayoutChangeEvent, Platform, type ScrollView, TextInput, View } from 'react-native';

import { useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Press } from './ui';

// The keyboard never hides a button (owner, Dec 22). While it is up on an iPhone, a small bar sits right on
// top of it with the page's own main button (Next, Save, Done…) and a button that puts the keyboard away.
// Swiping the page does the same (keyboardDismissMode="on-drag" on every page).

/**
 * One page with boxes to type in. Give `rootRef` and `onFocus` to the page's outer view, `inset` to the scroll view
 * (as contentInset) and `onScrollY` its position, and draw `bar(button)` last.
 */
export function useKeyboardBar(scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>) {
  const { c, lang } = useUI();
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const y = useRef(0);
  const [up, setUp] = useState<{ bottom: number } | null>(null);
  const [height, setHeight] = useState(0);
  const h = useRef(0);
  const reveal = useRef(() => {});
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let top = 0;
    // the phone scrolls the box being typed in to just above the keyboard; the bar needs its own room.
    // A tall text box is left alone while its top is visible (the phone follows the cursor in it).
    reveal.current = () => {
      const box = TextInput.State.currentlyFocusedInput();
      if (!box) return;
      box.measureInWindow((_x, by, _w, bh) => {
        const under = by + Math.min(bh, sc(90)) - (top - h.current - sc(8));
        if (under > 0) scrollRef.current?.scrollTo({ y: y.current + under, animated: true });
      });
    };
    const show = Keyboard.addListener('keyboardWillShow', (e) => {
      top = e.endCoordinates.screenY;
      const place = (bottomEdge: number) => {
        const bottom = Math.max(0, bottomEdge - top);
        setUp((was) => {
          if (!was) {
            slide.setValue(bottom);
            Animated.timing(slide, { toValue: 0, duration: e.duration || 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
          }
          return was?.bottom === bottom ? was : { bottom };
        });
      };
      if (rootRef.current) rootRef.current.measureInWindow((_x, py, _w, ph) => place(py + ph));
      else place(Dimensions.get('window').height);
    });
    const shown = Keyboard.addListener('keyboardDidShow', () => reveal.current());
    const hide = Keyboard.addListener('keyboardWillHide', () => setUp(null));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, [scrollRef, slide]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    h.current = e.nativeEvent.layout.height;
    setHeight(e.nativeEvent.layout.height);
  }, []);
  const onScrollY = useCallback((v: number) => {
    y.current = v;
  }, []);

  // going from one box to the next while the keyboard is already up
  const onFocus = useCallback(() => {
    setTimeout(() => reveal.current(), 80);
  }, []);

  const bar = (button?: React.ReactNode) =>
    up ? (
      <Animated.View
        onLayout={onLayout}
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: up.bottom, transform: [{ translateY: slide }], flexDirection: lang === 'ar' ? 'row-reverse' : 'row', alignItems: 'center', gap: sc(10), paddingHorizontal: sc(14), paddingVertical: sc(8), ...(button ? { backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line } : null) }}
      >
        <View style={{ flex: 1 }} pointerEvents="box-none">{button}</View>
        <Press onPress={() => Keyboard.dismiss()} accessibilityLabel={lang === 'ar' ? 'إخفاء لوحة المفاتيح' : 'Hide the keyboard'} hitSlop={8}>
          <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel2, borderWidth: 1, borderColor: c.line }}>
            <View style={{ transform: [{ rotate: '90deg' }] }}>
              <Icon name="chev" size={sc(17)} color={c.fg} strokeWidth={2.4} />
            </View>
          </View>
        </Press>
      </Animated.View>
    ) : null;

  return { rootRef, onFocus, onScrollY, typing: !!up, inset: up ? { bottom: up.bottom + height } : undefined, bar };
}
