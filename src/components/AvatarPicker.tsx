// Pick an avatar: 10 BBH figures for men, 10 for women, or your own photo.
// Opens from the avatar on the Profile page. Community members see the choice too.
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import React, { useState } from 'react';
import { Image, Modal, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS, MEN, WOMEN } from '../data/avatars';
import { useL } from '../i18n/local';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Btn, Press } from './ui';

const W = {
  title: ['Your picture', 'صورتك'],
  sub: ['Your photo, or a character if you prefer. Shows on your profile, in chat and in Community.', 'صورتك، أو شخصية إن كنت تفضّل. تظهر في ملفك وفي المحادثة وفي المجتمع.'],
  men: ['Men', 'رجال'],
  women: ['Women', 'نساء'],
  photo: ['Use my photo', 'استخدم صورتي'],
  change: ['Change photo', 'غيّر الصورة'],
  done: ['Done', 'تم'],
  failed: ['Could not use that photo. Try another one.', 'تعذّر استخدام هذه الصورة. جرّب صورة أخرى.'],
} as const;

/** Keep a small copy of the photo in the app's own folder (the picker's copy can be cleared by the phone). */
async function keepPhoto(uri: string) {
  if (Platform.OS === 'web') return uri;
  const img = await ImageManipulator.manipulate(uri).resize({ width: 480 }).renderAsync();
  const out = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const dest = new File(Paths.document, `avatar-${Date.now()}.jpg`);
  new File(out.uri).copy(dest);
  return dest.uri;
}

export function AvatarPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c, sex, avatar, avatarPhoto, set, showToast } = useApp();
  const d = useDir();
  const L = useL(W);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'male' | 'female'>(avatar?.startsWith('f') ? 'female' : avatar?.startsWith('m') ? 'male' : sex === 'female' ? 'female' : 'male');
  const ids = tab === 'female' ? WOMEN : MEN;
  const { width } = useWindowDimensions();
  // three in a row with two gaps of 12 between, inside 18 of padding on each side
  const size = Math.floor((Math.min(width, 520) - sc(36) - sc(24)) / 3);

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
      if (res.canceled || !res.assets?.[0]) return;
      const uri = await keepPhoto(res.assets[0].uri);
      const old = avatarPhoto;
      set({ avatar: 'photo', avatarPhoto: uri });
      // the earlier copy is not needed any more
      if (old && old !== uri && Platform.OS !== 'web') {
        try {
          new File(old).delete();
        } catch {
          // already gone
        }
      }
    } catch {
      showToast(L('failed'));
    }
  };

  const ring = (on: boolean) => ({ borderWidth: on ? 3 : 1, borderColor: on ? c.limeText : c.line });

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sc(18), paddingTop: sc(16), paddingBottom: sc(6) }}>
          <Txt v="display" size={20}>
            {L('title')}
          </Txt>
          <Btn small title={L('done')} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: sc(18), paddingBottom: insets.bottom + sc(30), gap: sc(14) }} showsVerticalScrollIndicator={false}>
          <Txt size={12} muted>
            {L('sub')}
          </Txt>

          {/* own photo first */}
          <Press onPress={pickPhoto} accessibilityLabel={L(avatarPhoto ? 'change' : 'photo')}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12), padding: sc(10), borderRadius: sc(18), backgroundColor: c.panel, ...ring(avatar === 'photo') }}>
              <View style={{ width: sc(52), height: sc(52), borderRadius: sc(26), overflow: 'hidden', backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                {avatarPhoto ? <Image source={{ uri: avatarPhoto }} style={{ width: '100%', height: '100%' }} /> : <Icon name="cam" size={sc(22)} color={c.limeText} />}
              </View>
              <Txt w={800} size={14} style={{ flex: 1 }}>
                {L(avatarPhoto ? 'change' : 'photo')}
              </Txt>
            </View>
          </Press>
          {avatarPhoto && avatar !== 'photo' ? (
            <Press onPress={() => set({ avatar: 'photo' })}>
              <Txt size={12} w={700} lime>
                {L('photo')}
              </Txt>
            </Press>
          ) : null}

          {/* men / women */}
          <View style={{ flexDirection: d.row, padding: 3, borderRadius: 999, backgroundColor: c.panel2 }}>
            {(['male', 'female'] as const).map((k) => (
              <Press key={k} style={{ flex: 1 }} onPress={() => setTab(k)}>
                <View style={{ paddingVertical: sc(9), borderRadius: 999, alignItems: 'center', backgroundColor: tab === k ? c.fg : 'transparent' }}>
                  <Txt w={800} size={12.5} color={tab === k ? c.bg : c.muted}>
                    {L(k === 'male' ? 'men' : 'women')}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>

          {/* three in a row */}
          <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(12) }}>
            {ids.map((id) => (
              <Press key={id} onPress={() => set({ avatar: id })} accessibilityLabel={id} style={{ width: size, height: size }}>
                <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#030A0D', ...ring(avatar === id) }}>
                  <Image source={AVATARS[id]} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                </View>
              </Press>
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const P = {
  title: ['Add your picture', 'أضف صورتك'],
  body: ['Photo or character', 'صورة أو شخصية'],
  coach: ['Your clients see it in chat', 'يراها عملاؤك في المحادثة'],
  add: ['Add', 'أضف'],
  later: ['Not now', 'ليس الآن'],
} as const;

/** Home card for everyone without a picture yet: their photo, or a character if they'd rather not. Stays until one is picked. */
export function PicturePrompt() {
  const { c, avatar, isCoach, set, pictureLater } = useApp();
  const d = useDir();
  const L = useL(P);
  const [open, setOpen] = useState(false);
  if (avatar || pictureLater) return null;
  return (
    <>
      <AvatarPicker open={open} onClose={() => setOpen(false)} />
      <Press onPress={() => setOpen(true)} accessibilityLabel={L('title')}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), borderRadius: sc(18), backgroundColor: c.panel, paddingVertical: sc(10), paddingHorizontal: sc(12) }}>
          <View style={{ width: sc(38), height: sc(38), borderRadius: sc(19), backgroundColor: c.limeSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="cam" size={sc(17)} color={c.limeText} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w={800} size={13.5} numberOfLines={1}>
              {L('title')}
            </Txt>
            <Txt size={11} muted numberOfLines={2}>
              {L(isCoach ? 'coach' : 'body')}
            </Txt>
          </View>
          <Btn small title={L('add')} onPress={() => setOpen(true)} />
          <Press onPress={() => set({ pictureLater: true })} accessibilityLabel={L('later')} hitSlop={10}>
            <Icon name="close" size={sc(15)} color={c.muted} />
          </Press>
        </View>
      </Press>
    </>
  );
}
