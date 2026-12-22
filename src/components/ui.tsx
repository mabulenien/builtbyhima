import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, AccessibilityRole, AccessibilityState, Animated, Easing, Image, Insets, Platform, Pressable, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { avatarImage } from '../data/avatars';
import { useApp, useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Icon, IconName } from './Icon';
import { Txt } from './Txt';

// Respect the phone's "Reduce Motion" setting: animations finish instantly.
let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => {
    reduceMotion = v;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
  reduceMotion = v;
});
const dur = (ms: number) => (reduceMotion ? 0 : ms);

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};
export const thud = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
};
export const success = () => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

/** A row that follows the language direction. */
export function Row({ style, gap = 10, between, align = 'center', ...rest }: ViewProps & { gap?: number; between?: boolean; align?: ViewStyle['alignItems'] }) {
  const d = useDir();
  return (
    <View
      {...rest}
      style={[{ flexDirection: d.row, alignItems: align, gap: sc(gap), justifyContent: between ? 'space-between' : undefined }, style]}
    />
  );
}

/** Wrapper that adds a press effect and a light haptic. */
export function Press({
  onPress,
  style,
  children,
  haptic = true,
  disabled,
  accessibilityLabel,
  onLongPress,
  hitSlop = 8,
  role = 'button',
  state,
}: {
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  haptic?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** extra touch area around the control (Apple asks for at least 44 pt) */
  hitSlop?: number | Insets;
  role?: AccessibilityRole;
  state?: AccessibilityState;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={state}
      disabled={disabled}
      // Apple asks for touch targets of at least 44 pt; this widens small controls
      hitSlop={hitSlop}
      onPress={() => {
        if (haptic) tap();
        onPress?.();
      }}
      onLongPress={onLongPress}
      style={({ pressed }) => [style, { opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      {children}
    </Pressable>
  );
}

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pad?: number;
  padV?: number;
  padH?: number;
  highlight?: boolean;
  dashed?: boolean;
  border?: string;
  bg?: string;
  onPress?: () => void;
  onLongPress?: () => void;
};

/** Rounded card with the soft gradient from the design. */
const OUTER_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'width', 'minWidth', 'maxWidth', 'alignSelf', 'margin', 'marginTop', 'marginBottom', 'marginHorizontal', 'marginVertical', 'marginStart', 'marginEnd', 'marginLeft', 'marginRight'] as const;

export function Card({ children, style, pad = 14, padV, padH, highlight, dashed, border, bg, onPress, onLongPress }: CardProps) {
  const { c } = useUI();
  const colors: [string, string] = highlight ? [c.hlTop, c.hlBottom] : [c.cardTop, c.cardBottom];
  // a pressable card: its size and place in the parent's row (flex, width, margins) go on the
  // pressable wrapper, which is what sits in that row; the card itself then fills the wrapper
  let outer: ViewStyle | null = null;
  let own: StyleProp<ViewStyle> = style;
  if (onPress) {
    const f = { ...(StyleSheet.flatten(style) ?? {}) } as Record<string, unknown>;
    const o: Record<string, unknown> = {};
    for (const k of OUTER_KEYS) {
      if (f[k] !== undefined) {
        o[k] = f[k];
        delete f[k];
      }
    }
    if (Object.keys(o).length) {
      outer = o as ViewStyle;
      own = [f as ViewStyle, { flexGrow: 1 }];
    }
  }
  const inner = (
    <View
      style={[
        {
          borderRadius: sc(22),
          borderWidth: dashed ? 1.5 : 1,
          borderStyle: dashed ? 'dashed' : 'solid',
          borderColor: border ?? (highlight ? c.hlBorder : dashed ? c.line : c.cardBorder),
          overflow: 'hidden',
          backgroundColor: bg ?? c.panel,
        },
        c.shadow && !bg
          ? { shadowColor: '#0E1012', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 }
          : null,
        own,
      ]}
    >
      {!bg && !dashed ? (
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={highlight ? { x: 1, y: 0.6 } : { x: 0, y: 1 }}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
      ) : null}
      <View style={{ paddingVertical: sc(padV ?? pad), paddingHorizontal: sc(padH ?? pad) }}>{children}</View>
    </View>
  );
  if (onPress) return <Press onPress={onPress} onLongPress={onLongPress} style={outer ?? undefined}>{inner}</Press>;
  return inner;
}

export function Btn({
  title,
  onPress,
  ghost,
  small,
  icon,
  style,
  glow,
  stretch,
}: {
  title: string;
  onPress?: () => void;
  ghost?: boolean;
  small?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  glow?: boolean;
  /** small button that still fills its container */
  stretch?: boolean;
}) {
  const { c } = useUI();
  const d = useDir();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!glow) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    const t = setTimeout(() => loop.start(), 1500);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [glow, pulse]);
  const fg = ghost ? c.fg : c.onLime;
  return (
    <Press onPress={onPress} style={style}>
      {glow ? (
        // the breathing light is its own layer whose opacity runs on the native side (no JS work every frame)
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 999,
            backgroundColor: c.lime,
            shadowColor: c.lime,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.55,
            shadowRadius: 10,
            opacity: pulse,
          }}
        />
      ) : null}
      <Animated.View
        style={{
          borderRadius: 999,
          paddingVertical: sc(small ? 8 : 13),
          paddingHorizontal: sc(small ? 14 : 16),
          backgroundColor: ghost ? 'transparent' : c.lime,
          borderWidth: ghost ? 1 : 0,
          borderColor: c.line,
          flexDirection: d.row,
          alignItems: 'center',
          justifyContent: 'center',
          gap: sc(7),
          alignSelf: small && !stretch ? d.alignStart : 'stretch',
        }}
      >
        {icon ? <Icon name={icon} size={sc(small ? 14 : 16)} color={fg} strokeWidth={2} /> : null}
        <Txt w={800} size={small ? 12 : 14} color={fg} align="center">
          {title}
        </Txt>
      </Animated.View>
    </Press>
  );
}

export function Pill({
  children,
  lime,
  solid,
  icon,
  style,
  onPress,
  big,
  warn,
}: {
  children: React.ReactNode;
  lime?: boolean;
  /** orange: news that goes the wrong way */
  warn?: boolean;
  solid?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  big?: boolean;
}) {
  const { c } = useUI();
  const d = useDir();
  const color = solid ? c.onLime : warn ? c.orange : lime ? c.limeText : c.muted;
  const content = (
    <View
      style={[
        {
          flexDirection: d.row,
          alignItems: 'center',
          gap: sc(4),
          borderRadius: 999,
          paddingVertical: sc(big ? 6 : 3),
          paddingHorizontal: sc(big ? 11 : 9),
          backgroundColor: solid ? c.lime : warn ? 'rgba(252,147,31,0.16)' : lime ? c.limeSoft : c.panel2,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={sc(12)} color={color} /> : null}
      <Txt w={700} size={10} color={color}>
        {children}
      </Txt>
    </View>
  );
  // a small pill is ~20-26 pt tall: the touch area grows to at least 44 pt around it
  return onPress ? (
    <Press onPress={onPress} hitSlop={{ top: big ? 10 : 12, bottom: big ? 10 : 12, left: 8, right: 8 }}>
      {content}
    </Press>
  ) : (
    content
  );
}

/** Progress bar that fills in when it appears. */
export function Bar({ value, color, height = 6, delay = 400 }: { value: number; color?: string; height?: number; delay?: number }) {
  const { c, flip } = useUI();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(1, value)),
      duration: dur(1100),
      delay: dur(delay),
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [value, anim, delay]);
  return (
    <View style={{ height: sc(height), borderRadius: 4, backgroundColor: c.line, overflow: 'hidden', flexDirection: flip ? 'row-reverse' : 'row' }}>
      <Animated.View
        style={{
          height: '100%',
          borderRadius: 4,
          backgroundColor: color ?? c.lime,
          width: '100%',
          transformOrigin: flip ? 'right' : 'left',
          transform: [{ scaleX: anim }],
        }}
      />
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Progress ring that draws itself when it appears. */
export function Ring({
  size,
  stroke,
  value,
  color,
  children,
}: {
  size: number;
  stroke: number;
  value: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const { c, rtl } = useUI();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(1, value)),
      duration: dur(1400),
      delay: dur(300),
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [value, anim]);
  const offset = anim.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }, ...(rtl ? [{ scaleY: -1 }] : [])] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? c.lime}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset as unknown as number}
        />
      </Svg>
      {children}
    </View>
  );
}

/** On/off switch. `label` says what it switches (read by VoiceOver with its on/off state). */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  const { c, rtl, lang } = useUI();
  const anim = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: on ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [on, anim]);
  const w = sc(40);
  const h = sc(24);
  const k = h - 4;
  return (
    <Press
      onPress={() => onChange(!on)}
      role="switch"
      state={{ checked: on }}
      accessibilityLabel={label ?? (lang === 'ar' ? (on ? 'مفعّل' : 'غير مفعّل') : on ? 'On' : 'Off')}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
    >
      <View style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: on ? c.lime : c.line, justifyContent: 'center', transform: rtl ? [{ scaleX: -1 }] : [] }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: 2,
            transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, w - k - 4] }) }],
            width: k,
            height: k,
            borderRadius: k / 2,
            backgroundColor: on ? '#0B0C0E' : '#8A8F88',
          }}
        />
      </View>
    </Press>
  );
}

/** Segmented control, e.g. Dark / Light / Auto. */
export function Seg<T extends string>({ options, value, onChange, tight }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; /** three long labels on a phone */ tight?: boolean }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <View style={{ flexDirection: d.row, padding: 3, gap: 2, borderRadius: 999, backgroundColor: c.panel2 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press key={o.value} onPress={() => onChange(o.value)} role="tab" state={{ selected: on }} accessibilityLabel={o.label}>
            {/* 38 + the 3 pt padding on each side = a 44 pt tall control */}
            <View style={{ minHeight: 38, justifyContent: 'center', paddingHorizontal: sc(tight ? 9 : 12), borderRadius: 999, backgroundColor: on ? c.fg : 'transparent' }}>
              <Txt w={700} size={10.5} color={on ? c.bg : c.muted}>
                {o.label}
              </Txt>
            </View>
          </Press>
        );
      })}
    </View>
  );
}

/** What a screen reader says for an icon button that has no label of its own, in the app's language. */
const ICON_LABEL: Partial<Record<IconName, [string, string]>> = {
  back: ['Back', 'رجوع'],
  close: ['Close', 'إغلاق'],
  bell: ['Notifications', 'الإشعارات'],
  me: ['Profile', 'الملف الشخصي'],
  plus: ['Add', 'إضافة'],
  share: ['Share', 'مشاركة'],
  train: ['Training', 'التمرين'],
  trash: ['Delete', 'حذف'],
  cam: ['Camera', 'الكاميرا'],
  search: ['Search', 'بحث'],
  swap: ['Swap', 'تبديل'],
  refresh: ['Refresh', 'تحديث'],
  send: ['Send', 'إرسال'],
  mic: ['Record voice note', 'تسجيل رسالة صوتية'],
  play: ['Play', 'تشغيل'],
  pause: ['Pause', 'إيقاف مؤقت'],
  flag: ['Report', 'إبلاغ'],
  ban: ['Block', 'حظر'],
  calendar: ['Calendar', 'التقويم'],
  chev: ['Open', 'فتح'],
  check: ['Done', 'تم'],
  scan: ['Scan', 'مسح'],
  heart: ['Health', 'الصحة'],
};

/** Round glass icon button (back, bell, swap). */
export function IconBtn({ name, onPress, mirror, label }: { name: IconName; onPress?: () => void; mirror?: boolean; label?: string }) {
  const { c, lang } = useUI();
  const d = useDir();
  const size = sc(38);
  return (
    <Press onPress={onPress} accessibilityLabel={label ?? ICON_LABEL[name]?.[lang === 'ar' ? 1 : 0]}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.chip,
          borderWidth: 1,
          borderColor: c.chipBorder,
          alignItems: 'center',
          justifyContent: 'center',
          transform: mirror ? d.mirror : [],
        }}
      >
        <Icon name={name} size={sc(17)} color={c.fg} />
      </View>
    </Press>
  );
}

const faces = { m: require('../../assets/brand/face-m.png'), f: require('../../assets/brand/face-f.png') };

/** Circle avatar: the head of the app's character, a man or a woman to match the person. */
// `of` draws someone else (the coach); without it the avatar is the user's own character
export function Avatar({ size = 34, onPress, of, id, uri }: { name?: string; size?: number; onPress?: () => void; of?: 'male' | 'female'; /** someone else's avatar id */ id?: string | null; /** someone else's photo */ uri?: string | null }) {
  const { c, sex: mine, lang, avatar, avatarPhoto } = useApp();
  const sex = of ?? mine;
  const s = sc(size);
  // whose: another person's (id / uri), or mine when no "of" is given
  const own = !of && id === undefined && uri === undefined;
  const photo = uri ?? (own && avatar === 'photo' ? avatarPhoto : null);
  const icon = avatarImage(own ? avatar : id);
  const inner = (
    <View
      style={{
        width: s,
        height: s,
        borderRadius: s / 2,
        // the character is drawn light, so it always sits on the dark brand ink
        backgroundColor: '#030A0D',
        borderWidth: 1.5,
        borderColor: c.limeText,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: photo || icon ? 'center' : 'flex-end',
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: s, height: s }} resizeMode="cover" />
      ) : icon ? (
        <Image source={icon} style={{ width: s, height: s }} resizeMode="cover" />
      ) : (
        <Image source={sex === 'female' ? faces.f : faces.m} style={{ width: s * 0.92, height: s * 0.92 }} resizeMode="contain" />
      )}
    </View>
  );
  return onPress ? (
    <Press onPress={onPress} accessibilityLabel={lang === 'ar' ? 'الملف الشخصي' : 'Profile'}>
      {inner}
    </Press>
  ) : (
    inner
  );
}

/** Small lime check circle (done) or empty ring (not done). */
export function CheckDot({ done, size = 22, onPress }: { done: boolean; size?: number; onPress?: () => void }) {
  const { c, lang } = useUI();
  const s = sc(size);
  const dot = (
    <View
      style={{
        width: s,
        height: s,
        borderRadius: s / 2,
        backgroundColor: done ? c.lime : 'transparent',
        borderWidth: done ? 0 : 1.5,
        borderColor: c.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {done ? <Icon name="check" size={s * 0.6} color={c.onLime} /> : null}
    </View>
  );
  return onPress ? (
    <Press onPress={onPress} role="checkbox" state={{ checked: done }} accessibilityLabel={lang === 'ar' ? (done ? 'تم' : 'لم يتم') : done ? 'Done' : 'Not done'}>
      {dot}
    </Press>
  ) : (
    dot
  );
}

/** Fades and slides children up when the screen opens (staggered by index). */
export function Rise({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: dur(600),
      delay: dur(Math.min(i, 6) * 60),
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [anim, i]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function Divider() {
  const { c } = useUI();
  return <View style={{ height: 1, backgroundColor: c.line }} />;
}
