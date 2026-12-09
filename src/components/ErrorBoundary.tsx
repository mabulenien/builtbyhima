// Last safety net for the whole app: a screen that crashes while drawing shows a calm
// "something went wrong" page with a Try again button, instead of a white screen.
// It sits outside the app's providers, so it uses fixed colours and both languages.
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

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
          onPress={() => this.setState({ error: null })}
          accessibilityRole="button"
          style={({ pressed }) => ({ marginTop: 26, minHeight: 48, paddingHorizontal: 28, borderRadius: 999, justifyContent: 'center', backgroundColor: pressed ? '#B8E030' : '#D4FF3F' })}
        >
          <Text style={{ color: '#030A0D', fontSize: 15, fontWeight: '800' }}>Try again · حاول مرة أخرى</Text>
        </Pressable>
      </View>
    );
  }
}
