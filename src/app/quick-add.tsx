import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '../components/Icon';
import { Txt } from '../components/Txt';
import { Divider, Press, Rise, Row } from '../components/ui';
import { goBack } from '../data/nav';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';

// Quick add sheet opened by the lime + button
export default function QuickAdd() {
  const { c, t, coached, lang } = useApp();
  const insets = useSafeAreaInsets();
  const { todayWorkout, workoutWaiting } = useData();

  const go = (path: string) => {
    goBack();
    setTimeout(() => router.push(path as never), 50);
  };

  const items: { icon: IconName; label: string; onPress: () => void }[] = [
    // a client still waiting for Hima's plan goes to the Train tab (which says so), never into the sample plan
    { icon: 'train', label: t('qa.workout'), onPress: () => go(!workoutWaiting && todayWorkout.exercises[0] ? `/exercise/${todayWorkout.exercises[0].id}?day=${todayWorkout.id}` : '/(tabs)/train') },
    { icon: 'food', label: t('qa.meal'), onPress: () => go('/(tabs)/food') },
    { icon: 'drop', label: t('qa.water'), onPress: () => go('/water') },
    { icon: 'pill', label: t('qa.supps'), onPress: () => go('/supplements') },
    { icon: 'cam', label: t('qa.story'), onPress: () => go('/story') },
    { icon: 'scale', label: t('qa.weight'), onPress: () => go('/checkin') },
    { icon: coached ? 'coach' : 'spark', label: coached ? t('qa.msg') : lang === 'ar' ? 'اسأل المدرب الذكي' : 'Ask the AI coach', onPress: () => go('/(tabs)/coach') },
  ];

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="close" onPress={goBack} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} />
      <Rise style={{ marginHorizontal: sc(12), marginBottom: Math.max(insets.bottom, sc(14)) }}>
        <View style={{ borderRadius: sc(28), overflow: 'hidden', borderWidth: 1, borderColor: c.glassBorder }}>
          <BlurView intensity={70} tint={c.mode === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={{ backgroundColor: c.mode === 'dark' ? 'rgba(22,24,27,0.9)' : 'rgba(255,255,255,0.92)', padding: sc(16) }}>
            <Row between style={{ marginBottom: sc(6) }}>
              <Txt v="display" size={20}>
                {t('qa.title')}
              </Txt>
              <Press onPress={goBack} accessibilityLabel="close">
                <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="close" size={sc(14)} color={c.fg} />
                </View>
              </Press>
            </Row>
            {items.map((it, i) => (
              <View key={it.label}>
                {i > 0 ? <Divider /> : null}
                <Press onPress={it.onPress}>
                  <Row style={{ paddingVertical: sc(11) }}>
                    <View style={{ width: sc(36), height: sc(36), borderRadius: sc(12), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={it.icon} size={sc(18)} color={c.limeText} />
                    </View>
                    <Txt w={700} size={14} style={{ flex: 1 }}>
                      {it.label}
                    </Txt>
                  </Row>
                </Press>
              </View>
            ))}
          </BlurView>
        </View>
      </Rise>
    </View>
  );
}
