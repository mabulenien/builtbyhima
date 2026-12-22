import { BlurView } from 'expo-blur';
import { useIsFocused } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, StyleProp, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { onScrollBy, onScrollTop } from '../lib/scrollTop';
import { useUI, useToast } from '../state/app';
import { sc } from '../theme/scale';
import { useKeyboardBar } from './KeyboardBar';
import { Txt } from './Txt';

export const TAB_SPACE = 98;

/** Page container: safe area, background, side padding, optional scrolling. */
export function Screen({
  children,
  scroll = true,
  tabs,
  gap = 10,
  style,
  footer,
  typingFooter,
  scrollRef,
  onScrollY,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  /** leave room for the floating tab bar */
  tabs?: boolean;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  /** pinned at the bottom, above the home indicator (e.g. the main button) */
  footer?: React.ReactNode;
  /** what sits on top of the keyboard while typing, when the footer holds more than the main button */
  typingFooter?: React.ReactNode;
  /** to scroll the page from the screen (e.g. the active set into view) */
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  /** the scroll position (null = unchanged) and the visible height, as they change */
  onScrollY?: (y: number | null, height: number) => void;
}) {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const own = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const ref = scrollRef ?? own;
  const focused = useIsFocused();
  // a tab page: tapping its tab again scrolls it back to the top
  useEffect(() => {
    if (!tabs || !focused || !scroll) return;
    return onScrollTop(() => ref.current?.scrollTo({ y: 0, animated: true }));
  }, [tabs, focused, scroll, ref]);
  // the guided tour: bring the part it points at into view (the page you see only)
  const yRef = useRef(0);
  useEffect(() => {
    if (!focused || !scroll) return;
    return onScrollBy((dy) => ref.current?.scrollTo({ y: Math.max(0, yRef.current + dy), animated: true }));
  }, [focused, scroll, ref]);
  // While the keyboard is up, the main button moves to the bar on top of the keyboard, and the page
  // scrolls to the box being typed in.
  const keys = useKeyboardBar(ref);
  const inBar = !!footer && scroll && keys.typing;
  // on a computer browser the page stays a comfortable reading width in the middle
  const { width } = useWindowDimensions();
  const desk: ViewStyle | null = Platform.OS === 'web' && width >= 900 ? { width: '100%', maxWidth: 820, alignSelf: 'center', paddingTop: sc(24) } : null;
  const bottom = tabs ? sc(TAB_SPACE) + insets.bottom : footer ? sc(12) : insets.bottom + sc(20);
  const content = (
    <View style={[{ paddingHorizontal: sc(18), paddingTop: sc(6), gap: sc(gap), paddingBottom: bottom }, !scroll && { flex: 1 }, desk, style]}>
      {children}
      {scroll && keys.space ? <View style={{ height: keys.space }} /> : null}
    </View>
  );
  return (
    <View ref={keys.rootRef} style={{ flex: 1, backgroundColor: c.bg }}>
    <KeyboardAvoidingView enabled={!scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, paddingTop: insets.top }}>
      {scroll ? (
        <ScrollView
          ref={ref}
          // the status bar tap scrolls only the page you see (iOS needs exactly one such scroll view)
          scrollsToTop={focused}
          onScroll={(e) => {
            yRef.current = e.nativeEvent.contentOffset.y;
            keys.onScrollY(yRef.current);
            onScrollY?.(e.nativeEvent.contentOffset.y, e.nativeEvent.layoutMeasurement.height);
          }}
          onLayout={onScrollY ? (e) => onScrollY(null, e.nativeEvent.layout.height) : undefined}
          scrollEventThrottle={64}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {footer && !inBar ? <View style={[{ paddingHorizontal: sc(18), paddingTop: sc(8), paddingBottom: insets.bottom + sc(12) }, desk && { width: '100%', maxWidth: 820, alignSelf: 'center' }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
      {scroll ? keys.bar(typingFooter ?? footer) : null}
    </View>
  );
}

/** Small message that slides in at the top and fades away. */
export function Toast() {
  const { c } = useUI();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  const last = useRef<string | null>(null);
  if (toast) last.current = toast;
  useEffect(() => {
    Animated.timing(anim, { toValue: toast ? 1 : 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [toast, anim]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: insets.top + sc(8),
        left: sc(18),
        right: sc(18),
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
        zIndex: 100,
      }}
    >
      <View style={{ borderRadius: sc(18), overflow: 'hidden', borderWidth: 1, borderColor: c.glassBorder }}>
        <BlurView intensity={40} tint={c.mode === 'dark' ? 'dark' : 'light'} style={{ backgroundColor: c.glass, paddingVertical: sc(12), paddingHorizontal: sc(16) }}>
          <Txt w={700} size={12.5} align="center">
            {last.current}
          </Txt>
        </BlurView>
      </View>
    </Animated.View>
  );
}
