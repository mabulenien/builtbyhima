// Long-press a row, then drag it onto another row: the two swap places (owner, Dec 21: "when I long press
// on any I can move it and swap"). Built on PanResponder so it ships in an app update, no new build.
// Lifting the finger without moving keeps the older way: the row stays picked and a tap on another swaps.

import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';

type Props = {
  count: number;
  /** the row picked up (long press), or null */
  from: number | null;
  /** swap two rows */
  onSwap: (i: number, j: number) => void;
  /** the page should stop scrolling while a row is being dragged */
  onDragging?: (on: boolean) => void;
  gap: number;
  renderRow: (i: number, state: { dragging: boolean; target: boolean }) => React.ReactNode;
};

export function DragSwapList({ count, from, onSwap, onDragging, gap, renderRow }: Props) {
  const rows = useRef<{ y: number; h: number }[]>([]);
  const fromRef = useRef<number | null>(null);
  // the pan handler is made once: it reads the latest props through this ref
  const live = useRef({ count, onSwap, onDragging, gap });
  useEffect(() => {
    fromRef.current = from;
    live.current = { count, onSwap, onDragging, gap };
  });
  const [dy] = useState(() => new Animated.Value(0));
  const [target, setTarget] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const targetRef = useRef<number | null>(null);

  const hit = (i: number, d: number) => {
    const r = rows.current[i];
    if (!r) return i;
    const { count: n, gap: g } = live.current;
    const mid = r.y + r.h / 2 + d;
    for (let k = 0; k < n; k++) {
      const x = rows.current[k];
      if (x && mid >= x.y - g / 2 && mid <= x.y + x.h + g / 2) return k;
    }
    return mid < 0 ? 0 : n - 1;
  };

  const end = (swap: boolean) => {
    const i = fromRef.current;
    const j = targetRef.current;
    Animated.spring(dy, { toValue: 0, useNativeDriver: false, speed: 30, bounciness: 4 }).start();
    setMoving(false);
    setTarget(null);
    targetRef.current = null;
    live.current.onDragging?.(false);
    if (swap && i != null && j != null && i !== j) live.current.onSwap(i, j);
  };

  // eslint-disable-next-line react-hooks/refs -- the handlers only read refs when a finger moves, never during render
  const [pan] = useState(() =>
    PanResponder.create({
      // only while a row is picked up: then the moving finger drags it (taken from the pressed card)
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponderCapture: (_, g) => fromRef.current != null && Math.abs(g.dy) > 4,
      onMoveShouldSetPanResponder: (_, g) => fromRef.current != null && Math.abs(g.dy) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        setMoving(true);
        live.current.onDragging?.(true);
      },
      onPanResponderMove: (_, g) => {
        const i = fromRef.current;
        if (i == null) return;
        dy.setValue(g.dy);
        const t = hit(i, g.dy);
        if (t !== targetRef.current) {
          targetRef.current = t;
          setTarget(t);
        }
      },
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    }),
  );

  return (
    <View style={{ gap }} {...pan.panHandlers}>
      {Array.from({ length: count }, (_, i) => {
        const dragging = moving && from === i;
        return (
          <Animated.View
            key={i}
            onLayout={(e) => {
              rows.current[i] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
            }}
            style={
              dragging
                ? { zIndex: 10, elevation: 10, transform: [{ translateY: dy }, { scale: 1.03 }], shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }
                : undefined
            }
          >
            {renderRow(i, { dragging, target: moving && target === i && from !== i })}
          </Animated.View>
        );
      })}
    </View>
  );
}
