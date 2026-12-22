// Make a smaller JPEG copy of a photo, then free the full-size picture straight away.
// A phone photo is 12-48 MP (50-200 MB once opened). The image tool keeps it in memory until the
// JavaScript engine happens to clean up, so a few photos in a row could make iOS close the app
// (Dec 22 crash fix). release() frees it at once.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export async function shrinkPhoto(uri: string, o: { width: number; compress: number; rotate?: number; base64?: boolean }) {
  let ctx = ImageManipulator.manipulate(uri);
  let img: Awaited<ReturnType<typeof ctx.renderAsync>> | undefined;
  try {
    if (o.rotate) ctx = ctx.rotate(o.rotate);
    img = await ctx.resize({ width: o.width }).renderAsync();
    return await img.saveAsync({ compress: o.compress, format: SaveFormat.JPEG, base64: !!o.base64 });
  } finally {
    try {
      img?.release();
      ctx.release();
    } catch {
      // already freed
    }
  }
}
