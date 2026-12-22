import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBar } from '../../components/TabBar';
import { WorkoutBar } from '../../components/WorkoutBar';
import { PreviewBar } from '../../components/PreviewBar';
import { sc } from '../../theme/scale';
import { useUI } from '../../state/app';
import { useData } from '../../state/data';

export default function TabsLayout() {
  const { c } = useUI();
  const { session, authReady, access, preview } = useData();
  const insets = useSafeAreaInsets();
  // signed out (e.g. Back from onboarding): the app's pages need an account, so go to the welcome page.
  // While the saved login is still being read, wait (the root layout shows the splash until then).
  // (looking around before paying is allowed without an account: the preview bar shows instead)
  if (authReady && !session && !preview) return <Redirect href="/welcome" />;
  // nothing active yet (or it ended): the plans page. Picked Hima -> his packages; else Coach yourself and its free week
  if (!preview && (access === 'pending' || access === 'none')) return <Redirect href={`/pro?gate=1&tab=${access === 'pending' ? 'hima' : 'self'}` as never} />;
  return (
    <Tabs
      // Progress is a page opened from Home (it has a back arrow), not one of the four tabs: no tab bar
      // there, so no tab looks selected by mistake. The running-workout bar still shows.
      tabBar={(props) =>
        props.state.routes[props.state.index]?.name === 'progress' ? (
          <WorkoutBar bottom={Math.max(insets.bottom - 6, sc(14))} />
        ) : (
          <>
            <TabBar {...props} />
            {preview ? <PreviewBar bottom={Math.max(insets.bottom - 6, sc(14)) + sc(62) + sc(10)} /> : null}
          </>
        )
      }
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, freezeOnBlur: true }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="train" />
      <Tabs.Screen name="food" />
      <Tabs.Screen name="coach" />
      <Tabs.Screen name="progress" />
    </Tabs>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../../components/ErrorBoundary';
