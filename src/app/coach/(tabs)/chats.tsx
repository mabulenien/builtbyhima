import { router, useFocusEffect } from 'expo-router';
import { chatPreview } from '../../../components/Chat';
import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { Badge, Initials, useWhen } from '../../../components/CoachUI';
import { LoadError } from '../../../components/Dash';
import { Screen } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { Card, Divider, Press, Rise } from '../../../components/ui';
import { useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

// Coach · Chats: one conversation per client, the newest on top, unread ones marked.
export default function CoachChats() {
  const { c, lang } = useApp();
  const d = useDir();
  const k = useK();
  const when = useWhen();
  const { rows, loaded, refresh } = useCoach();
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  // conversations with messages first (newest on top), then the clients nobody wrote to yet
  const list = useMemo(
    () =>
      [...rows].sort((a, b) => {
        if (!!a.last_message_at !== !!b.last_message_at) return a.last_message_at ? -1 : 1;
        if (a.last_message_at && b.last_message_at) return b.last_message_at.localeCompare(a.last_message_at);
        return a.full_name.localeCompare(b.full_name);
      }),
    [rows],
  );

  return (
    <Screen tabs gap={12}>
      <Rise i={0}>
        <Txt v="display" size={26}>
          {k('tabChats')}
        </Txt>
      </Rise>
      {list.length ? (
        <Card padV={2} padH={12}>
          {list.map((r, i) => (
            <View key={r.id}>
              {i > 0 ? <Divider /> : null}
              <Press onPress={() => router.push(`/coach/chat/${r.id}` as never)} accessibilityLabel={r.full_name}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(11) }}>
                  <Initials uid={r.id} name={r.full_name} tone={r.unread ? 'lime' : 'ok'} />
                  <View style={{ flex: 1, gap: sc(1) }}>
                    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
                      <Txt w={r.unread ? 800 : 700} size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                        {r.full_name || k('noName')}
                      </Txt>
                      {r.last_message_at ? (
                        <Txt size={10.5} color={r.unread ? c.limeText : c.muted}>
                          {when.stamp(r.last_message_at)}
                        </Txt>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8) }}>
                      <Txt size={12} w={r.unread ? 600 : 400} color={r.unread ? c.fg : c.muted} style={{ flex: 1 }} numberOfLines={1}>
                        {r.last_message ? `${r.last_from_client ? '' : k('you')}${chatPreview(r.last_message, k('voiceNote'), lang)}` : k('noMessages')}
                      </Txt>
                      <Badge n={r.unread} />
                    </View>
                  </View>
                </View>
              </Press>
            </View>
          ))}
        </Card>
      ) : loaded ? (
        <Card>
          <Txt w={700} size={13.5}>
            {k('chatsNone')}
          </Txt>
          <Txt size={11.5} muted style={{ marginTop: sc(2) }}>
            {k('chatsNoneD')}
          </Txt>
        </Card>
      ) : (
        <LoadError />
      )}
    </Screen>
  );
}
