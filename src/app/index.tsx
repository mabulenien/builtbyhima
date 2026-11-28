import { Redirect } from 'expo-router';

import { useApp } from '../state/app';

export default function Index() {
  const { onboarded } = useApp();
  return <Redirect href={onboarded ? '/(tabs)' : '/welcome'} />;
}
