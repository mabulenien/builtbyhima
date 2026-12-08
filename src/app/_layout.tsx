import { Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold } from '@expo-google-fonts/cairo';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { Oswald_600SemiBold, Oswald_700Bold } from '@expo-google-fonts/oswald';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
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
import { PushToken } from '../components/PushToken';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { c, isDark, hydrated } = useApp();
  const { authReady } = useData();
  const [fontsLoaded] = useFonts({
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
  const ready = fontsLoaded && hydrated && authReady;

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
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'default' }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="coach" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="auth" />
        <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
        <Stack.Screen name="quick-add" options={{ presentation: 'transparentModal', animation: 'fade' }} />
      </Stack>
      <Lock />
      <Toast />
      <WatchSync />
      <Reminders />
      <PushToken />
      <Intro />
    </View>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <DataProvider>
          <CoachProvider>
            <Root />
          </CoachProvider>
        </DataProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
