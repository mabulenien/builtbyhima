import { router } from 'expo-router';

/** Go back, or to the start screen if there is nothing to go back to (it sends each person to the right place). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
