import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { TabBar } from '../../components/TabBar';
import { useApp } from '../../state/app';
import { useData } from '../../state/data';

export default function TabsLayout() {
  const { c } = useApp();
  const { session, authReady, access } = useData();
  // signed out (e.g. Back from onboarding): the app's pages need an account, so go to the welcome page.
  // While the saved login is still being read, wait (the root layout shows the splash until then).
  if (authReady && !session) return <Redirect href="/welcome" />;
  // nothing active yet (or it ended): the plans page. Picked Hima -> his packages; else Coach yourself and its free week
  if (access === 'pending' || access === 'none') return <Redirect href={`/pro?gate=1&tab=${access === 'pending' ? 'hima' : 'self'}` as never} />;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="train" />
      <Tabs.Screen name="food" />
      <Tabs.Screen name="coach" />
      <Tabs.Screen name="progress" />
    </Tabs>
  );
}
