import React, { useMemo } from "react";
import { PanResponder, View } from "react-native";

import { Chat } from "../../components/Chat";
import { CoachChatList } from "../../components/CoachChatList";
import { AiCoach } from "../../components/AiCoach";
import { Txt } from "../../components/Txt";
import { router } from "expo-router";
import { Icon } from "../../components/Icon";
import { Avatar, Press, Row } from "../../components/ui";
import { useK } from "../../i18n/coach";
import { useApp } from "../../state/app";
import { useData } from "../../state/data";
import { useFace } from "../../data/faces";

// The 4th tab: coach chat for Hima's clients; the AI coach for people training on their own (Dec 24, it
// replaced the Plans page here, which now opens from the AI coach's "My plans" button)
export default function CoachTab() {
  const { coached } = useApp();
  const { profile } = useData();
  // owner (Dec 14): in Hima's chat a swipe left or right leaves the chat (back to Home), like closing a
  // conversation in a messaging app. Only a clear sideways swipe counts; scrolling the messages is untouched.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) > 70 && Math.abs(g.dy) < 60) router.navigate("/(tabs)" as never);
        },
      }),
    [],
  );
  // Hima on his own account (owner, Dec 15): the list of his client chats, each opens the real conversation
  if (profile?.role === "coach") return <CoachChatList />;
  if (!coached) return <AiCoach />;
  return (
    <View style={{ flex: 1 }} {...swipe.panHandlers}>
      <Coach />
    </View>
  );
}

// 09 · Coach chat: the client's private conversation with Hima, live.
function Coach() {
  const { t, lang } = useApp();
  const k = useK();
  const { session, profile, access } = useData();
  // messages need a login and a link to the coach
  const linked = !!session && !!profile?.coach_id;
  // Hima's own picture (photo or character), when he has set one
  const coachFace = useFace(profile?.coach_id);
  // the 1-on-1 package has ended (known for sure, not still loading): say so, instead of a chat whose
  // messages silently fail to send
  const ended = linked && profile?.role !== "coach" && (access === "pending" || access === "none" || access === "self");
  const endedText =
    lang === "ar"
      ? "انتهت باقة التدريب مع هيما. جدّد الباقة لتواصل المحادثة معه."
      : "Your coaching package with Hima has ended. Renew it to keep chatting with him.";
  const renewLabel = lang === "ar" ? "جدّد الباقة" : "Renew package";
  return (
    <Chat
      tabs
      clientId={linked && !ended ? session.user.id : null}
      empty={k("chatEmptyClient")}
      locked={
        ended
          ? endedText
          : linked
          ? undefined
          : profile?.role === "coach"
            ? k("chatCoachSelf")
            : !session
              ? k("chatSignIn")
              : k("chatNoCoach")
      }
      lockedAction={
        ended
          ? { label: renewLabel, onPress: () => router.push("/pro?tab=hima" as never) }
          : !linked && !session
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
            <Avatar name="H" size={38} of="male" id={coachFace?.id ?? null} uri={coachFace?.uri ?? null} />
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
