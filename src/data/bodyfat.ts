/**
 * US Navy body-fat estimate, metric version (all lengths in cm).
 * Men:   495 / (1.0324 − 0.19077·log10(waist − neck) + 0.15456·log10(height)) − 450
 * Women: 495 / (1.29579 − 0.35004·log10(waist + hips − neck) + 0.22100·log10(height)) − 450
 */
export function navyBodyFat(p: { sex: 'male' | 'female'; height: number; waist: number; neck: number; hips: number }): number {
  const log = Math.log10;
  let bf: number;
  if (p.sex === 'male') {
    const x = Math.max(1, p.waist - p.neck);
    bf = 495 / (1.0324 - 0.19077 * log(x) + 0.15456 * log(p.height)) - 450;
  } else {
    const x = Math.max(1, p.waist + p.hips - p.neck);
    bf = 495 / (1.29579 - 0.35004 * log(x) + 0.221 * log(p.height)) - 450;
  }
  if (!isFinite(bf)) return 0;
  return Math.min(60, Math.max(3, Math.round(bf * 10) / 10));
}
