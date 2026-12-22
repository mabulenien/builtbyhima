import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useApp, useUI } from '../state/app';
import { useData } from '../state/data';

// Start: signed in and set up -> the app; signed in but not set up -> onboarding; else welcome.
export default function Index() {
  const { onboarded, c, isCoach, coachMode, preview } = useApp();
  const { session, profile, refresh, signOut } = useData();
  // the account is loading (a new phone): a spinner, and after 8 s a way out instead of an empty screen
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(id);
  }, []);
  const { lang } = useUI();
  const ar = lang === 'ar';
  // signed out but already looking around after the tour: straight back into the app
  if (!session) return <Redirect href={preview ? '/(tabs)' : '/welcome'} />;
  // the coach opens on the dashboard (unless he chose to look at the app like a client)
  if ((profile ? profile.role === 'coach' : isCoach) && coachMode) return <Redirect href="/coach" />;
  // the phone's saved copy of the profile can be from before sign-up finished (onboarded still false): this phone
  // finished it (onboarded here), so open the app; the server's copy catches up (Dec 22: sent to the questions again)
  if (profile) return <Redirect href={profile.onboarded || onboarded ? '/(tabs)' : '/onboarding'} />;
  // signed in on this phone before: open straight away, the profile catches up
  if (onboarded) return <Redirect href="/(tabs)" />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
      <ActivityIndicator color={c.fg} />
      {slow ? (
        <>
          <Text style={{ color: c.fg, fontSize: 15, textAlign: 'center' }}>
            {ar ? 'تعذّر الوصول إلى BuiltByHima. تحقّق من الإنترنت.' : "Can't reach BuiltByHima. Check your internet."}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => refresh()} style={{ minHeight: 44, paddingHorizontal: 24, justifyContent: 'center', borderRadius: 999, backgroundColor: c.lime }}>
            <Text style={{ color: c.onLime, fontWeight: '800' }}>{ar ? 'حاول مرة أخرى' : 'Try again'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => signOut()} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: c.muted, fontWeight: '600' }}>{ar ? 'تسجيل الخروج' : 'Sign out'}</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
