import { Dimensions, Platform } from 'react-native';

// The approved mockups were drawn on a 308 pt wide screen. We scale every size
// from the mockup to the real phone width so proportions match the design.
// On a computer browser (the coach dashboard on a Mac) sizes stay at 1:1, like a desktop app.
const { width } = Dimensions.get('window');
export const SCALE = Platform.OS === 'web' && width >= 900 ? 1.06 : Math.min(1.3, Math.max(1, Math.min(width, 500) / 308));

/** Scale a size taken from the mockup. */
export const sc = (n: number) => Math.round(n * SCALE * 2) / 2;
