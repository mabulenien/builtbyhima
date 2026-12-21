// Before an account is deleted (step 1 of 2). "Follow the Apple ID" (owner, Dec 14) + the delete screen
// the owner chose on Dec 21 (no refund button):
//  · paying Apple: Apple keeps charging until cancelled; the membership is not lost (it comes back on a new
//    account made with this same Apple ID while it is still paid); plans, check-ins, photos and chat are gone.
//  · paid Hima directly (no Apple): deleting ends the package, so message Hima first.
import { router } from 'expo-router';
import { Alert, Linking, Platform } from 'react-native';

import { manageSubscription } from '../lib/iap';

const T = {
  title: ['Before you delete', 'قبل الحذف'],
  apple: [
    '• Apple keeps charging you until you cancel. Deleting your account does not stop it.\n\n' +
      '• Your membership is not lost. If you come back with this same Apple ID while it is still paid, it comes back on your new account.\n\n' +
      '• Your plans, check-ins, photos and chat are deleted for good and can\u2019t come back. 1-on-1 with Hima starts again from Day 1.',
    '• تستمر Apple في خصم الاشتراك إلى أن تُلغيه، وحذف الحساب لا يوقفه.\n\n' +
      '• عضويتك لا تضيع: إذا عدت بمعرّف Apple نفسه والاشتراك ما زال مدفوعاً، تعود إلى حسابك الجديد.\n\n' +
      '• خططك ومتابعاتك وصورك ومحادثتك تُحذف نهائياً ولا تعود، ويبدأ التدريب الخاص مع هيما من اليوم الأول.',
  ],
  direct: [
    'You paid Hima directly. Deleting your account ends your package, and your plans, check-ins, photos and chat are deleted for good. Message Hima before you delete.',
    'دفعت لهيما مباشرة. حذف حسابك يُنهي باقتك، وتُحذف خططك ومتابعاتك وصورك ومحادثتك نهائياً. راسل هيما قبل الحذف.',
  ],
  cancel: ['Cancel my Apple subscription', 'ألغِ اشتراكي في Apple'],
  message: ['Message Hima', 'راسل هيما'],
  now: ['Delete now', 'احذف الآن'],
  back: ['Back', 'رجوع'],
};

/**
 * Resolves 'delete' when he chose to go on with the delete; otherwise he went to Apple's page, to Hima's
 * chat, or went back. Nothing to warn about: 'delete' at once.
 */
export function askBeforeDelete(lang: 'en' | 'ar', who: { appleRenews: boolean; paidDirect: boolean }): Promise<'delete' | 'stop'> {
  const i = lang === 'ar' ? 1 : 0;
  if (Platform.OS === 'web' || (!who.appleRenews && !who.paidDirect)) return Promise.resolve('delete');
  const openApple = () =>
    manageSubscription().then((ok) => {
      if (!ok) Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
    });
  const first = who.appleRenews
    ? { text: T.cancel[i], go: openApple }
    : { text: T.message[i], go: () => router.push('/(tabs)/coach' as never) };
  return new Promise((done) =>
    Alert.alert(T.title[i], who.appleRenews ? T.apple[i] : T.direct[i], [
      { text: first.text, onPress: () => (first.go(), done('stop')) },
      { text: T.now[i], style: 'destructive', onPress: () => done('delete') },
      { text: T.back[i], style: 'cancel', onPress: () => done('stop') },
    ], { cancelable: true, onDismiss: () => done('stop') }),
  );
}
