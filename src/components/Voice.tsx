// Voice notes in the chat: the recording bar and the bubble that plays one.
import { createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type AudioPlayer } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import type { ChatMsg } from '../data/coach';
import { supabase } from '../lib/supabase';
import { useK } from '../i18n/coach';
import { useApp, useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { Press, thud } from './ui';

/** Longest voice note, in seconds. */
export const VOICE_MAX = 120;
export const VOICE_TAG = '[voice]';
export const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** What a message looks like in a one-line preview (the chats list). */
export const previewOf = (body: string | null | undefined, voiceLabel: string) => (body && body.startsWith(VOICE_TAG) ? `${voiceLabel}${body.slice(VOICE_TAG.length)}` : (body ?? ''));

// speech does not need music quality: one channel at 48 kbps keeps 2 minutes under 1 MB
const PRESET = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 48000, web: { mimeType: 'audio/webm', bitsPerSecond: 48000 } };

/** Replaces the writing box while recording: timer, cancel, send. Starts recording as soon as it shows. */
export function RecordBar({ onSend, onCancel, onDenied }: { onSend: (uri: string, ms: number) => void; onCancel: () => void; onDenied: () => void }) {
  const { c } = useUI();
  const d = useDir();
  const k = useK();
  const rec = useAudioRecorder(PRESET);
  const state = useAudioRecorderState(rec, 250);
  const [on, setOn] = useState(false);
  const done = useRef(false);
  const cb = useRef({ onSend, onCancel, onDenied });
  cb.current = { onSend, onCancel, onDenied };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const p = await requestRecordingPermissionsAsync();
        if (!p.granted) return cb.current.onDenied();
        stopPlaying();
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await rec.prepareToRecordAsync();
        if (!live) return;
        rec.record();
        setOn(true);
      } catch {
        cb.current.onDenied();
      }
    })();
    return () => {
      live = false;
      if (!done.current) rec.stop().catch(() => {});
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = async (send: boolean) => {
    if (done.current) return;
    done.current = true;
    const ms = state.durationMillis;
    try {
      await rec.stop();
    } catch {}
    const uri = rec.uri;
    if (send && uri && ms >= 700) cb.current.onSend(uri, Math.min(ms, VOICE_MAX * 1000));
    else cb.current.onCancel();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (state.durationMillis >= VOICE_MAX * 1000) finishRef.current(true);
  }, [state.durationMillis]);

  return (
    <View style={{ flex: 1, flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
      <Press onPress={() => finish(false)} haptic={false} accessibilityLabel={k('voiceCancel')}>
        <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="trash" size={sc(17)} color={c.red} />
        </View>
      </Press>
      <View style={{ flex: 1, height: sc(42), borderRadius: sc(21), backgroundColor: c.panel, borderWidth: 1, borderColor: c.cardBorder, flexDirection: d.row, alignItems: 'center', gap: sc(8), paddingHorizontal: sc(14) }}>
        <View style={{ width: sc(9), height: sc(9), borderRadius: sc(5), backgroundColor: c.red, opacity: on ? 1 : 0.3 }} />
        <Txt size={13} style={{ flex: 1 }} numberOfLines={1}>
          {on ? k('voiceRecording') : k('voiceStarting')}
        </Txt>
        <Txt v="num" size={14}>
          {clock(state.durationMillis)}
        </Txt>
      </View>
      <Press
        onPress={() => {
          thud();
          finish(true);
        }}
        haptic={false}
        accessibilityLabel="send"
      >
        <View style={{ width: sc(42), height: sc(42), borderRadius: sc(21), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="send" size={sc(18)} color={c.onLime} />
        </View>
      </Press>
    </View>
  );
}

// ---------- playing ----------

// only one voice note plays at a time
let active: { id: string; stop: () => void } | null = null;
export function stopPlaying() {
  active?.stop();
  active = null;
}
const urls = new Map<string, { url: string; until: number }>();
async function urlFor(m: ChatMsg): Promise<string | null> {
  if (m.local_uri) return m.local_uri;
  if (!m.audio_path) return null;
  const hit = urls.get(m.audio_path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data } = await supabase.storage.from('voice-notes').createSignedUrl(m.audio_path, 3600);
  if (!data?.signedUrl) return null;
  urls.set(m.audio_path, { url: data.signedUrl, until: Date.now() + 3000_000 });
  return data.signedUrl;
}

/** The inside of a voice message bubble: play or pause, how far it is, how long it is. */
export function VoiceBubble({ msg, mine }: { msg: ChatMsg; mine: boolean }) {
  const { c, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const total = (msg.duration_ms ?? 0) / 1000;
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [busy, setBusy] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const fg = mine ? c.onLime : c.fg;

  const drop = () => {
    try {
      player.current?.remove();
    } catch {}
    player.current = null;
    setPlaying(false);
    setPos(0);
  };
  useEffect(
    () => () => {
      if (active?.id === msg.id) active = null;
      try {
        player.current?.remove();
      } catch {}
    },
    [msg.id],
  );

  const toggle = async () => {
    if (busy) return;
    if (player.current) {
      if (playing) {
        player.current.pause();
        setPlaying(false);
      } else {
        player.current.play();
        setPlaying(true);
      }
      return;
    }
    setBusy(true);
    const url = await urlFor(msg);
    if (!url) {
      setBusy(false);
      return showToast(k('voiceNoPlay'));
    }
    stopPlaying();
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const p = createAudioPlayer({ uri: url }, { updateInterval: 200 });
      player.current = p;
      active = { id: msg.id, stop: drop };
      p.addListener('playbackStatusUpdate', (s) => {
        if (player.current !== p) return;
        setPos(s.currentTime || 0);
        if (s.didJustFinish) {
          if (active?.id === msg.id) active = null;
          drop();
        }
      });
      p.play();
      setPlaying(true);
    } catch {
      drop();
      showToast(k('voiceNoPlay'));
    }
    setBusy(false);
  };

  const part = total > 0 ? Math.min(1, pos / total) : 0;
  return (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), minWidth: sc(170), paddingVertical: sc(2) }}>
      <Press onPress={toggle} haptic={false} accessibilityLabel={playing ? k('voicePause') : k('voicePlay')}>
        <View style={{ width: sc(34), height: sc(34), borderRadius: sc(17), backgroundColor: mine ? 'rgba(0,0,0,0.14)' : c.panel, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1 }}>
          <Icon name={playing ? 'pause' : 'play'} size={sc(15)} color={fg} />
        </View>
      </Press>
      <View style={{ flex: 1, gap: sc(5) }}>
        <View style={{ height: sc(4), borderRadius: sc(2), backgroundColor: mine ? 'rgba(0,0,0,0.16)' : c.line, flexDirection: d.row, overflow: 'hidden' }}>
          <View style={{ width: `${part * 100}%`, backgroundColor: fg, borderRadius: sc(2) }} />
        </View>
        <Txt v="num" size={11} color={fg} style={{ opacity: 0.75 }}>
          {`\u2066${playing || pos > 0 ? `${clock(pos * 1000)} / ${clock(total * 1000)}` : clock(total * 1000)}\u2069`}
        </Txt>
      </View>
    </View>
  );
}
