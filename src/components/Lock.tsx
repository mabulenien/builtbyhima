import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Logo } from './Logo';
import { Txt } from './Txt';

// App lock. When it is switched on in the profile, the app asks for Face ID / fingerprint
// (or the phone's passcode) when it opens from fully closed only.


/** Asks the phone to check the person. True when they passed. */
export async function askFace(message: string, passcodeLabel?: string) {
  return (await askFaceWhy(message, passcodeLabel)) === 'ok';
}

/** Same, but says why it did not pass: 'later' = iOS cut the check off (the app was not on screen yet,
 *  a call came in...), so it is not the person's fail and is asked again once the app is on screen. */
async function askFaceWhy(message: string, passcodeLabel?: string): Promise<'ok' | 'fail' | 'later'> {
  if (Platform.OS === 'web') return 'ok';
  try {
    // the phone's passcode is always allowed: iOS shows the passcode button as soon as Face ID fails
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: message,
      fallbackLabel: passcodeLabel,
      disableDeviceFallback: false,
    });
    if (r.success) return 'ok';
    return r.error === 'system_cancel' || r.error === 'app_cancel' || r.error === 'unknown' ? 'later' : 'fail';
  } catch {
    return 'later';
  }
}

/** Waits until the app is really on screen (a Face ID check asked earlier is cut off by iOS). */
function whenActive() {
  if (AppState.currentState === 'active') return Promise.resolve();
  return new Promise<void>((done) => {
    const finish = () => {
      sub.remove();
      clearTimeout(timer);
      done();
    };
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') finish();
    });
    // never wait forever: at launch the state can read 'unknown' with no change to follow
    const timer = setTimeout(finish, AppState.currentState === 'background' ? 600_000 : 1500);
  });
}

/** Can this phone check the person at all (Face ID, fingerprint or passcode set up)? */
export async function canLock() {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** True only when the phone says for sure that no passcode / Face ID / fingerprint is set up. */
async function noPhoneLock() {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

export function Lock() {
  const { c, t, lock } = useApp();
  const { session } = useData();
  const on = lock && !!session && Platform.OS !== 'web';
  const [locked, setLocked] = useState(on);
  // failed tries since it locked: the first one runs quietly behind the opening animation
  const [fails, setFails] = useState(0);
  const asking = useRef(false);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    // no passcode / Face ID set up on this phone any more (e.g. the passcode was turned off):
    // nothing can check the person, so the lock steps aside instead of locking them out for good
    let res: 'ok' | 'fail' | 'later' = (await noPhoneLock()) ? 'ok' : 'later';
    // on a fresh start iOS cuts off a check asked before the app is on screen: wait and ask again (twice at most)
    for (let i = 0; res === 'later' && i < 3; i++) {
      await whenActive();
      res = await askFaceWhy(t('lock.prompt'), t('lock.passcode'));
    }
    asking.current = false;
    if (res === 'ok') {
      setLocked(false);
      setFails(0);
    } else setFails((f) => f + 1);
  }, [t]);

  // lock when it is switched on / the person logs in; open when switched off
  useEffect(() => {
    setLocked(on);
    setFails(0);
  }, [on]);

  // ask as soon as it is locked
  useEffect(() => {
    if (on && locked) unlock();
  }, [on, locked, unlock]);

  // owner's rule: Face ID only when the app starts fresh (fully closed, then opened), never on return from the background.
  // The one exception: it is still locked from the fresh start (he left before passing), so it asks again.
  useEffect(() => {
    if (!on || !locked) return;
    // only a real return from the background: the Face ID sheet itself makes the app 'inactive' for a moment,
    // and reacting to that would ask again right after he cancels
    let wasAway = false;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') wasAway = true;
      else if (st === 'active' && wasAway) {
        wasAway = false;
        unlock();
      }
    });
    return () => sub.remove();
  }, [on, locked, unlock]);

  if (!on || !locked) return null;
  // first try: only a dark cover under the opening animation (no second intro screen)
  if (fails === 0) return <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 99, backgroundColor: '#030A0D' }} />;
  return (
    <LockView
      title={t('lock.title')}
      btn={t('lock.btn')}
      onUnlock={unlock}
      passcode={fails >= 2 ? t('lock.usePasscode') : undefined}
    />
  );
}

/** Face ID glyph, drawn thin so it reads as Apple-like, not as a sticker. */
function FaceGlyph({ size, color }: { size: number; color: string }) {
  const s = { stroke: color, strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path {...s} d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2" />
      <Path {...s} d="M9 9v1.2M15 9v1.2M12 9v3.6c0 .6-.4 1-1 1h-.4M9.2 16.2c1.6 1.2 4 1.2 5.6 0" />
    </Svg>
  );
}

export function LockView({ title, btn, onUnlock, passcode }: { title: string; btn: string; onUnlock: () => void; passcode?: string }) {
  const fade = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [fade, breathe]);
  const glow = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  const rise = fade.interpolate({ inputRange: [0, 1], outputRange: [sc(10), 0] });
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 200, backgroundColor: '#07090A' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: glow }}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="g" cx="50%" cy="42%" rx="60%" ry="38%">
              <Stop offset="0" stopColor="#FC931F" stopOpacity={0.16} />
              <Stop offset="0.55" stopColor="#FC931F" stopOpacity={0.04} />
              <Stop offset="1" stopColor="#07090A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#g)" />
        </Svg>
      </Animated.View>
      <Animated.View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', opacity: fade, transform: [{ translateY: rise }] }}>
        <Logo kind="mark" height={56} onDark />
        <Txt size={13} color="rgba(242,240,234,0.55)" style={{ marginTop: sc(18), letterSpacing: 0.4 }} align="center">
          {title}
        </Txt>
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: sc(72), alignItems: 'center', opacity: fade }}>
        <Pressable
          onPress={onUnlock}
          accessibilityRole="button"
          accessibilityLabel={btn}
          style={({ pressed }) => ({
            width: sc(68),
            height: sc(68),
            borderRadius: sc(34),
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.14)',
            transform: [{ scale: pressed ? 0.96 : 1 }],
          })}
        >
          <FaceGlyph size={sc(30)} color="#F2F0EA" />
        </Pressable>
        <Txt size={12} color="rgba(242,240,234,0.6)" style={{ marginTop: sc(12), letterSpacing: 0.3 }}>
          {btn}
        </Txt>
        {passcode ? (
          <Pressable onPress={onUnlock} accessibilityRole="button" hitSlop={12} style={{ marginTop: sc(22) }}>
            <Txt size={13} w={700} color="#FC931F">
              {passcode}
            </Txt>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
