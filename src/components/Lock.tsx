import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { useApp } from '../state/app';
import { useData } from '../state/data';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Txt } from './Txt';
import { Btn } from './ui';

// App lock. When it is switched on in the profile, the app asks for Face ID / fingerprint
// (or the phone's passcode) when it opens, and again after a minute in the background.

const AWAY_MS = 60_000;

/** Asks the phone to check the person. True when they passed. */
export async function askFace(message: string) {
  if (Platform.OS === 'web') return true;
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: message });
    return r.success;
  } catch {
    return false;
  }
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

export function Lock() {
  const { c, t, lock } = useApp();
  const { session } = useData();
  const on = lock && !!session && Platform.OS !== 'web';
  const [locked, setLocked] = useState(on);
  const asking = useRef(false);
  const leftAt = useRef(0);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    const ok = await askFace(t('lock.prompt'));
    asking.current = false;
    if (ok) setLocked(false);
  }, [t]);

  // lock when it is switched on / the person logs in; open when switched off
  useEffect(() => {
    setLocked(on);
  }, [on]);

  // ask as soon as it is locked
  useEffect(() => {
    if (on && locked) unlock();
  }, [on, locked, unlock]);

  // lock again after a while in the background
  useEffect(() => {
    if (!on) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') leftAt.current = Date.now();
      else if (s === 'active' && leftAt.current && !asking.current) {
        if (Date.now() - leftAt.current > AWAY_MS) setLocked(true);
        leftAt.current = 0;
      }
    });
    return () => sub.remove();
  }, [on]);

  if (!on || !locked) return null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 200, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: sc(18), padding: sc(28) }}>
      <Logo kind="mark" height={34} />
      <Icon name="lock" size={sc(26)} color={c.limeText} />
      <Txt w={700} size={15} align="center">
        {t('lock.title')}
      </Txt>
      <Btn title={t('lock.btn')} onPress={unlock} />
    </View>
  );
}
