import React from 'react';
import { View } from 'react-native';

import { Chat } from '../../components/Chat';
import { Plans } from '../../components/Plans';
import { Txt } from '../../components/Txt';
import { Avatar, Row } from '../../components/ui';
import { useK } from '../../i18n/coach';
import { useApp } from '../../state/app';
import { useData } from '../../state/data';

// The 4th tab: coach chat for Hima's clients, Plans for people training on their own
export default function CoachTab() {
  const { coached } = useApp();
  return coached ? <Coach /> : <Plans />;
}

// 09 · Coach chat: the client's private conversation with Hima, live.
function Coach() {
  const { t } = useApp();
  const k = useK();
  const { session, profile } = useData();
  // messages need a login and a link to the coach
  const linked = !!session && !!profile?.coach_id;
  return (
    <Chat
      tabs
      clientId={linked ? session.user.id : null}
      empty={k('chatEmptyClient')}
      locked={linked ? undefined : profile?.role === 'coach' ? k('chatCoachSelf') : k('chatNoCoach')}
      header={
        <Row>
          <Avatar name="H" size={38} />
          <View style={{ flex: 1 }}>
            <Txt w={700} size={13}>
              {t('coach.name')}
            </Txt>
            <Txt size={11} muted>
              {k('coach')}
            </Txt>
          </View>
        </Row>
      }
    />
  );
}
