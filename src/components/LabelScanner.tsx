import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useB } from '../i18n/build';
import { parseLabel, type LabelRead } from '../lib/labelParse';
import { canReadPhoto, textFromPhoto } from '../lib/ocr';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, IconBtn, Row, success } from './ui';

// Full-screen Nutrition Facts reader (owner, Dec 14: replaces the barcode). One photo of the label is read on
// the phone (Apple Vision / ML Kit, free, nothing uploaded); the numbers come back per 100 g, then the
// person checks them and says how much they ate. null = it could not be read (the form opens empty).

const INK = '#030A0D';
const LIME = '#D4FF3F';

export function LabelScanner({ onRead, onClose }: { onRead: (r: LabelRead | null) => void; onClose: () => void }) {
  const b = useB();
  const insets = useSafeAreaInsets();
  const [permission, ask] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const cam = useRef<CameraView>(null);
  const allowed = !!permission?.granted;
  const blocked = !!permission && !permission.granted && !permission.canAskAgain;

  const read = async (uri: string) => {
    setBusy(true);
    try {
      const text = canReadPhoto() ? await textFromPhoto(uri) : null;
      const r = text ? parseLabel(text) : null;
      if (r) success();
      onRead(r);
    } catch {
      onRead(null);
    } finally {
      setBusy(false);
    }
  };
  const shoot = async () => {
    if (busy || !cam.current) return;
    const pic = await cam.current.takePictureAsync({ quality: 0.9 }).catch(() => null);
    if (pic?.uri) read(pic.uri);
  };
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 }).catch(() => null);
    if (res && !res.canceled && res.assets[0]) read(res.assets[0].uri);
  };

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, zIndex: 40 }}>
      {allowed ? <CameraView ref={cam} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} facing="back" /> : null}
      <View style={{ flex: 1, paddingTop: insets.top + sc(6), paddingBottom: insets.bottom + sc(14), paddingHorizontal: sc(18) }}>
        <Row between>
          <Txt v="display" size={20} color="#FFFFFF">
            {b('lblTitle')}
          </Txt>
          <IconBtn name="close" onPress={onClose} label="close" />
        </Row>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: sc(14) }}>
          {allowed ? (
            <>
              {/* the label is tall: a portrait frame */}
              <View style={{ width: '78%', aspectRatio: 0.72, borderRadius: sc(20), borderWidth: 2, borderColor: LIME, alignItems: 'center', justifyContent: 'center', backgroundColor: busy ? 'rgba(3,10,13,0.55)' : 'transparent' }}>
                {busy ? <ActivityIndicator color={LIME} /> : null}
              </View>
              <View style={{ backgroundColor: 'rgba(3,10,13,0.7)', borderRadius: sc(12), paddingVertical: sc(8), paddingHorizontal: sc(12) }}>
                <Txt w={700} size={12.5} color="#FFFFFF" align="center">
                  {busy ? b('lblReading') : b('lblHint')}
                </Txt>
              </View>
            </>
          ) : (
            <View style={{ gap: sc(12), alignItems: 'center', paddingHorizontal: sc(8) }}>
              <Txt w={700} size={14} color="#FFFFFF" align="center" style={{ lineHeight: sc(21) }}>
                {blocked ? b('lblBlocked') : b('lblAsk')}
              </Txt>
              {permission ? <Btn small title={blocked && Platform.OS !== 'web' ? b('scanSettings') : b('scanAllow')} onPress={() => (blocked && Platform.OS !== 'web' ? Linking.openSettings() : ask())} /> : null}
            </View>
          )}
        </View>
        <View style={{ alignItems: 'center', gap: sc(12) }}>
          {allowed ? (
            <Pressable onPress={shoot} disabled={busy} accessibilityLabel={b('lblBtn')} style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: busy ? 'rgba(212,255,63,0.4)' : LIME }} />
            </Pressable>
          ) : null}
          <Pressable onPress={pick} disabled={busy} hitSlop={8}>
            <Txt w={700} size={12.5} color="#FFFFFF" style={{ textDecorationLine: 'underline' }}>
              {b('lblPick')}
            </Txt>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
