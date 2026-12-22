import { Redirect, Stack } from 'expo-router';
import React from 'react';

import { useApp } from '../../state/app';
import { useData } from '../../state/data';

// The coach's side of the app. Only the coach's login gets in (or the sample preview).
export default function CoachLayout() {
  const { c, coachDemo, isCoach } = useApp();
  const { profile } = useData();
  const allowed = coachDemo || (profile ? profile.role === 'coach' : isCoach);
  if (!allowed) return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="(tabs)" options={{ animation: 'none', gestureEnabled: false }} />
    </Stack>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../../components/ErrorBoundary';
