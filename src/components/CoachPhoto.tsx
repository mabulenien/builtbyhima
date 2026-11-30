import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** One private check-in photo (loaded with a short-lived link), or an empty frame when there is none. */
export function CoachPhoto({ path, label, ratio = 3 / 4 }: { path: string | null; label?: string; ratio?: number }) {
  const { c } = useApp();
  const { photoUrl } = useData();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUri(null);
    if (path) photoUrl(path).then((u) => live && setUri(u), () => {});
    return () => {
      live = false;
    };
  }, [path, photoUrl]);
  return (
    <View style={{ flex: 1, gap: sc(4) }}>
      <View style={{ aspectRatio: ratio, borderRadius: sc(14), backgroundColor: c.panel2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line }}>
        {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Icon name="cam" size={sc(18)} color={c.muted} />}
      </View>
      {label ? (
        <Txt size={10.5} muted align="center">
          {label}
        </Txt>
      ) : null}
    </View>
  );
}
