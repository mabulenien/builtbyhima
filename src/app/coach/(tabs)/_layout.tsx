import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { CoachTabBar } from '../../../components/CoachUI';
import { useApp } from '../../../state/app';

export default function CoachTabs() {
  const { c } = useApp();
  return (
    <Tabs tabBar={(props) => <CoachTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="clients" />
      <Tabs.Screen name="chats" />
    </Tabs>
  );
}
