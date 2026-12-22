import * as Notifications from "expo-notifications";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { fullDayMessage, fullRun } from "../data/dayCount";
import { notificationsAllowed } from "../data/supplements";
import { supabase } from "../lib/supabase";
import { useApp } from "../state/app";
import { useData } from "../state/data";
import { useTodayRing } from "../state/todayRing";

// A full day (owner, Dec 22). When today's Home ring reaches 100%:
//  * Hima's clients get a chat message from Hima, in their language, a different one every time (the `cheer`
//    function picks it on the server and sends it as Hima, so it also arrives as a push). "Almost" counts too:
//    90% or more once it is 9 PM, when the day is nearly over.
//  * people coaching themselves get a phone notification, counting the full days in a row.
// Once a day at most. Nothing for the coach, nor while looking around.

const ALMOST = 0.9;
const LATE_HOUR = 21;

export function DayDone() {
  const { onboarded, isCoach, lang, sex, reminders, fullDays, dayDoneSent, fullK, set, ramadan } = useApp();
  const { access, preview } = useData();
  const { today: pct, todayYmd, workoutPart, mealsPart, waterPart, parts } = useTodayRing();
  // the time of day matters for "almost": look again every few minutes and when the app comes back
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 5 * 60_000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && setTick((x) => x + 1));
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);

  const full = parts.length > 0 && pct >= 0.999;
  // remember full days (for the count)
  useEffect(() => {
    if (!onboarded || isCoach || preview || !full || (fullDays ?? []).includes(todayYmd)) return;
    set({ fullDays: [...(fullDays ?? []), todayYmd].slice(-60) });
  }, [full, todayYmd, onboarded, isCoach, preview, fullDays, set]);

  // one try at a time (the effect runs again on every change of the ring)
  const busy = useRef(false);
  useEffect(() => {
    if (Platform.OS === "web" || !onboarded || isCoach || preview || busy.current || dayDoneSent === todayYmd) return;
    if (!parts.length) return;
    // "almost" counts only late in the day (in Ramadan the day runs later: 11 PM)
    const late = new Date().getHours() >= (ramadan ? 23 : LATE_HOUR);
    const almost = pct >= ALMOST && late;
    if (access === "hima") {
      if (!full && !almost) return;
      const missing = [
        workoutPart != null && workoutPart < 0.999 ? "workout" : null,
        mealsPart != null && mealsPart < 0.999 ? "meals" : null,
        waterPart != null && waterPart < 0.999 ? "water" : null,
      ].filter(Boolean);
      busy.current = true;
      supabase.functions
        .invoke("cheer", {
          body: { pct: Math.round(pct * 100), lang, sex, missing, day: todayYmd, tz: new Date().getTimezoneOffset() },
        })
        .then(({ data, error }) => {
          // sent, or already sent today: done for today. Anything else: tried again later.
          if (!error && (data?.ok || data?.already)) set({ dayDoneSent: todayYmd });
        })
        .catch(() => {})
        .finally(() => (busy.current = false));
      return;
    }
    // on their own: a phone notification at 100%
    if (!full || !(reminders.motivation ?? true)) return;
    busy.current = true;
    (async () => {
      if (!(await notificationsAllowed())) return;
      const run = fullRun([...(fullDays ?? []).filter((d) => d !== todayYmd), todayYmd], new Date());
      const k = fullK ?? 0;
      const msg = fullDayMessage(run, k, lang, sex);
      await Notifications.scheduleNotificationAsync({
        identifier: `full:${todayYmd}`,
        content: { title: msg.title, body: msg.body, data: { url: "/(tabs)" }, sound: true, categoryIdentifier: "word" },
        trigger: null,
      });
      set({ dayDoneSent: todayYmd, fullK: k + 1 });
    })()
      .catch(() => {})
      .finally(() => (busy.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, pct >= ALMOST, tick, todayYmd, access, onboarded, isCoach, preview, dayDoneSent, lang, sex, reminders.motivation]);

  return null;
}
