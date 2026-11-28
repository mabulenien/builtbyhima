import React from 'react';
import { View } from 'react-native';

import { sc } from '../theme/scale';
import { Txt } from './Txt';

/** Placeholder BBH logo (lime rounded square). Swap for the real logo when it's ready. */
export function Logo({ size = 30 }: { size?: number }) {
  const s = sc(size);
  return (
    <View style={{ width: s, height: s, borderRadius: s * 0.27, backgroundColor: '#D4FF3F', alignItems: 'center', justifyContent: 'center' }}>
      <Txt v="num" w={700} latin size={size * 0.39} color="#0B0C0E" align="center">
        BBH
      </Txt>
    </View>
  );
}
