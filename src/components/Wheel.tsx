import React, { useEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from 'react-native';

import { useApp } from '../state/app';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { tap } from './ui';

const ROWS = 5; // rows shown; the middle one is the picked value

/** A rolling picker column (like the iPhone clock): scroll or flick, it settles on the middle row. */
export function Wheel({ values, index, onChange, width, label, latin }: { values: string[]; index: number; onChange: (i: number) => void; width: number; label: string; latin?: boolean }) {
  const { c } = useApp();
  const H = sc(40);
  const ref = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const cur = useRef(index);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [live, setLive] = useState(index);
  const clamp = (i: number) => Math.max(0, Math.min(values.length - 1, i));

  // the value changed from outside (or the wheel was just shown): roll to it
  useEffect(() => {
    if (cur.current !== index) {
      cur.current = index;
      setLive(index);
      ref.current?.scrollTo({ y: index * H, animated: true });
    }
  }, [index, H]);
  useEffect(() => () => (timer.current ? clearTimeout(timer.current) : undefined), []);

  const settle = (y: number) => {
    const i = clamp(Math.round(y / H));
    ref.current?.scrollTo({ y: i * H, animated: true });
    if (i !== cur.current) {
      cur.current = i;
      onChange(i);
    }
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const i = clamp(Math.round(y / H));
    if (i !== live) {
      setLive(i);
      tap();
    }
    // settles once the rolling stops (works the same on iPhone, Android and web)
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(y), 140);
  };

  return (
    <View style={{ width, height: H * ROWS }} accessibilityLabel={`${label} ${values[index]}`}>
      {/* the band behind the picked row */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: H * 2, height: H, borderRadius: sc(10), backgroundColor: c.panel }} />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        snapToInterval={H}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={() => ref.current?.scrollTo({ y: cur.current * H, animated: false })}
        contentContainerStyle={{ paddingVertical: H * 2 }}
      >
        {values.map((v, i) => {
          const off = Math.abs(i - live);
          return (
            <View key={i} style={{ height: H, alignItems: 'center', justifyContent: 'center' }}>
              <Txt w={off === 0 ? 800 : 600} size={off === 0 ? 22 : 17} latin={latin} color={off === 0 ? c.fg : c.muted} style={{ opacity: off === 0 ? 1 : off === 1 ? 0.7 : 0.35 }}>
                {v}
              </Txt>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
