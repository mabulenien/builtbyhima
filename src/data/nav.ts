import { router } from 'expo-router';

/** Go back, or go Home if there is nothing to go back to. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}
