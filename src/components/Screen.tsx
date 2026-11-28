import { BlurView } from 'expo-blur';
import React, { useEffect, useRef } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../state/app';
import { sc } from '../theme/scale';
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
}: {
  children: React.ReactNode;
  scroll?: boolean;
  /** leave room for the floating tab bar */
  tabs?: boolean;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  /** pinned at the bottom, above the home indicator (e.g. the main button) */
  footer?: React.ReactNode;
}) {
  const { c } = useApp();
  const insets = useSafeAreaInsets();
  const bottom = tabs ? sc(TAB_SPACE) + insets.bottom : footer ? sc(12) : insets.bottom + sc(20);
  const content = (
    <View style={[{ paddingHorizontal: sc(18), paddingTop: sc(6), gap: sc(gap), paddingBottom: bottom }, !scroll && { flex: 1 }, style]}>
      {children}
    </View>
  );
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {scroll ? (
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {footer ? <View style={{ paddingHorizontal: sc(18), paddingTop: sc(8), paddingBottom: insets.bottom + sc(12) }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Small message that slides in at the top and fades away. */
export function Toast() {
  const { toast, c } = useApp();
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
