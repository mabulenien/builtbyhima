// Building blocks of the coach dashboard that work on a phone and on a computer:
// the page frame, the side menu (computer), number tiles with a trend, a bar chart,
// a sparkline, panels and a responsive grid.
import { router, usePathname } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, ScrollView, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop } from 'react-native-svg';

import { CoachKey, useK } from '../i18n/coach';
import { useApp, useDir, useUI } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { Badge, Initials } from './CoachUI';
import { Icon, IconName } from './Icon';
import { Screen } from './Screen';
import { Label, Txt } from './Txt';
import { Avatar, Card, Pill, Press, Rise, Row } from './ui';

/** Ask before something that cannot be undone. Resolves true when the coach confirms. */
export function ask(message: string, yes: string, no: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    const w = globalThis as unknown as { confirm?: (m: string) => boolean };
    return Promise.resolve(w.confirm ? w.confirm(message) : true);
  }
  return new Promise((done) =>
    Alert.alert(message, undefined, [
      { text: no, style: 'cancel', onPress: () => done(false) },
      { text: yes, style: 'destructive', onPress: () => done(true) },
    ], { cancelable: true, onDismiss: () => done(false) }),
  );
}

/** A computer-size window: side menu, columns and tables instead of the phone layout. */
export function useWide() {
  const { width } = useWindowDimensions();
  return width >= 900;
}
/** Very wide (big Mac screen): more columns. */
export function useXL() {
  const { width } = useWindowDimensions();
  return width >= 1280;
}

export const NAV: { route: string; path: string; icon: IconName; label: CoachKey }[] = [
  { route: 'index', path: '/coach', icon: 'grid', label: 'tabToday' },
  { route: 'clients', path: '/coach/clients', icon: 'users', label: 'tabClients' },
  { route: 'progress', path: '/coach/progress', icon: 'trend', label: 'tabProgress' },
  { route: 'money', path: '/coach/money', icon: 'wallet', label: 'tabMoney' },
  { route: 'chats', path: '/coach/chats', icon: 'coach', label: 'tabChats' },
];

/** The side menu on a computer: brand, pages with what is waiting on each, the coach. */
export function SideNav() {
  const { c, name, set, avatar } = useApp();
  const d = useDir();
  const k = useK();
  const path = usePathname();
  const { rows, demo, reports } = useCoach();
  const unread = rows.reduce((a, r) => a + r.unread, 0);
  const review = rows.reduce((a, r) => a + r.to_review, 0);
  const active = (p: string) => (p === '/coach' ? path === '/coach' || path === '/coach/' : path.startsWith(p));
  const item = (icon: IconName, label: string, on: boolean, onPress: () => void, count = 0) => (
    <Press key={label} onPress={onPress} accessibilityLabel={label} haptic={false}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: on ? c.chip : 'transparent' }}>
        <Icon name={icon} size={19} color={on ? c.limeText : c.muted} />
        <Txt w={on ? 700 : 600} size={13.5} color={on ? c.fg : c.muted} style={{ flex: 1 }}>
          {label}
        </Txt>
        <Badge n={count} />
      </View>
    </Press>
  );
  return (
    <View style={{ width: 236, borderEndWidth: 1, borderColor: c.line, backgroundColor: c.mode === 'dark' ? '#0E0F12' : '#ECEDE7', paddingHorizontal: 14, paddingTop: 22, paddingBottom: 18, gap: 4 }}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingBottom: 22 }}>
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="display" size={13} color={c.onLime} latin align="center">
            BBH
          </Txt>
        </View>
        <View>
          <Txt w={800} size={14} latin>
            BBH Coach
          </Txt>
          <Txt size={11} muted>
            {k('dashTag')}
          </Txt>
        </View>
      </View>
      {NAV.map((x) => item(x.icon, k(x.label), active(x.path), () => router.navigate(x.path as never), x.route === 'chats' ? unread : x.route === 'index' ? review : 0))}
      <View style={{ height: 1, backgroundColor: c.line, marginVertical: 14, marginHorizontal: 8 }} />
      {item('plus', k('recordPayment'), false, () => router.push('/coach/payment' as never))}
      {item('flag', k('reportsNav'), path.startsWith('/coach/reports'), () => router.push('/coach/reports' as never), reports)}
      {item('train', k('myTraining'), false, () => {
        set({ coachMode: false });
        router.replace('/(tabs)');
      })}
      <View style={{ flex: 1 }} />
      {demo ? (
        <Press onPress={() => set({ coachDemo: false })} haptic={false}>
          <View style={{ borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, padding: 10, marginBottom: 12 }}>
            <Txt size={11} muted>
              {k('sampleOn')}
            </Txt>
            <Txt size={11} w={700} lime style={{ marginTop: 4 }}>
              {k('sampleHide')}
            </Txt>
          </View>
        </Press>
      ) : null}
      <Press onPress={() => router.push('/profile')} haptic={false} accessibilityLabel="profile">
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: 10, padding: 8, borderRadius: 12 }}>
          {avatar ? <Avatar size={32} /> : <Initials name={name || 'Coach'} size={32} />}
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13} numberOfLines={1}>
              {name || k('coach')}
            </Txt>
            <Txt size={11} muted>
              {k('coach')}
            </Txt>
          </View>
        </View>
      </Press>
    </View>
  );
}

/**
 * A dashboard page. Phone: the normal app page above the floating tab bar.
 * Computer: a wide page with room to breathe, at most 1360 wide.
 */
export function DashPage({ children, gap = 14 }: { children: React.ReactNode; gap?: number }) {
  const wide = useWide();
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  if (!wide) {
    return (
      <Screen tabs gap={gap}>
        {children}
      </Screen>
    );
  }
  return (
    <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 28, paddingBottom: 48, paddingHorizontal: 36 }}>
      <View style={{ width: '100%', maxWidth: 1360, alignSelf: 'center', gap: gap + 6 }}>{children}</View>
    </ScrollView>
  );
}

/** Page title with an optional line under it and buttons on the other side. */
export function DashHeader({ kicker, title, right }: { kicker?: string; title: string; right?: React.ReactNode }) {
  const d = useDir();
  const wide = useWide();
  return (
    <Rise i={0}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), flexWrap: wide ? 'wrap' : 'nowrap' }}>
        <View style={{ flex: 1, minWidth: wide ? 180 : 0 }}>
          {kicker ? (
            <Txt size={11.5} muted>
              {kicker}
            </Txt>
          ) : null}
          <Txt v="display" size={wide ? 26 : 24} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
            {title}
          </Txt>
        </View>
        {right ? <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>{right}</View> : null}
      </View>
    </Rise>
  );
}

/** A lime (or plain) button with an icon, sized for a toolbar. */
export function ActionBtn({ icon, label, onPress, plain }: { icon?: IconName; label: string; onPress: () => void; plain?: boolean }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <Press onPress={onPress} accessibilityLabel={label}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), borderRadius: 999, paddingVertical: sc(8), paddingHorizontal: sc(14), backgroundColor: plain ? c.panel2 : c.lime, borderWidth: 1, borderColor: plain ? c.line : c.lime }}>
        {icon ? <Icon name={icon} size={sc(15)} color={plain ? c.fg : c.onLime} strokeWidth={2.2} /> : null}
        <Txt w={700} size={12} color={plain ? c.fg : c.onLime}>
          {label}
        </Txt>
      </View>
    </Press>
  );
}

/**
 * Columns on a computer, one under the other on a phone.
 * `cols` gives each column's share, e.g. [3, 2].
 */
export function Cols({ cols, children, gap = 14, phoneCols }: { cols: number[]; children: React.ReactNode; gap?: number; phoneCols?: number[] }) {
  const wide = useWide();
  const d = useDir();
  const kids = React.Children.toArray(children);
  const shares = wide ? cols : phoneCols;
  if (!shares) return <View style={{ gap: sc(gap) }}>{kids}</View>;
  return (
    <View style={{ flexDirection: d.row, gap: sc(gap), alignItems: 'stretch' }}>
      {kids.map((child, i) => (
        <View key={i} style={{ flex: shares[i] ?? 1, minWidth: 0, gap: sc(gap) }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Tiles that wrap: `per` tiles in a line on a computer, `phone` on a phone. */
export function TileGrid({ children, per, phone = 2, gap = 10 }: { children: React.ReactNode; per: number; phone?: number; gap?: number }) {
  const wide = useWide();
  const d = useDir();
  const [w, setW] = useState(0);
  const n = wide ? per : phone;
  const g = sc(gap);
  const kids = React.Children.toArray(children);
  const each = w ? (w - g * (n - 1)) / n : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: d.row, flexWrap: 'wrap', gap: g }}>
      {w
        ? kids.map((child, i) => (
            // an odd tile left alone on the last line takes the whole line
            <View key={i} style={{ width: i === kids.length - 1 && kids.length % n === 1 && n > 1 ? w : each }}>
              {child}
            </View>
          ))
        : null}
    </View>
  );
}

/** A card with a title line (and something on the other side of it). */
export function Panel({ title, right, children, pad = 16, style, flush }: { title?: string; right?: React.ReactNode; children: React.ReactNode; pad?: number; style?: ViewStyle; flush?: boolean }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <View style={[{ borderRadius: sc(20), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder, overflow: 'hidden' }, c.shadow ? { shadowColor: '#0E1012', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } } : null, style]}>
      {title ? (
        <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', gap: sc(8), paddingHorizontal: sc(pad), paddingTop: sc(pad - 2), paddingBottom: flush ? sc(10) : 0 }}>
          <Label>{title}</Label>
          {right}
        </View>
      ) : null}
      <View style={{ padding: flush ? 0 : sc(pad), paddingTop: title && !flush ? sc(10) : flush ? 0 : sc(pad) }}>{children}</View>
    </View>
  );
}

/** Up or down against last period, in green or red (`good` says which way is good). */
export function Delta({ pct, good = 'up' }: { pct: number | null; good?: 'up' | 'down' }) {
  const { c, n } = useUI();
  if (pct == null || !isFinite(pct)) return null;
  const up = pct >= 0;
  const fine = up === (good === 'up');
  const color = Math.abs(pct) < 0.005 ? c.muted : fine ? c.limeText : c.red;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 999, paddingHorizontal: sc(6), paddingVertical: sc(1.5), backgroundColor: Math.abs(pct) < 0.005 ? c.panel2 : fine ? c.limeSoft : 'rgba(255,90,90,0.14)' }}>
      <Txt w={700} size={10} color={color} latin>
        {n(`${up ? '▲' : '▼'} ${Math.abs(Math.round(pct * 100))}%`)}
      </Txt>
    </View>
  );
}

/** A number tile: icon, label, big value, a small line under it, and a trend line. */
export function Kpi({ icon, label, value, sub, delta, good, spark, tone, onPress }: { icon: IconName; label: string; value: string; sub?: string; delta?: number | null; good?: 'up' | 'down'; spark?: number[]; tone?: 'lime' | 'red' | 'orange'; onPress?: () => void }) {
  const { c } = useUI();
  const d = useDir();
  const wide = useWide();
  const accent = tone === 'red' ? c.red : tone === 'orange' ? c.orange : tone === 'lime' ? c.limeText : c.fg;
  const body = (
    <View style={{ borderRadius: sc(18), backgroundColor: c.panel, borderWidth: 1, borderColor: tone === 'lime' ? c.hlBorder : c.cardBorder, padding: sc(wide ? 14 : 12), gap: sc(6), minHeight: sc(wide ? 118 : 112), flexGrow: 1 }}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(7) }}>
        <View style={{ width: sc(22), height: sc(22), borderRadius: sc(7), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={sc(12)} color={tone ? accent : c.muted} strokeWidth={2} />
        </View>
        <Txt size={wide ? 11.5 : 10.5} w={600} muted numberOfLines={2} style={{ flex: 1 }}>
          {label}
        </Txt>
      </View>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
        <Txt v="num" size={wide ? 25 : 21} color={accent} numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </Txt>
        {/* no room beside the money when the tiles are narrow: without a trend line it sits at the bottom */}
        {wide && delta != null && spark ? <Delta pct={delta} good={good} /> : null}
      </View>
      {!wide && delta != null ? (
        <View style={{ flexDirection: d.row }}>
          <Delta pct={delta} good={good} />
        </View>
      ) : null}
      <View style={{ flexDirection: d.row, alignItems: 'flex-end', gap: sc(8), marginTop: 'auto' }}>
        <Txt size={wide ? 11 : 10} muted numberOfLines={2} style={{ flex: 1 }}>
          {sub ?? ' '}
        </Txt>
        {wide && delta != null && !spark ? <Delta pct={delta} good={good} /> : null}
        {wide && spark && spark.length > 1 ? (
          <View style={{ width: sc(70) }}>
            <Sparkline points={spark} height={26} color={tone === 'red' ? c.red : c.limeText} />
          </View>
        ) : null}
      </View>
    </View>
  );
  return onPress ? (
    <Press onPress={onPress} accessibilityLabel={label} style={{ flexGrow: 1 }}>
      {body}
    </Press>
  ) : (
    body
  );
}

/** A tiny trend line with a soft fill and a dot on the newest value. */
export function Sparkline({ points, height = 28, color }: { points: number[]; height?: number; color?: string }) {
  const { c, rtl } = useUI();
  const [w, setW] = useState(0);
  const h = sc(height);
  const col = color ?? c.limeText;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const x = (i: number) => {
    const f = points.length === 1 ? 0.5 : i / (points.length - 1);
    return 3 + (rtl ? 1 - f : f) * (w - 6);
  };
  const y = (v: number) => 3 + (1 - (v - min) / (max - min || 1)) * (h - 6);
  const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const [id] = useState(() => `sp${Math.round(Math.random() * 1e6)}`);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 && points.length > 1 ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={col} stopOpacity={0.25} />
              <Stop offset="1" stopColor={col} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`${line} L${x(points.length - 1).toFixed(1)},${h} L${x(0).toFixed(1)},${h} Z`} fill={`url(#${id})`} />
          <Path d={line} stroke={col} strokeWidth={1.8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(points.length - 1)} cy={y(points[points.length - 1])} r={2.6} fill={col} />
        </Svg>
      ) : null}
    </View>
  );
}

/**
 * Bars over time with soft grid lines. The newest bar is lime; tap or hover a bar to read it.
 * `fmt` writes a value (money, count); `labels` sit under the bars.
 */
export function BarChart({ values, labels, fmt, height = 170, highlightLast = true }: { values: number[]; labels: string[]; fmt: (v: number) => string; height?: number; highlightLast?: boolean }) {
  const { c, rtl } = useUI();
  const [w, setW] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const h = sc(height);
  const top = sc(26);
  const bottom = sc(20);
  const left = sc(4);
  const max = Math.max(1, ...values) * 1.08;
  const n = values.length;
  const slot = w ? (w - left) / n : 0;
  const bw = Math.min(sc(34), slot * 0.58);
  const xAt = (i: number) => left + (rtl ? n - 1 - i : i) * slot + (slot - bw) / 2;
  const yAt = (v: number) => top + (1 - v / max) * (h - top - bottom);
  const shown = pick ?? (highlightLast ? n - 1 : null);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 ? (
        <>
          <Svg width={w} height={h}>
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <Line key={f} x1={0} x2={w} y1={yAt(max * f / 1.08)} y2={yAt(max * f / 1.08)} stroke={c.line} strokeWidth={1} strokeDasharray="3 5" />
            ))}
            {values.map((v, i) => {
              const on = i === shown;
              const y = yAt(v);
              const bh = Math.max(v > 0 ? 3 : 0, h - bottom - y);
              return <Rect key={i} x={xAt(i)} y={h - bottom - bh} width={bw} height={bh} rx={Math.min(6, bw / 2)} fill={on ? c.lime : c.mode === 'dark' ? '#2C3138' : '#D5D9CF'} />;
            })}
          </Svg>
          {/* tap targets and labels */}
          {values.map((v, i) => (
            <Press key={i} haptic={false} onPress={() => setPick(pick === i ? null : i)} accessibilityLabel={`${labels[i]} ${fmt(v)}`} style={{ position: 'absolute', left: left + (rtl ? n - 1 - i : i) * slot, width: slot, top: 0, bottom: 0 }}>
              <View
                style={{ flex: 1 }}
                {...(Platform.OS === 'web' ? ({ onMouseEnter: () => setPick(i), onMouseLeave: () => setPick(null) } as object) : {})}
              />
            </Press>
          ))}
          {labels.map((l, i) => (
            <View key={i} pointerEvents="none" style={{ position: 'absolute', left: left + (rtl ? n - 1 - i : i) * slot, width: slot, bottom: 0 }}>
              <Txt size={9.5} muted={i !== shown} w={i === shown ? 700 : 400} align="center" numberOfLines={1}>
                {l}
              </Txt>
            </View>
          ))}
          {shown != null ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: Math.max(0, yAt(values[shown]) - sc(24)), left: Math.min(Math.max(0, xAt(shown) + bw / 2 - sc(50)), w - sc(100)), width: sc(100), alignItems: 'center' }}>
              <View style={{ borderRadius: 8, paddingHorizontal: sc(7), paddingVertical: sc(2), backgroundColor: c.fg }}>
                <Txt w={800} size={10.5} color={c.bg} latin align="center" numberOfLines={1}>
                  {fmt(values[shown])}
                </Txt>
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** A thin bar split in parts (e.g. payment methods). */
export function SplitBar({ parts }: { parts: { value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <View style={{ flexDirection: 'row', height: sc(8), borderRadius: 4, overflow: 'hidden', gap: 2 }}>
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <View key={i} style={{ flex: p.value / total, backgroundColor: p.color }} />
      ))}
    </View>
  );
}

/** Small coloured word in a pill (Paid, Pending, Ending…). */
export function Tag({ text, tone }: { text: string; tone: 'lime' | 'red' | 'orange' | 'soft' | 'blue' }) {
  const { c } = useUI();
  const fg = tone === 'lime' ? c.limeText : tone === 'red' ? c.red : tone === 'orange' ? c.orange : tone === 'blue' ? c.blue : c.muted;
  const bg = tone === 'lime' ? c.limeSoft : tone === 'red' ? 'rgba(255,90,90,0.14)' : tone === 'orange' ? 'rgba(255,122,61,0.15)' : tone === 'blue' ? 'rgba(90,184,255,0.15)' : c.panel2;
  return (
    <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: sc(8), paddingVertical: sc(2), backgroundColor: bg }}>
      <Txt w={700} size={10.5} color={fg} numberOfLines={1}>
        {text}
      </Txt>
    </View>
  );
}

/** Empty state inside a panel. */
export function Empty({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const { c } = useUI();
  return (
    <View style={{ alignItems: 'center', paddingVertical: sc(22), gap: sc(6) }}>
      <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={sc(18)} color={c.muted} />
      </View>
      <Txt w={700} size={13} align="center">
        {title}
      </Txt>
      {body ? (
        <Txt size={11.5} muted align="center" style={{ maxWidth: 320 }}>
          {body}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * The first load of the coach's data failed: say so with a retry, instead of showing an empty
 * business ("0 clients"). Shows nothing once anything has loaded.
 */
export function LoadError() {
  const k = useK();
  const { loaded, loadError, refresh } = useCoach();
  const [busy, setBusy] = useState(false);
  if (loaded || !loadError) return null;
  return (
    <Card>
      <Txt w={700} size={13.5}>
        {k('loadFailed')}
      </Txt>
      <Txt size={11.5} muted style={{ marginTop: sc(2), lineHeight: sc(18) }}>
        {k('loadFailedD')}
      </Txt>
      <Row style={{ marginTop: sc(10) }}>
        <Pill
          lime
          big
          onPress={async () => {
            if (busy) return;
            setBusy(true);
            await refresh();
            setBusy(false);
          }}
        >
          {busy ? '…' : k('retry')}
        </Pill>
      </Row>
    </Card>
  );
}
