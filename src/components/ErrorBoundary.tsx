// Last safety net for the whole app: a screen that crashes while drawing shows a calm
// "something went wrong" page with a Try again button, instead of a white screen.
// It sits outside the app's providers, so it uses fixed colours and both languages.
import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { logCrash } from '../lib/crashGuard';

type State = { error: Error | null };

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // the splash may still be up if the crash happened while the app was opening
    SplashScreen.hideAsync().catch(() => {});
    console.error('app crash', error);
    logCrash(error, 'screen');
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#030A0D', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <Text style={{ color: '#F2F2EC', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Something went wrong</Text>
        <Text style={{ color: '#F2F2EC', fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 6 }}>حدث خطأ ما</Text>
        <Text style={{ color: '#A9ADA6', fontSize: 13, textAlign: 'center', marginTop: 14 }}>Your saved data is safe. Please try again.</Text>
        <Text style={{ color: '#A9ADA6', fontSize: 13, textAlign: 'center', marginTop: 4 }}>بياناتك المحفوظة في أمان. حاول مرة أخرى.</Text>
        <Pressable
          onPress={() => {
            // start again from the first page: drawing the same page again usually fails the same way
            this.setState({ error: null });
            setTimeout(() => {
              try {
                router.replace('/' as never);
              } catch {
                // the navigator is not ready yet; the first page shows anyway
              }
            }, 0);
          }}
          accessibilityRole="button"
          style={({ pressed }) => ({ marginTop: 26, minHeight: 48, paddingHorizontal: 28, borderRadius: 999, justifyContent: 'center', backgroundColor: pressed ? '#B8E030' : '#D4FF3F' })}
        >
          <Text style={{ color: '#030A0D', fontSize: 15, fontWeight: '800' }}>Try again · حاول مرة أخرى</Text>
        </Pressable>
      </View>
    );
  }
}

/**
 * For one page (expo-router's per-page error screen): only that page shows the message, the rest of the app
 * keeps working, and "Try again" draws the page again. Export it from a page or layout as `ErrorBoundary`.
 */
export function PageError({ error, retry }: { error: Error; retry: () => Promise<void> | void }) {
  React.useEffect(() => {
    logCrash(error, 'page');
  }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: '#030A0D', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <Image source={require('../../assets/visuals/error.jpg')} accessible={false} style={{ width: 200, height: 200, borderRadius: 20, marginBottom: 22 }} />
      <Text style={{ color: '#F2F2EC', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{"This page didn't open"}</Text>
      <Text style={{ color: '#F2F2EC', fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 6 }}>لم تُفتح هذه الصفحة</Text>
      <Text style={{ color: '#A9ADA6', fontSize: 13, textAlign: 'center', marginTop: 14 }}>{"Your saved data is safe. We've noted the problem."}</Text>
      <Text style={{ color: '#A9ADA6', fontSize: 13, textAlign: 'center', marginTop: 4 }}>بياناتك المحفوظة في أمان. سجّلنا المشكلة.</Text>
      <Pressable
        onPress={() => retry()}
        accessibilityRole="button"
        style={({ pressed }) => ({ marginTop: 26, minHeight: 48, paddingHorizontal: 28, borderRadius: 999, justifyContent: 'center', backgroundColor: pressed ? '#B8E030' : '#D4FF3F' })}
      >
        <Text style={{ color: '#030A0D', fontSize: 15, fontWeight: '800' }}>Try again · حاول مرة أخرى</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          try {
            router.replace('/' as never);
          } catch {
            // nothing to go back to
          }
        }}
        accessibilityRole="button"
        style={{ marginTop: 14, minHeight: 44, paddingHorizontal: 20, justifyContent: 'center' }}
      >
        <Text style={{ color: '#A9ADA6', fontSize: 14, fontWeight: '600' }}>Go to home · الرئيسية</Text>
      </Pressable>
    </View>
  );
}
