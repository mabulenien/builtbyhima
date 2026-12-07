// Free, on-phone text reading for the InBody sheet. Nothing is uploaded.
// Photos: Apple Vision (iPhone) / Google ML Kit (Android) through expo-text-extractor.
// PDFs: the file's own text layer through expo-pdf-text-extract (PDFKit / Android PDF reader).
// Both are native modules: they work in the TestFlight / store build, not in Expo Go or on the web.
import { Platform } from 'react-native';

type ImageMod = { isSupported: boolean; extractTextFromImage: (uri: string) => Promise<string[]> };
type PdfMod = { isAvailable: () => boolean; extractText: (uri: string) => Promise<string> };

function load<T>(get: () => T): T | null {
  if (Platform.OS === 'web') return null;
  try {
    return get();
  } catch {
    return null;
  }
}

const imageMod = load<ImageMod>(() => require('expo-text-extractor'));
const pdfMod = load<PdfMod>(() => require('expo-pdf-text-extract'));

export const canReadPhoto = () => !!imageMod?.isSupported;
export const canReadPdf = () => {
  try {
    return !!pdfMod?.isAvailable();
  } catch {
    return false;
  }
};

/** Text in a photo, line by line. null = this phone or build cannot read photos. */
export async function textFromPhoto(uri: string): Promise<string | null> {
  if (!canReadPhoto()) return null;
  const lines = await imageMod!.extractTextFromImage(uri);
  return lines.join('\n');
}

/** Text inside a PDF. Empty when the PDF is only a picture of the page. null = not available. */
export async function textFromPdf(uri: string): Promise<string | null> {
  if (!canReadPdf()) return null;
  return pdfMod!.extractText(uri);
}
