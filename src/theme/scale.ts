import { Dimensions } from 'react-native';

// The approved mockups were drawn on a 308 pt wide screen. We scale every size
// from the mockup to the real phone width so proportions match the design.
const { width } = Dimensions.get('window');
export const SCALE = Math.min(1.3, Math.max(1, Math.min(width, 500) / 308));

/** Scale a size taken from the mockup. */
export const sc = (n: number) => Math.round(n * SCALE * 2) / 2;
