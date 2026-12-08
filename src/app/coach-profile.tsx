import { router } from "expo-router";
import React from "react";
import { Image, View } from "react-native";

import { Icon, type IconName } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Screen } from "../components/Screen";
import { Label, Txt } from "../components/Txt";
import { Btn, Card, IconBtn, Rise, Row } from "../components/ui";
import { goBack } from "../data/nav";
import { useApp } from "../state/app";
import { useData } from "../state/data";
import { sc } from "../theme/scale";

// Meet your coach: who Hima is, what coaching includes, packages and a way to message him.
// The bio text and photo can be changed here when the coach sends new ones.
const COACH = {
  name: { en: 'Ibrahim "Hima"', ar: 'إبراهيم "هيما"' },
  title: { en: "Head coach · BuiltByHima", ar: "المدرب الرئيسي · BuiltByHima" },
  bio: {
    en: "I build your training and meals around your body, your schedule and your goal, and I check your progress every week so you never guess what to do next.",
    ar: "أبني تمارينك ووجباتك حسب جسمك ووقتك وهدفك، وأتابع تقدّمك كل أسبوع حتى لا تحتار في خطوتك التالية.",
  },
};

const INCLUDED: { icon: IconName; en: string; ar: string }[] = [
  {
    icon: "train",
    en: "A training plan made for you, with 3D demos of every exercise",
    ar: "خطة تمارين مصمّمة لك مع شرح ثلاثي الأبعاد لكل تمرين",
  },
  {
    icon: "food",
    en: "Your meal plan with swaps and a weekly grocery list",
    ar: "خطة وجبات مع بدائل وقائمة تسوق أسبوعية",
  },
  {
    icon: "scale",
    en: "Weekly check-ins: weight, photos and measurements",
    ar: "متابعة أسبوعية: الوزن والصور والمقاسات",
  },
  {
    icon: "coach",
    en: "Private chat with Hima: messages, voice notes and photos",
    ar: "محادثة خاصة مع هيما: رسائل وملاحظات صوتية وصور",
  },
  {
    icon: "chart",
    en: "Your plan updated as you progress",
    ar: "تحديث خطتك مع تقدّمك",
  },
];

export default function CoachProfile() {
  const { c, lang, coached } = useApp();
  const { profile } = useData();
  const ar = lang === "ar";
  const linked = !!profile?.coach_id;

  return (
    <Screen
      footer={
        <View style={{ paddingHorizontal: sc(18), gap: sc(8) }}>
          {coached && linked ? (
            <Btn
              icon="coach"
              title={ar ? "راسل هيما" : "Message Hima"}
              onPress={goBack}
            />
          ) : (
            <Btn
              glow
              icon="spark"
              title={ar ? "ابدأ مع هيما" : "Train with Hima"}
              onPress={() => router.push("/pro" as never)}
            />
          )}
        </View>
      }
    >
      <Row between>
        <IconBtn
          name="back"
          mirror
          onPress={goBack}
          label={ar ? "رجوع" : "Back"}
        />
        <Logo kind="mark" height={18} />
        <View style={{ width: sc(38) }} />
      </Row>

      <Rise i={0}>
        <View
          style={{ alignItems: "center", gap: sc(10), paddingVertical: sc(8) }}
        >
          <View
            style={{
              width: sc(112),
              height: sc(112),
              borderRadius: sc(56),
              backgroundColor: "#030A0D",
              borderWidth: 2,
              borderColor: c.limeText,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <Image
              source={require("../../assets/brand/face-m.png")}
              style={{ width: sc(104), height: sc(104) }}
              resizeMode="contain"
            />
          </View>
          <View style={{ alignItems: "center", gap: sc(2) }}>
            <Txt v="display" size={26} align="center">
              {COACH.name[lang]}
            </Txt>
            <Txt size={12} muted align="center">
              {COACH.title[lang]}
            </Txt>
          </View>
        </View>
      </Rise>

      <Rise i={1}>
        <Card>
          <Label>{ar ? "عن المدرب" : "ABOUT"}</Label>
          <Txt size={14} style={{ marginTop: sc(6), lineHeight: sc(22) }}>
            {COACH.bio[lang]}
          </Txt>
        </Card>
      </Rise>

      <Rise i={2}>
        <Card>
          <Label>{ar ? "ماذا تحصل" : "WHAT'S INCLUDED"}</Label>
          <View style={{ gap: sc(12), marginTop: sc(10) }}>
            {INCLUDED.map((it) => (
              <Row key={it.en} align="flex-start">
                <View
                  style={{
                    width: sc(34),
                    height: sc(34),
                    borderRadius: sc(12),
                    backgroundColor: c.limeSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name={it.icon} size={sc(17)} color={c.limeText} />
                </View>
                <Txt w={600} size={13} style={{ flex: 1, paddingTop: sc(7) }}>
                  {it[lang]}
                </Txt>
              </Row>
            ))}
          </View>
        </Card>
      </Rise>

      <Rise i={3}>
        <Card highlight onPress={() => router.push("/pro" as never)}>
          <Row>
            <View style={{ flex: 1, gap: sc(2) }}>
              <Txt w={800} size={15}>
                {ar ? "الباقات والأسعار" : "Packages & prices"}
              </Txt>
              <Txt size={12} muted>
                {ar
                  ? "شهر أو 3 أو 6 أشهر من التدريب مع هيما"
                  : "1, 3 or 6 months of coaching with Hima"}
              </Txt>
            </View>
            <Icon name="chev" size={sc(16)} color={c.muted} />
          </Row>
        </Card>
      </Rise>
    </Screen>
  );
}
