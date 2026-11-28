import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';

import type { Demo } from '../data/demos';
import { useApp } from '../state/app';

// Glides between the start and end drawing of an exercise, in a loop:
// hold the start, blend to the end, hold, blend back.
const HOLD = 700;
const BLEND = 600;

export function ExerciseDemo({ demo, width, height, playing = true }: { demo: Demo; width: number; height: number; playing?: boolean }) {
  const { sex } = useApp();
  const [start, end] = sex === 'female' ? demo.f : demo.m;
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!playing) return;
    const blend = (toValue: number) => Animated.timing(v, { toValue, duration: BLEND, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([Animated.delay(HOLD), blend(1), Animated.delay(HOLD), blend(0)]));
    loop.start();
    return () => loop.stop();
  }, [playing, v]);

  // fit the frame inside the box without cropping
  const w = Math.min(width, height * demo.ratio);
  const h = w / demo.ratio;
  const box = { position: 'absolute' as const, left: 0, top: 0, width: w, height: h };
  return (
    <View style={{ width: w, height: h }} accessible={false}>
      <Image source={start} style={box} resizeMode="cover" />
      <Animated.Image source={end} style={[box, { opacity: v }]} resizeMode="cover" />
    </View>
  );
}

/** First frame only, for list thumbnails. */
export function DemoThumb({ demo, size }: { demo: Demo; size: number }) {
  const { sex } = useApp();
  return <Image source={(sex === 'female' ? demo.f : demo.m)[0]} style={{ width: size, height: size }} resizeMode="cover" />;
}
