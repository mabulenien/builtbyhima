import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { adherence, ClientRow, dateOf, daysSince, Flag, flags, initials, pkg, status } from '../data/coach';
import { CoachKey, useK } from '../i18n/coach';
import { useApp, useDir } from '../state/app';
import { useCoach } from '../state/coach';
import { sc } from '../theme/scale';
import { Icon, IconName } from './Icon';
import { Txt } from './Txt';
import { Avatar, Press } from './ui';
import { useFace } from '../data/faces';

// Shared pieces of the coach's side: the client avatar, reason chips, the client row,
// the weight chart and the coach's own tab bar.

const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** "30 Nov" / "30 نوفمبر" */
export const shortDate = (s: string, lang: 'en' | 'ar') => {
  const d = s.length > 10 ? new Date(s) : dateOf(s);
  return `${d.getDate()} ${(lang === 'ar' ? monthsAr : monthsEn)[d.getMonth()]}`;
};

/** A time for chat lists: 14:05 today, otherwise "yesterday" or the date. */
export function useWhen() {
  const { lang, n } = useApp();
  const k = useK();
  return {
    /** today / yesterday / 3d ago / never */
    ago: (s: string | null) => {
      if (!s) return k('never');
      const d = daysSince(s);
      return d <= 0 ? k('today') : d === 1 ? k('d1Ago') : k('dAgo', { n: n(d) });
    },
    clock: (iso: string) => {
      const d = new Date(iso);
      return n(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    },
    stamp: (iso: string) => {
      const d = daysSince(iso);
      if (d <= 0) {
        const t = new Date(iso);
        return n(`${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`);
      }
      return d === 1 ? k('yesterday') : n(shortDate(iso, lang));
    },
    day: (iso: string) => {
      const d = daysSince(iso);
      return d <= 0 ? k('today') : d === 1 ? k('yesterday') : n(shortDate(iso, lang));
    },
  };
}

/** The client's initials in a circle. The ring shows how they are doing. */
/** A client's picture (their photo or character) when they have one, otherwise their initials. */
export function Initials({ name, size = 40, tone, uid }: { name: string; size?: number; tone?: 'red' | 'lime' | 'ok'; /** the person's id: shows their picture */ uid?: string | null }) {
  const { c } = useApp();
  const face = useFace(uid);
  const s = sc(size);
  const ring = tone === 'red' ? c.red : tone === 'lime' ? c.limeText : 'transparent';
  if (face && (face.id || face.uri)) {
    return (
      <View style={{ width: s, height: s, borderRadius: s / 2, borderWidth: tone && tone !== 'ok' ? 1.5 : 0, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
        <Avatar size={tone && tone !== 'ok' ? size - 4 : size} of="male" id={face.id ?? null} uri={face.uri ?? null} />
      </View>
    );
  }
  return (
    <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: c.panel2, borderWidth: tone && tone !== 'ok' ? 1.5 : 1, borderColor: tone && tone !== 'ok' ? ring : c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Txt w={800} size={size * 0.34} latin align="center">
        {initials(name)}
      </Txt>
    </View>
  );
}

export function useFlagText() {
  const k = useK();
  const { n } = useApp();
  return (f: Flag) => k(f.text, f.n != null || f.p ? { ...(f.n != null ? { n: n(f.n) } : {}), ...(f.p ? { p: k(f.p).toLowerCase() } : {}) } : undefined);
}

/** A small coloured line that says why a client needs the coach. */
export function FlagLine({ flag }: { flag: Flag }) {
  const { c } = useApp();
  const d = useDir();
  const text = useFlagText();
  const color = flag.tone === 'red' ? c.red : flag.tone === 'lime' ? c.limeText : c.muted;
  return (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6) }}>
      <View style={{ width: sc(6), height: sc(6), borderRadius: sc(3), backgroundColor: color }} />
      <Txt size={11.5} w={600} color={color} style={{ flexShrink: 1 }}>
        {text(flag)}
      </Txt>
    </View>
  );
}

/** Red count bubble (unread messages, things to review). */
export function Badge({ n: count, color }: { n: number; color?: string }) {
  const { c, n } = useApp();
  if (count <= 0) return null;
  return (
    <View style={{ minWidth: sc(18), height: sc(18), borderRadius: sc(9), paddingHorizontal: sc(5), backgroundColor: color ?? c.lime, alignItems: 'center', justifyContent: 'center' }}>
      <Txt w={800} size={10} color={c.onLime} align="center" latin>
        {n(count > 99 ? '99+' : count)}
      </Txt>
    </View>
  );
}

/** One number with its label (top of the dashboard). */
export function StatTile({ value, label, tone, onPress }: { value: string; label: string; tone?: 'lime' | 'plain'; onPress?: () => void }) {
  const { c } = useApp();
  const body = (
    <View style={{ borderRadius: sc(18), backgroundColor: c.panel, borderWidth: 1, borderColor: tone === 'lime' ? c.hlBorder : c.cardBorder, paddingVertical: sc(12), paddingHorizontal: sc(12), gap: sc(2) }}>
      <Txt v="num" size={24} color={tone === 'lime' ? c.limeText : c.fg}>
        {value}
      </Txt>
      <Txt size={11} muted>
        {label}
      </Txt>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      {onPress ? (
        <Press onPress={onPress} accessibilityLabel={label}>
          {body}
        </Press>
      ) : (
        body
      )}
    </View>
  );
}

/** A client in the list: who, package, how they are doing, and the first thing that needs the coach. */
export function ClientCard({ row, onPress }: { row: ClientRow; onPress: () => void }) {
  const { c, n } = useApp();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const f = flags(row);
  const st = status(f);
  const p = pkg(row);
  const ad = adherence(row);
  const delta = row.last_weight != null && row.start_weight_kg != null ? Math.round((row.last_weight - row.start_weight_kg) * 10) / 10 : null;
  const pkgText = p.state === 'none' ? k('noPackage') : p.state === 'ended' ? k('ended') : p.startsIn ? k('renewedStarts', { n: n(p.startsIn) }) : k('daysLeft', { n: n(p.daysLeft) });
  const cell = (label: string, value: string, color?: string) => (
    <View style={{ flex: 1 }}>
      <Txt size={10} muted>
        {label}
      </Txt>
      <Txt size={12} w={700} color={color}>
        {value}
      </Txt>
    </View>
  );
  return (
    <Press onPress={onPress} accessibilityLabel={row.full_name}>
      <View style={{ borderRadius: sc(20), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder, padding: sc(12), gap: sc(10) }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10) }}>
          <Initials uid={row.id} name={row.full_name} tone={st === 'attention' ? 'red' : st === 'todo' ? 'lime' : 'ok'} />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={14}>
              {row.full_name || k('noName')}
            </Txt>
            <Txt size={11} color={p.state === 'ended' ? c.red : p.state === 'ending' ? c.orange : c.muted}>
              {row.package_name ? `${row.package_name} · ${pkgText}` : pkgText}
            </Txt>
          </View>
          <Badge n={row.unread + row.to_review} />
          <View style={{ transform: d.mirror }}>
            <Icon name="chev" size={sc(14)} color={c.muted} />
          </View>
        </View>
        <View style={{ flexDirection: d.row, gap: sc(8) }}>
          {cell(k('lastCheckin'), when.ago(row.last_checkin))}
          {cell(k('weightNow'), row.last_weight != null ? `${n(row.last_weight)} ${k('kg')}` : '–', undefined)}
          {cell(k('change'), delta == null ? '–' : `⁦${delta > 0 ? '+' : ''}${n(delta)}⁩ ${k('kg')}`)}
          {cell(k('training'), ad == null ? '–' : `⁦${n(row.trained_7d)}/${n(row.planned_days ?? 0)}⁩`, ad != null && ad < 0.5 ? c.red : undefined)}
        </View>
        {f[0] ? <FlagLine flag={f[0]} /> : null}
      </View>
    </Press>
  );
}

/** Weight over time: a soft line with a dot on every check-in. */
export function WeightChart({ points, goal, height = 120 }: { points: number[]; goal?: number | null; height?: number }) {
  const { c, n, rtl } = useApp();
  const [w, setW] = useState(0);
  const h = sc(height);
  const pad = sc(10);
  const all = goal ? [...points, goal] : points;
  const min = Math.min(...all) - 0.5;
  const max = Math.max(...all) + 0.5;
  const x = (i: number) => {
    const f = points.length === 1 ? 0.5 : i / (points.length - 1);
    return pad + (rtl ? 1 - f : f) * (w - pad * 2);
  };
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (h - pad * 2);
  const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = points.length > 1 ? `${line} L${x(points.length - 1).toFixed(1)},${h} L${x(0).toFixed(1)},${h} Z` : '';
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.limeText} stopOpacity={0.22} />
              <Stop offset="1" stopColor={c.limeText} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {goal ? <Path d={`M${pad},${y(goal).toFixed(1)} L${w - pad},${y(goal).toFixed(1)}`} stroke={c.muted} strokeWidth={1} strokeDasharray="4 5" /> : null}
          {area ? <Path d={area} fill="url(#wfill)" /> : null}
          {points.length > 1 ? <Path d={line} stroke={c.limeText} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          {points.map((v, i) => (
            <Circle key={i} cx={x(i)} cy={y(v)} r={i === points.length - 1 ? 4.5 : 3} fill={i === points.length - 1 ? c.limeText : c.bg} stroke={c.limeText} strokeWidth={2} />
          ))}
        </Svg>
      ) : null}
      {goal && w > 0 ? (
        <View style={{ position: 'absolute', right: pad, top: Math.max(0, y(goal) - sc(16)) }}>
          <Txt size={10} muted>
            {n(goal)}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const TABS: Record<string, { icon: IconName; label: CoachKey }> = {
  index: { icon: 'grid', label: 'tabToday' },
  clients: { icon: 'users', label: 'tabClients' },
  progress: { icon: 'trend', label: 'tabProgress' },
  money: { icon: 'wallet', label: 'tabMoney' },
  chats: { icon: 'coach', label: 'tabChats' },
};

/** The coach's own floating tab bar on a phone: Today, Clients, Progress, Money, Chats (with what is waiting on each). */
export function CoachTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { c } = useApp();
  const d = useDir();
  const k = useK();
  const { rows } = useCoach();
  const insets = useSafeAreaInsets();
  const h = sc(62);
  const unread = rows.reduce((a, r) => a + r.unread, 0);
  const review = rows.reduce((a, r) => a + r.to_review, 0);
  return (
    <View style={{ position: 'absolute', left: sc(14), right: sc(14), bottom: Math.max(insets.bottom - 6, sc(14)) }}>
      <View style={{ height: h, borderRadius: h / 2, overflow: 'hidden', borderWidth: 1, borderColor: c.glassBorder, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } }}>
        <BlurView intensity={Platform.OS === 'ios' ? 55 : 80} tint={c.mode === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={{ flex: 1, flexDirection: d.row, padding: 4, backgroundColor: c.glass }}>
          {state.routes.map((route) => {
            const meta = TABS[route.name];
            if (!meta) return null;
            const focused = state.routes[state.index].name === route.name;
            const color = focused ? c.limeText : c.muted;
            const count = route.name === 'chats' ? unread : route.name === 'index' ? review : 0;
            return (
              <Press key={route.key} accessibilityLabel={k(meta.label)} style={{ flex: 1 }} onPress={() => (focused ? null : navigateToTab(route.key))}>
                <View style={{ flex: 1, borderRadius: (h - 8) / 2, alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: focused ? c.chip : 'transparent' }}>
                  <View>
                    <Icon name={meta.icon} size={sc(21)} color={color} />
                    {count > 0 ? (
                      <View style={{ position: 'absolute', top: -sc(5), right: -sc(12) }}>
                        <Badge n={count} />
                      </View>
                    ) : null}
                  </View>
                  <Txt w={600} size={9.5} color={color} align="center" numberOfLines={1}>
                    {k(meta.label)}
                  </Txt>
                </View>
              </Press>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}
