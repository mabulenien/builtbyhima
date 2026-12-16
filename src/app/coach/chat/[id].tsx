import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Chat } from '../../../components/Chat';
import { Initials } from '../../../components/CoachUI';
import { Txt } from '../../../components/Txt';
import { IconBtn, Press, Row } from '../../../components/ui';
import { goBack } from '../../../data/nav';
import { useK } from '../../../i18n/coach';
import { useCoach } from '../../../state/coach';

// Coach · one conversation. The name at the top opens the client's page.
export default function CoachChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const k = useK();
  const { client } = useCoach();
  const row = client(id);
  return (
    <Chat
      clientId={row ? id : null}
      empty={k('chatEmpty')}
      locked={row ? undefined : k('notFound')}
      header={
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <Press style={{ flex: 1 }} onPress={() => (row ? router.push(`/coach/client/${id}` as never) : null)} accessibilityLabel={row?.full_name}>
            <Row gap={10}>
              <Initials uid={id} name={row?.full_name ?? ''} size={36} />
              <View style={{ flex: 1 }}>
                <Txt w={800} size={14} numberOfLines={1}>
                  {row?.full_name || k('noName')}
                </Txt>
                {row?.package_name ? (
                  <Txt size={11} muted numberOfLines={1}>
                    {row.package_name}
                  </Txt>
                ) : null}
              </View>
            </Row>
          </Press>
        </Row>
      }
    />
  );
}
