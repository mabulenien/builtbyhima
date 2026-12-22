// first: keeps the app open on small errors and writes every error down (Dec 22 crash fix)
import { flushCrashes } from '../lib/crashGuard';
import { Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold } from '@expo-google-fonts/cairo';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { Oswald_600SemiBold, Oswald_700Bold } from '@expo-google-fonts/oswald';
import { useFonts } from 'expo-font';
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Lock } from '../components/Lock';
import { Toast } from '../components/Screen';
import { AppProvider, useApp } from '../state/app';
import { CoachProvider } from '../state/coach';
import { DataProvider, useData } from '../state/data';
import { WatchSync } from '../components/WatchSync';
import { Intro } from '../components/Intro';
import { Reminders } from '../components/Reminders';
import { DayDone } from '../components/DayDone';
import { PushToken } from '../components/PushToken';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { TourAuto, TourOverlay } from '../components/Tour';
import { setPreview } from '../state/preview';
import { useSaveMyFace } from '../data/faces';
import { useDaySync } from '../data/daySync';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Pages anyone may open without an account (the start, the tour, sign in / up, password reset, legal, the
// questions before sign-up and the plans page, which asks to make an account before buying).
const PUBLIC = new Set(['', 'index', 'welcome', 'tour', 'auth', 'forgot', 'legal', 'onboarding', 'pro']);
// Pages a signed-in client may open while no package is active: the plans page itself, the
// profile (sign out, delete account) and the tabs (they send to the plans page on their own).
const NO_ACCESS_OK = new Set([...PUBLIC, '(tabs)', 'profile', 'coach']);
// Looking around before paying (after the tour): pages that only SHOW things. Every other page is for
// using a feature (check-in, building a plan, water, scans, community...) and opens the plans page instead.
const LOOK_OK = new Set([...PUBLIC, '(tabs)', 'exercise', 'grocery', 'body', 'coach-profile']);

/** Root guard: every page outside PUBLIC needs a login, and a client page needs an active package. */
function useRootGuard(ready: boolean) {
  const segments = useSegments() as string[];
  const { coachDemo, toured } = useApp();
  const { session, authReady, access, preview, previewTab } = useData();
  const top = segments[0] ?? '';
  useEffect(() => {
    if (!ready || !authReady) return;
    if (preview) {
      // first the tour (once per phone), then everything may be looked at
      if (!session && !toured && top === '(tabs)') return router.replace('/tour' as never);
      if (LOOK_OK.has(top) || (session && top === 'profile')) return;
      router.replace(`/pro?tab=${previewTab}&preview=1` as never);
      return;
    }
    if (!session) {
      if (PUBLIC.has(top) || (top === 'coach' && coachDemo)) return;
      router.replace('/welcome' as never);
      return;
    }
    // 'loading' (profile not in yet, or a request failed) is allowed: never lock someone out on a hiccup
    if ((access === 'pending' || access === 'none') && !NO_ACCESS_OK.has(top))
      router.replace(`/pro?gate=1&tab=${access === 'pending' ? 'hima' : 'self'}` as never);
  }, [ready, authReady, session, access, top, coachDemo, preview, previewTab, toured]);
}

/** Keeps the preview switch (src/state/preview.ts) in step with the data store, for the stores and buttons. */
function PreviewSync() {
  const { preview, previewTab, session } = useData();
  const { plansNext, set } = useApp();
  setPreview(preview, previewTab);
  // made an account from the plans page: open it again now that buying is possible
  useEffect(() => {
    if (session && plansNext) {
      set({ plansNext: false });
      setTimeout(() => router.push(`/pro?tab=${previewTab}${preview ? '&preview=1' : ''}` as never), 400);
    }
  }, [session, plansNext, set, preview, previewTab]);
  return null;
}

function Root() {
  const { c, isDark, hydrated } = useApp();
  const { authReady, session } = useData();
  const [fontsLoaded, fontError] = useFonts({
    Oswald_600SemiBold,
    Oswald_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Cairo_400Regular,
    Cairo_600SemiBold,
    Cairo_700Bold,
    Cairo_800ExtraBold,
  });
  // a font that fails to load (or never answers) must not keep the app on the splash for ever:
  // after 6 s the system font is used
  const [fontTimeout, setFontTimeout] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setFontTimeout(true), 6000);
    return () => clearTimeout(id);
  }, []);
  const ready = (fontsLoaded || !!fontError || fontTimeout) && hydrated && authReady;
  useRootGuard(ready);

  // errors written down while signed out (or offline) go to the server once signed in
  useEffect(() => {
    if (session) flushCrashes();
  }, [session]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'default', freezeOnBlur: true }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="tour" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="coach" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="auth" />
        <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
        <Stack.Screen name="quick-add" options={{ presentation: 'transparentModal', animation: 'fade' }} />
      </Stack>
      <Lock />
      <Toast />
      <WatchSync />
      {/* reminders belong to an account: none are scheduled while signed out */}
      {session ? <Reminders /> : null}
      {session ? <DayDone /> : null}
      <PushToken />
      <PreviewSync />
      <TourOverlay />
      {session ? <TourAuto /> : null}
      {session ? <SaveMyFace /> : null}
      <Intro />
    </View>
  );
}

/** Keeps the person's picture on their profile (for the coach and the chat). */
function SaveMyFace() {
  useSaveMyFace();
  // a Hima client's meals ticked and water today, for the coach's view
  useDaySync();
  return null;
}

export default function Layout() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppProvider>
          <DataProvider>
            <CoachProvider>
              <Root />
            </CoachProvider>
          </DataProvider>
        </AppProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
