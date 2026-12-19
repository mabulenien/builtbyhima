import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';

import { FIGURE_BG } from '../components/Figure';
import { useApp } from '../state/app';
import { useData } from '../state/data';
import { startTour } from '../state/tour';

// First-open guide (owner, Dec 15): the tour runs INSIDE the real app (src/components/Tour.tsx): it lights
// up one real button at a time with an arrow and a note, and the person taps through Home, Train, an
// exercise and Food. This page only switches on preview mode and starts it. Shown once per phone (app.toured).
export default function TourStart() {
  const { set } = useApp();
  const { session } = useData();
  useEffect(() => {
    // signed out, this is the Coach yourself guide: the sample app shows the Coach yourself side
    set({ toured: true, preview: true, ...(session ? {} : { coached: false }) });
    router.replace('/(tabs)' as never);
    // not cleared on unmount: this page is gone by then, the tour runs on Home
    setTimeout(() => startTour('self', true), 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <View style={{ flex: 1, backgroundColor: FIGURE_BG }} />;
}
