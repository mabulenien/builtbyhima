/** "٣٠٠٠" / "۳۰۰۰" / "3٫5" -> "3000" / "3000" / "3.5": Arabic and Persian keyboards type their own digits */
export const latinDigits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.')
    .replace(/٬/g, '');
