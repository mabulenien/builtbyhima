import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';

import { Icon } from '../../components/Icon';
import { TAB_SPACE } from '../../components/Screen';
import { Plans } from '../../components/Plans';
import { Label, Txt } from '../../components/Txt';
import { Avatar, Btn, Card, Pill, Press, Row, thud } from '../../components/ui';
import { ChatMessage, useApp, useDir } from '../../state/app';
import { sc } from '../../theme/scale';

const WAVE = [6, 14, 8, 20, 12, 6, 16, 10, 18, 8, 14, 6, 12, 20, 8, 14, 6, 10];

// The 4th tab: coach chat for Hima's clients, Plans for people training on their own
export default function CoachTab() {
  const { coached } = useApp();
  return coached ? <Coach /> : <Plans />;
}

// 09 · Coach chat: messages, voice notes and plan cards from Hima
function Coach() {
  const { c, t, n, messages, set, showToast, rtl } = useApp();
  const d = useDir();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKb(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const send = () => {
    const body = text.trim();
    if (!body) return showToast(t('common.soon'));
    thud();
    const mine: ChatMessage = { id: `u${Date.now()}`, from: 'me', text: body };
    const next = [...messages, mine];
    set({ messages: next });
    setText('');
    setTimeout(() => set({ messages: [...next, { id: `h${Date.now()}`, from: 'hima', textKey: 'coach.auto' }] }), 1200);
  };

  const bubble = (m: ChatMessage) => {
    const me = m.from === 'me';
    const r = sc(16);
    // the "tail" corner sits on the sender's side
    const tailLeft = me === rtl;
    const corners = {
      borderTopLeftRadius: r,
      borderTopRightRadius: r,
      borderBottomLeftRadius: tailLeft ? 4 : r,
      borderBottomRightRadius: tailLeft ? r : 4,
    };
    const base = {
      alignSelf: me ? d.alignEnd : d.alignStart,
      backgroundColor: me ? c.panel2 : c.panel,
      borderWidth: me ? 0 : 1,
      borderColor: c.line,
      paddingVertical: sc(9),
      paddingHorizontal: sc(11),
      ...corners,
    } as const;

    if (m.kind === 'voice') {
      return (
        <View key={m.id} style={[base, { width: '80%' }]}>
          <Row>
            <Press onPress={() => showToast(t('common.soon'))} accessibilityLabel="play voice note">
              <View style={{ width: sc(28), height: sc(28), borderRadius: sc(14), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="play" size={sc(12)} color={c.onLime} />
              </View>
            </Press>
            <Svg height={sc(22)} style={{ flex: 1 }} viewBox="0 0 108 24" preserveAspectRatio="none">
              {WAVE.map((h, i) => (
                <Rect key={i} x={i * 6} y={12 - h / 2} width={3} height={h} rx={1.5} fill={i < 7 ? c.lime : c.body} />
              ))}
            </Svg>
            <Txt size={11} muted>
              {n('0:42')}
            </Txt>
          </Row>
        </View>
      );
    }
    if (m.kind === 'plan') {
      return (
        <View key={m.id} style={{ alignSelf: d.alignStart, width: '80%' }}>
          <Card highlight pad={11} style={{ borderRadius: sc(16) }}>
            <Label lime>{t('coach.planNew')}</Label>
            <Txt v="display" size={16} style={{ marginTop: sc(4), marginBottom: sc(2) }}>
              {t('coach.planTitle')}
            </Txt>
            <Txt size={11} muted>
              {t('coach.planMeta')}
            </Txt>
            <Btn small stretch title={t('coach.open')} style={{ marginTop: sc(8) }} onPress={() => router.navigate('/(tabs)/train')} />
          </Card>
        </View>
      );
    }
    return (
      <View key={m.id} style={[base, { maxWidth: '80%' }]}>
        <Txt size={12} style={{ lineHeight: sc(17.5) }}>
          {m.textKey ? t(m.textKey) : m.text}
        </Txt>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Row style={{ paddingHorizontal: sc(16), paddingTop: sc(6), paddingBottom: sc(10), borderBottomWidth: 1, borderBottomColor: c.line }}>
        <Avatar name="H" size={38} />
        <View style={{ flex: 1 }}>
          <Txt w={700} size={13}>
            {t('coach.name')}
          </Txt>
          <Row gap={5}>
            <View style={{ width: sc(6), height: sc(6), borderRadius: sc(3), backgroundColor: c.limeText }} />
            <Txt size={11} lime>
              {t('coach.online')}
            </Txt>
          </Row>
        </View>
        <Pill big icon="video" onPress={() => showToast(t('common.soon'))}>
          {t('coach.video')}
        </Pill>
      </Row>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: sc(18), paddingTop: sc(12), paddingBottom: sc(12), gap: sc(9) }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <Txt size={11} muted align="center">
          {t('common.today')}
        </Txt>
        {messages.map(bubble)}
        <Txt size={10} muted align="center" style={{ marginTop: sc(4) }}>
          {t('coach.sample')}
        </Txt>
      </ScrollView>

      <Row style={{ paddingHorizontal: sc(18), paddingTop: sc(4), paddingBottom: kb ? sc(8) : sc(TAB_SPACE) + insets.bottom - sc(8) }}>
        <View style={{ flex: 1, borderRadius: sc(22), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('coach.ph')}
            placeholderTextColor={c.muted}
            onSubmitEditing={send}
            returnKeyType="send"
            style={{
              color: c.fg,
              fontFamily: rtl ? 'Cairo_400Regular' : 'Inter_400Regular',
              fontSize: sc(12.5),
              paddingHorizontal: sc(14),
              paddingVertical: sc(11),
              textAlign: d.start,
            }}
          />
        </View>
        <Press onPress={send} haptic={false} accessibilityLabel="send">
          <View style={{ width: sc(40), height: sc(40), borderRadius: sc(20), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={text.trim() ? 'send' : 'mic'} size={sc(18)} color={c.onLime} />
          </View>
        </Press>
      </Row>
    </KeyboardAvoidingView>
  );
}
