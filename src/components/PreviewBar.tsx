// Looking around before paying: a slim glass bar above the tab bar says so, with one tap to the plans.
import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, View } from 'react-native';

import { useApp, useDir } from '../state/app';
import { openPlans } from '../state/preview';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Spot } from './Tour';
import { Txt } from './Txt';
import { Press } from './ui';

const TEXT = {
  tag: ['Preview mode', 'وضع المعاينة'],
  cta: ['See plans', 'الباقات'],
} as const;

export function PreviewBar({ bottom }: { bottom: number }) {
  const { c, lang } = useApp();
  const d = useDir();
  const L = (k: keyof typeof TEXT) => TEXT[k][lang === 'ar' ? 1 : 0];
  return (
    <View style={{ position: 'absolute', left: sc(12), right: sc(12), bottom }} pointerEvents="box-none">
      <View style={{ borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: c.glassBorder }}>
        <BlurView intensity={Platform.OS === 'ios' ? 55 : 80} tint={c.mode === 'dark' ? 'dark' : 'light'} style={{ backgroundColor: c.glass }}>
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), paddingVertical: sc(7), paddingHorizontal: sc(7) }}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(4), paddingHorizontal: sc(8), paddingVertical: sc(4), borderRadius: 999, backgroundColor: c.limeSoft }}>
              <Icon name="eye" size={sc(12)} color={c.limeText} />
              <Txt size={11} w={800} color={c.limeText}>
                {L('tag')}
              </Txt>
            </View>
            <View style={{ flex: 1 }} />
            <Spot id="preview.plans">
            <Press onPress={openPlans} accessibilityLabel={L('cta')} hitSlop={8}>
              <View style={{ paddingHorizontal: sc(12), paddingVertical: sc(7), borderRadius: 999, backgroundColor: c.lime }}>
                <Txt size={11.5} w={800} color={c.onLime}>
                  {L('cta')}
                </Txt>
              </View>
            </Press>
            </Spot>
          </View>
        </BlurView>
      </View>
    </View>
  );
}
