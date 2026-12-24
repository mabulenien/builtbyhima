import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StringKey } from '../i18n/strings';
import { scrollTop } from '../lib/scrollTop';
import { WorkoutBar } from './WorkoutBar';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';
import { Spot } from './Tour';
import { Icon, IconName } from './Icon';
import { Txt } from './Txt';
import { Press, thud } from './ui';

const TABS: Record<string, { icon: IconName; label: StringKey }> = {
  index: { icon: 'home', label: 'tab.home' },
  train: { icon: 'train', label: 'tab.train' },
  food: { icon: 'food', label: 'tab.food' },
  coach: { icon: 'coach', label: 'tab.coach' },
};

/** iOS 26 style floating glass capsule with 4 tabs and a round lime + button. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { c, t, coached } = useApp();
  const d = useDir();
  const insets = useSafeAreaInsets();
  const h = sc(62);
  const bottom = Math.max(insets.bottom - 6, sc(14));
  return (
    <>
      <WorkoutBar bottom={bottom + h + sc(10)} />
    <View
      style={{
        position: 'absolute',
        left: sc(12),
        right: sc(12),
        bottom: Math.max(insets.bottom - 6, sc(14)),
        flexDirection: d.row,
        alignItems: 'center',
        gap: sc(8),
      }}
    >
      <View
        style={{
          flex: 1,
          height: h,
          borderRadius: h / 2,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: c.glassBorder,
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 12 },
        }}
      >
        <BlurView
          intensity={Platform.OS === 'ios' ? 55 : 80}
          tint={c.mode === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={{ flex: 1, flexDirection: d.row, padding: 4, backgroundColor: c.glass }}
        >
          {state.routes.map((route, index) => {
            // self-coached users get the AI coach in place of Hima's chat (Dec 24; it used to be Plans)
            const meta = route.name === 'coach' && !coached ? { icon: 'spark' as IconName, label: 'tab.coach' as StringKey } : TABS[route.name];
            if (!meta) return null;
            const currentName = state.routes[state.index].name;
            // Progress opens from Home, so Home stays lit there
            const focused = currentName === route.name || (route.name === 'index' && currentName === 'progress');
            const color = focused ? c.limeText : c.muted;
            return (
              <Spot key={route.key} id={`tab.${route.name === 'index' ? 'home' : route.name}`} style={{ flex: 1 }}>
              <Press
                accessibilityLabel={t(meta.label)}
                style={{ flex: 1 }}
                onPress={() => {
                  if (currentName !== route.name) navigateToTab(route.key);
                  // already here: back to the top of the page
                  else scrollTop();
                }}
              >
                <View
                  style={{
                    flex: 1,
                    borderRadius: (h - 8) / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    backgroundColor: focused ? c.chip : 'transparent',
                  }}
                >
                  <Icon name={meta.icon} size={sc(22)} color={color} />
                  <Txt w={600} size={10} color={color} align="center">
                    {t(meta.label)}
                  </Txt>
                </View>
              </Press>
              </Spot>
            );
          })}
        </BlurView>
      </View>
      <Press
        accessibilityLabel={t('qa.title')}
        haptic={false}
        onPress={() => {
          thud();
          router.push('/quick-add');
        }}
      >
        <View
          style={{
            width: h,
            height: h,
            borderRadius: h / 2,
            backgroundColor: c.lime,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: c.lime,
            shadowOpacity: 0.45,
            shadowRadius: 13,
            shadowOffset: { width: 0, height: 10 },
            elevation: 6,
          }}
        >
          <Icon name="plus" size={sc(24)} color={c.onLime} />
        </View>
      </Press>
    </View>
    </>
  );
}
