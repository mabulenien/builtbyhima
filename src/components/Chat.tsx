import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { daysSince } from '../data/coach';
import { useK } from '../i18n/coach';
import { useApp, useDir } from '../state/app';
import { useThread } from '../state/coach';
import { sc } from '../theme/scale';
import { useWhen } from './CoachUI';
import { Icon } from './Icon';
import { TAB_SPACE } from './Screen';
import { Txt } from './Txt';
import { Press, thud } from './ui';
import { RecordBar, VoiceBubble } from './Voice';

/**
 * One live conversation: the messages, day by day, and the box to write in.
 * The client's Coach tab and the coach's chat screen are both this.
 */
export function Chat({ clientId, header, empty, locked, tabs }: { clientId: string | null; header: React.ReactNode; empty: string; /** shown instead of the writing box */ locked?: string; /** leave room for the floating tab bar */ tabs?: boolean }) {
  const { c, rtl, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const insets = useSafeAreaInsets();
  const { msgs, ready, send, sendVoice, me } = useThread(locked ? null : clientId);
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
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

  const submit = () => {
    if (!text.trim()) return;
    thud();
    send(text);
    setText('');
  };

  // "Seen" goes under the last message of mine that the other side has read
  const lastSeen = [...msgs].reverse().find((m) => m.sender_id === me && m.read_at && !m.state)?.id;
  const lastMine = [...msgs].reverse().find((m) => m.sender_id === me)?.id;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingHorizontal: sc(16), paddingTop: sc(6), paddingBottom: sc(10), borderBottomWidth: 1, borderBottomColor: c.line }}>{header}</View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: sc(16), paddingTop: sc(12), paddingBottom: sc(12), gap: sc(4) }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {locked || (ready && msgs.length === 0) ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sc(24), gap: sc(10) }}>
            <View style={{ width: sc(46), height: sc(46), borderRadius: sc(23), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="coach" size={sc(20)} color={c.muted} />
            </View>
            <Txt size={12.5} muted align="center" style={{ lineHeight: sc(19) }}>
              {locked ?? empty}
            </Txt>
          </View>
        ) : null}
        {msgs.map((m, i) => {
          const mine = m.sender_id === me;
          const prev = msgs[i - 1];
          const newDay = !prev || daysSince(prev.created_at) !== daysSince(m.created_at);
          const joined = !newDay && prev && prev.sender_id === m.sender_id;
          const r = sc(17);
          // the "tail" corner sits on the sender's side
          const tailLeft = mine === rtl;
          return (
            <View key={m.id} style={{ marginTop: joined ? 0 : sc(6) }}>
              {newDay ? (
                <Txt size={10.5} muted align="center" style={{ marginBottom: sc(8), marginTop: i ? sc(6) : 0 }}>
                  {when.day(m.created_at)}
                </Txt>
              ) : null}
              {(() => {
                const bubble = (
                  <>
                <View
                  style={{
                    backgroundColor: mine ? c.lime : c.panel2,
                    opacity: m.state === 'sending' ? 0.6 : 1,
                    paddingVertical: sc(8),
                    paddingHorizontal: sc(12),
                    borderTopLeftRadius: r,
                    borderTopRightRadius: r,
                    borderBottomLeftRadius: tailLeft ? 5 : r,
                    borderBottomRightRadius: tailLeft ? r : 5,
                    borderWidth: m.state === 'failed' ? 1.5 : 0,
                    borderColor: c.red,
                  }}
                >
                  {m.kind === 'voice' ? (
                    <VoiceBubble msg={m} mine={mine} />
                  ) : (
                    <Txt size={13.5} color={mine ? c.onLime : c.fg} style={{ lineHeight: sc(20) }}>
                      {m.body}
                    </Txt>
                  )}
                  <Txt size={9.5} color={mine ? c.onLime : c.muted} align="end" style={{ opacity: mine ? 0.6 : 1, marginTop: sc(1) }}>
                    {when.clock(m.created_at)}
                  </Txt>
                </View>
              </>
                );
                // only a message that failed is a button (tap to try again); a voice note has its own play button
                return m.state === 'failed' ? (
                  <Press haptic={false} onPress={() => (m.kind === 'voice' ? (m.local_uri ? sendVoice(m.local_uri, m.duration_ms ?? 0, m.id) : undefined) : send(m.body, m.id))} style={{ alignSelf: mine ? d.alignEnd : d.alignStart, maxWidth: '82%' }}>
                    {bubble}
                  </Press>
                ) : (
                  <View style={{ alignSelf: mine ? d.alignEnd : d.alignStart, maxWidth: '82%' }}>{bubble}</View>
                );
              })()}
              {m.state === 'failed' ? (
                <Txt size={10.5} color={c.red} align={mine ? 'end' : 'start'} style={{ marginTop: sc(2) }}>
                  {k('sendFailed')}
                </Txt>
              ) : m.id === lastSeen && m.id === lastMine ? (
                <Txt size={10} muted align="end" style={{ marginTop: sc(2) }}>
                  {k('seen')}
                </Txt>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      {locked ? (
        <View style={{ height: tabs ? sc(TAB_SPACE) + insets.bottom : insets.bottom }} />
      ) : (
        <View style={{ flexDirection: d.row, alignItems: 'flex-end', gap: sc(8), paddingHorizontal: sc(14), paddingTop: sc(6), paddingBottom: kb ? sc(8) : tabs ? sc(TAB_SPACE) + insets.bottom - sc(8) : insets.bottom + sc(10) }}>
          {recording ? (
            <RecordBar
              onSend={(uri, ms) => {
                setRecording(false);
                sendVoice(uri, ms);
              }}
              onCancel={() => setRecording(false)}
              onDenied={() => {
                setRecording(false);
                showToast(k('voiceDenied'));
              }}
            />
          ) : (
            <>
          <View style={{ flex: 1, borderRadius: sc(22), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={k('typeMsg')}
              placeholderTextColor={c.muted}
              multiline
              maxLength={4000}
              accessibilityLabel={k('typeMsg')}
              style={{ color: c.fg, fontFamily: rtl ? 'Cairo_400Regular' : 'Inter_400Regular', fontSize: sc(14), paddingHorizontal: sc(14), paddingTop: sc(10), paddingBottom: sc(10), maxHeight: sc(110), textAlign: d.start }}
            />
          </View>
          {text.trim() ? (
            <Press onPress={submit} haptic={false} accessibilityLabel="send">
              <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="send" size={sc(18)} color={c.onLime} />
              </View>
            </Press>
          ) : (
            <Press
              onPress={() => {
                Keyboard.dismiss();
                setRecording(true);
              }}
              accessibilityLabel={k('voiceRecord')}
            >
              <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="mic" size={sc(18)} color={c.fg} />
              </View>
            </Press>
          )}
            </>
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
