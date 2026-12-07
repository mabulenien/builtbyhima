import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { View } from 'react-native';

import { CoachTabBar } from '../../../components/CoachUI';
import { SideNav, useWide } from '../../../components/Dash';
import { useApp, useDir } from '../../../state/app';

// Phone: the floating tab bar. Computer (a Mac browser): a side menu and wide pages.
export default function CoachTabs() {
  const { c } = useApp();
  const d = useDir();
  const wide = useWide();
  return (
    <View style={{ flex: 1, flexDirection: d.row, backgroundColor: c.bg }}>
      {wide ? <SideNav /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs tabBar={(props) => (wide ? null : <CoachTabBar {...props} />)} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="clients" />
          <Tabs.Screen name="progress" />
          <Tabs.Screen name="money" />
          <Tabs.Screen name="chats" />
        </Tabs>
      </View>
    </View>
  );
}
