import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { Btn } from '../components/ui';
import { useApp } from '../state/app';
import { sc } from '../theme/scale';

// A link to a page that doesn't exist: say so in the person's language and take them home.
export default function NotFound() {
  const { lang } = useApp();
  const ar = lang === 'ar';
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: sc(14), paddingTop: sc(120) }}>
        <Txt w={700} size={20}>{ar ? 'هذه الصفحة غير موجودة' : 'This page doesn’t exist'}</Txt>
        <Txt muted>{ar ? 'ربما نُقلت أو أن الرابط غير صحيح.' : 'It may have moved, or the link is wrong.'}</Txt>
        <Btn title={ar ? 'العودة إلى الرئيسية' : 'Go to Home'} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
