import React from "react";
import { View } from "react-native";

import { Chat } from "../../components/Chat";
import { Plans } from "../../components/Plans";
import { Txt } from "../../components/Txt";
import { router } from "expo-router";
import { Icon } from "../../components/Icon";
import { Avatar, Press, Row } from "../../components/ui";
import { useK } from "../../i18n/coach";
import { useApp } from "../../state/app";
import { useData } from "../../state/data";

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
      empty={k("chatEmptyClient")}
      locked={
        linked
          ? undefined
          : profile?.role === "coach"
            ? k("chatCoachSelf")
            : !session
              ? k("chatSignIn")
              : k("chatNoCoach")
      }
      lockedAction={
        !linked && !session
          ? { label: k("chatSignInBtn"), onPress: () => router.push("/auth?mode=signup" as never) }
          : !linked && profile?.role !== "coach"
            ? // signed in but not linked to Hima yet: one tap to the Hima package (pro opens on it for coached people)
              { label: k("chatGetCoached"), onPress: () => router.push("/pro?tab=hima" as never) }
            : undefined
      }
      header={
        <Press
          onPress={() => router.push("/coach-profile" as never)}
          haptic={false}
        >
          <Row>
            <Avatar name="H" size={38} of="male" />
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {t("coach.name")}
              </Txt>
              <Txt size={11} muted>
                {k("coach")}
              </Txt>
            </View>
            <Icon name="chev" size={14} color="#888" />
          </Row>
        </Press>
      }
    />
  );
}
