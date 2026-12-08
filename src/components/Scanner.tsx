import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cleanCode } from '../data/barcode';
import { useB } from '../i18n/build';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';
import { Txt } from './Txt';
import { Btn, IconBtn, Row, success } from './ui';
import { latinDigits } from '../lib/digits';

// Full-screen barcode scanner. It reads the barcode once and hands the digits back.
// The number can also be typed, for a damaged barcode or when the camera is not allowed.

const INK = '#030A0D';
const LIME = '#D4FF3F';

export function Scanner({ onCode, onClose, busy }: { onCode: (code: string) => void; onClose: () => void; busy: boolean }) {
  const { lang } = useApp();
  const b = useB();
  const d = useDir();
  const insets = useSafeAreaInsets();
  const [permission, ask] = useCameraPermissions();
  const [typed, setTyped] = useState('');
  const last = useRef({ code: '', at: 0 });

  const got = (raw: string) => {
    const code = cleanCode(raw);
    if (!code || busy) return;
    // the camera reports the same barcode many times a second
    const now = Date.now();
    if (last.current.code === code && now - last.current.at < 4000) return;
    last.current = { code, at: now };
    success();
    onCode(code);
  };

  const allowed = !!permission?.granted;
  const blocked = !!permission && !permission.granted && !permission.canAskAgain;
  const font = lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold';

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: INK, zIndex: 40 }}>
      {allowed ? (
        <CameraView
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={busy ? undefined : (r) => got(r.data)}
        />
      ) : null}

      <View style={{ flex: 1, paddingTop: insets.top + sc(6), paddingBottom: insets.bottom + sc(14), paddingHorizontal: sc(18) }}>
        <Row between>
          <Txt v="display" size={20} color="#FFFFFF">
            {b('scanTitle')}
          </Txt>
          <IconBtn name="close" onPress={onClose} label="close" />
        </Row>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: sc(14) }}>
          {allowed ? (
            <>
              {/* the frame the barcode should sit in */}
              <View style={{ width: '86%', height: sc(150), borderRadius: sc(20), borderWidth: 2, borderColor: LIME, alignItems: 'center', justifyContent: 'center', backgroundColor: busy ? 'rgba(3,10,13,0.55)' : 'transparent' }}>
                {busy ? <ActivityIndicator color={LIME} /> : <View style={{ width: '88%', height: 2, backgroundColor: LIME, opacity: 0.7 }} />}
              </View>
              <View style={{ backgroundColor: 'rgba(3,10,13,0.7)', borderRadius: sc(12), paddingVertical: sc(8), paddingHorizontal: sc(12) }}>
                <Txt w={700} size={12.5} color="#FFFFFF" align="center">
                  {busy ? b('scanLooking') : b('scanHint')}
                </Txt>
              </View>
            </>
          ) : (
            <View style={{ gap: sc(12), alignItems: 'center', paddingHorizontal: sc(8) }}>
              <Txt w={700} size={14} color="#FFFFFF" align="center" style={{ lineHeight: sc(21) }}>
                {blocked ? b('scanBlocked') : b('scanAsk')}
              </Txt>
              {busy ? <ActivityIndicator color={LIME} /> : null}
              {permission ? <Btn small title={blocked && Platform.OS !== 'web' ? b('scanSettings') : b('scanAllow')} onPress={() => (blocked && Platform.OS !== 'web' ? Linking.openSettings() : ask())} /> : null}
            </View>
          )}
        </View>

        {/* typing the number always works */}
        <View style={{ gap: sc(6) }}>
          <Txt size={11.5} color="rgba(255,255,255,0.75)" align="center">
            {b('scanType')}
          </Txt>
          <View style={{ flexDirection: d.row, gap: sc(8), alignItems: 'center' }}>
            <TextInput
              value={typed}
              onChangeText={(v) => setTyped(latinDigits(v).replace(/\D/g, '').slice(0, 14))}
              placeholder="6221234567890"
              placeholderTextColor="rgba(255,255,255,0.35)"
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={() => got(typed)}
              accessibilityLabel={b('scanType')}
              style={{ flex: 1, minWidth: 0, color: '#FFFFFF', fontFamily: font, fontSize: sc(15), paddingVertical: sc(11), paddingHorizontal: sc(14), borderRadius: sc(14), borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(3,10,13,0.75)', textAlign: 'left' }}
            />
            <Btn small title={b('scanFind')} onPress={() => got(typed)} />
          </View>
        </View>
      </View>
    </View>
  );
}
