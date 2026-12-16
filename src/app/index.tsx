import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useApp } from '../state/app';
import { useData } from '../state/data';

// Start: signed in and set up -> the app; signed in but not set up -> onboarding; else welcome.
export default function Index() {
  const { onboarded, c, isCoach, coachMode, preview } = useApp();
  const { session, profile } = useData();
  // signed out but already looking around after the tour: straight back into the app
  if (!session) return <Redirect href={preview ? '/(tabs)' : '/welcome'} />;
  // the coach opens on the dashboard (unless he chose to look at the app like a client)
  if ((profile ? profile.role === 'coach' : isCoach) && coachMode) return <Redirect href="/coach" />;
  if (profile) return <Redirect href={profile.onboarded ? '/(tabs)' : '/onboarding'} />;
  // signed in on this phone before: open straight away, the profile catches up
  if (onboarded) return <Redirect href="/(tabs)" />;
  return <View style={{ flex: 1, backgroundColor: c.bg }} />;
}
