// "Follow the Apple ID" (owner, Dec 14): deleting a BBH account never stops Apple's billing. Before the
// delete, someone who still pays is told plainly and offered Apple's cancel page first (step 1 of 2).
import { Alert, Linking, Platform } from 'react-native';

import { manageSubscription } from '../lib/iap';

const T = {
  title: ['First stop paying Apple', 'أوقف الدفع لـ Apple أولاً'],
  body: [
    'Deleting your account does not cancel your Apple subscription. Cancel it in Apple first. If you make a new account with this Apple ID while it still runs, it is added to the new account.',
    'حذف حسابك لا يلغي اشتراكك في Apple. ألغِه من Apple أولاً. وإذا أنشأت حساباً جديداً بمعرّف Apple نفسه والاشتراك ما زال سارياً، فسيُضاف إلى الحساب الجديد.',
  ],
  cancel: ['Cancel my Apple subscription', 'ألغِ اشتراكي في Apple'],
  anyway: ['Delete anyway', 'احذف على أي حال'],
  back: ['Back', 'رجوع'],
};

/** Resolves 'delete' when he chose to go on with the delete; otherwise he went to Apple's page or went back. */
export function askStopApple(lang: 'en' | 'ar'): Promise<'delete' | 'stop'> {
  const i = lang === 'ar' ? 1 : 0;
  const openApple = () =>
    manageSubscription().then((ok) => {
      if (!ok) Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
    });
  if (Platform.OS === 'web') return Promise.resolve('delete');
  return new Promise((done) =>
    Alert.alert(T.title[i], T.body[i], [
      { text: T.cancel[i], onPress: () => (openApple(), done('stop')) },
      { text: T.anyway[i], style: 'destructive', onPress: () => done('delete') },
      { text: T.back[i], style: 'cancel', onPress: () => done('stop') },
    ], { cancelable: true, onDismiss: () => done('stop') }),
  );
}
