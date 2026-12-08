import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { messageText, motivKey, planMotivation } from "../data/motivationPick";
import { askNotifications } from "../data/supplements";
import { useApp } from "../state/app";
import { useData } from "../state/data";

// Local reminders, made on the phone (no server needed): workout, meals, water, rest day and
// the weekly check-in. They follow the plan (each day's workout name), the language and Ramadan mode,
// and are made again every time something they depend on changes. Tapping one opens the right screen.

const PREFIX = "rem:";

const at = (d: Date, h: number, m: number) => {
  const x = new Date(d);
  x.setHours(h, m, 0, 0);
  return x;
};

/** Meal times by how many meals there are (normal days / Ramadan). */
function mealTimes(count: number, ramadan: boolean): [number, number][] {
  if (ramadan) {
    const r: Record<number, [number, number][]> = {
      2: [
        [17, 0],
        [3, 30],
      ],
      3: [
        [17, 0],
        [21, 30],
        [3, 30],
      ],
      4: [
        [17, 0],
        [21, 30],
        [0, 30],
        [3, 30],
      ],
    };
    return r[Math.max(2, Math.min(4, count))];
  }
  const all: Record<number, [number, number][]> = {
    1: [[13, 0]],
    2: [
      [10, 0],
      [19, 0],
    ],
    3: [
      [9, 0],
      [14, 0],
      [20, 0],
    ],
    4: [
      [9, 0],
      [13, 30],
      [17, 30],
      [21, 0],
    ],
    5: [
      [8, 30],
      [11, 30],
      [14, 30],
      [17, 30],
      [21, 0],
    ],
    6: [
      [8, 0],
      [10, 30],
      [13, 0],
      [15, 30],
      [18, 30],
      [21, 30],
    ],
  };
  return all[Math.max(1, Math.min(6, count))];
}

export function Reminders() {
  const {
    reminders,
    lang,
    ramadan,
    checkinDay,
    coached,
    onboarded,
    waterGoal,
    motiv,
    set,
    workoutDone,
    mealsDone,
    waterMl,
  } = useApp();
  const { week, meals, streak, workoutsDone } = useData();
  const ar = lang === "ar";
  const missed = streak === 0 && workoutsDone > 0;

  // plan the daily "A word from Hima" for the next 7 days (also on the web, for the Home card)
  useEffect(() => {
    if (!onboarded) return;
    const now = new Date();
    const days = week.slice(0, 7).map((plan, i) => {
      const date = new Date(now);
      date.setDate(now.getDate() + i);
      return {
        date,
        rest: !!plan.rest,
        checkin: (date.getDay() + 1) % 7 === checkinDay,
        missed: i === 0 && missed,
      };
    });
    const next = planMotivation(motiv ?? { plan: {}, used: [] }, days, lang, ramadan, coached);
    if (next) set({ motiv: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded, lang, ramadan, coached, checkinDay, missed, week.length, new Date().toDateString()]);
  const motivSig = Object.keys(motiv?.plan ?? {}).length + ":" + (motiv?.used.length ?? 0);

  // open the screen a reminder points at
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === "string")
        setTimeout(() => router.push(url as never), 300);
    });
    return () => sub.remove();
  }, []);

  const dayKey = week.map((d) => `${d.id}:${d.rest ? 1 : 0}:${d.en}`).join("|");
  const mealKey = meals.meals.map((m) => `${m.id}:${m.en}`).join("|");

  useEffect(() => {
    if (Platform.OS === "web" || !onboarded) return;
    let cancelled = false;
    (async () => {
      const anyOn =
        reminders.meals ||
        reminders.workout ||
        reminders.water ||
        reminders.rest ||
        (reminders.checkin ?? true) ||
        (reminders.motivation ?? true);
      const all = await Notifications.getAllScheduledNotificationsAsync().catch(
        () => [],
      );
      await Promise.all(
        all
          .filter((x) => x.identifier.startsWith(PREFIX))
          .map((x) =>
            Notifications.cancelScheduledNotificationAsync(x.identifier).catch(
              () => {},
            ),
          ),
      );
      if (!anyOn || cancelled) return;
      if (!(await askNotifications()) || cancelled) return;

      const now = new Date();
      const jobs: {
        id: string;
        title: string;
        body: string;
        date: Date;
        url: string;
      }[] = [];
      // the next 7 days, one by one, so each reminder can name that day's workout
      for (let i = 0; i < 7; i++) {
        const day = new Date(now);
        day.setDate(now.getDate() + i);
        const plan = week[i];
        if (!plan) continue;
        const name = ar ? plan.ar : plan.en;
        const word = messageText(motiv?.plan[motivKey(lang, day)], lang);
        if ((reminders.motivation ?? true) && word) {
          jobs.push({
            id: `${PREFIX}motiv:${i}`,
            title: coached
              ? ar
                ? "كلمة من هيما 🧡"
                : "A word from Hima 🧡"
              : ar
                ? "كلمة اليوم 🧡"
                : "Today's word 🧡",
            body: word,
            date: at(day, ramadan ? 14 : 8, 0),
            url: "/(tabs)",
          });
        }
        // streak saver: tonight only, when today's training isn't logged yet (made again when it is)
        if (i === 0 && reminders.workout && !plan.rest && !workoutDone && streak >= 2) {
          jobs.push({
            id: `${PREFIX}streak`,
            title: ar ? `${streak} ${streak <= 10 ? "أيام" : "يومًا"} متتالية 🔥` : `${streak} days in a row 🔥`,
            body: ar
              ? "لا تُضِعها الليلة. عشرون دقيقة تكفي للحفاظ عليها."
              : "Don't hand it back tonight. Twenty minutes keeps it alive.",
            date: at(day, ramadan ? 22 : 20, 30),
            url: "/(tabs)/train",
          });
        }
        // today's reminder is skipped once the workout is done
        if (reminders.workout && !plan.rest && !(i === 0 && workoutDone)) {
          const [h, m] = ramadan ? [16, 0] : [18, 0];
          const first = plan.exercises[0];
          jobs.push({
            id: `${PREFIX}workout:${i}`,
            title: ar ? `${name} · اليوم 💪` : `${name} · today 💪`,
            body: ar
              ? `${plan.exercises.length} تمارين · حوالي ${plan.minutes} دقيقة. سخّن جيداً وابدأ بـ${first ? first.ar : "التمرين الأول"}.`
              : `${plan.exercises.length} exercises · about ${plan.minutes} min. Warm up, then start with ${first ? first.en : "your first move"}.`,
            date: at(day, h, m),
            url: "/(tabs)/train",
          });
        }
        if (reminders.rest && plan.rest) {
          jobs.push({
            id: `${PREFIX}rest:${i}`,
            title: ar ? "يوم راحة 🌙" : "Rest day 🌙",
            body: ar
              ? "العضلات تُبنى وقت الراحة. مشي 20 دقيقة، ماءك، وبروتينك كامل. هذه مهمة اليوم."
              : "Muscles are built while you rest. A 20-minute walk, your water and your protein. That's today's job.",
            date: at(day, 10, 0),
            url: "/(tabs)",
          });
        }
        if (reminders.meals) {
          const times = mealTimes(meals.meals.length, ramadan);
          const wd = (day.getDay() + 1) % 7; // 0 = Saturday
          meals.meals.slice(0, times.length).forEach((meal, mi) => {
            if (i === 0 && mealsDone[meal.id]) return; // already eaten today
            const dish = meal.options?.find((o) => o.days.includes(wd)) ?? meal;
            const [h, m] = times[mi];
            const date = at(day, h, m);
            if (ramadan && h < 12) date.setDate(date.getDate() + 1); // after midnight belongs to that night
            const label = ramadan
              ? mi === 0
                ? ar
                  ? "الإفطار"
                  : "Iftar"
                : mi === times.length - 1
                  ? ar
                    ? "السحور"
                    : "Suhoor"
                  : ar
                    ? `الوجبة ${mi + 1}`
                    : `Meal ${mi + 1}`
              : ar
                ? `الوجبة ${mi + 1}`
                : `Meal ${mi + 1}`;
            jobs.push({
              id: `${PREFIX}meal:${i}:${mi}`,
              title: ar ? `${label} · ${dish.ar} 🍽️` : `${label} · ${dish.en} 🍽️`,
              body: ar
                ? `${dish.kcal} سعرة · ${dish.protein} جم بروتين. ضع علامة عليها بعد الانتهاء.`
                : `${dish.kcal} kcal · ${dish.protein} g protein. Tick it off when you're done.`,
              date,
              url: "/(tabs)/food",
            });
          });
        }
        if (reminders.water && !(i === 0 && waterMl >= waterGoal)) {
          // three a day is enough; none left today once the goal is reached
          const hours = ramadan ? [19, 22, 1] : [10, 14, 18];
          const goal = (waterGoal / 1000).toFixed(1);
          const lines = ar
            ? [
                `ابدأ يومك بكوب كامل. هدفك ${goal} لتر.`,
                "منتصف اليوم. هل قطعت نصف الطريق إلى هدفك؟",
                `المرحلة الأخيرة. أكمل ${goal} لتر.`,
              ]
            : [
                `Start the day with a full glass. Goal today: ${goal} L.`,
                "Halfway through the day. Halfway to your goal?",
                `Last stretch. Finish your ${goal} L.`,
              ];
          hours.forEach((h, wi) => {
            const date = at(day, h, 0);
            if (ramadan && h < 12) date.setDate(date.getDate() + 1);
            jobs.push({
              id: `${PREFIX}water:${i}:${wi}`,
              title: ar ? "وقت الماء 💧" : "Water break 💧",
              body: lines[Math.min(wi, lines.length - 1)],
              date,
              url: "/water",
            });
          });
        }
        // weekly check-in (0 = Saturday … 6 = Friday)
        if (
          (reminders.checkin ?? true) &&
          coached &&
          (day.getDay() + 1) % 7 === checkinDay
        ) {
          jobs.push({
            id: `${PREFIX}checkin:${i}`,
            title: ar ? "يوم المتابعة 📸" : "Check-in day 📸",
            body: ar
              ? "سجّل وزنك قبل الإفطار، ثم التقط 3 صور. هيما يراجع تقدّمك اليوم."
              : "Weigh in before breakfast, then 3 photos. Hima reviews your progress today.",
            date: at(day, 9, 0),
            url: "/checkin",
          });
        }
      }

      // iOS keeps at most 64 scheduled reminders: the soonest first
      const soon = jobs
        .filter((j) => j.date.getTime() > Date.now() + 60_000)
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .slice(0, 56);
      for (const j of soon) {
        if (cancelled) return;
        await Notifications.scheduleNotificationAsync({
          identifier: j.id,
          content: {
            title: j.title,
            body: j.body,
            data: { url: j.url },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: j.date,
          },
        }).catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    reminders.meals,
    reminders.workout,
    reminders.water,
    reminders.rest,
    reminders.checkin,
    reminders.motivation,
    motivSig,
    workoutDone,
    Object.keys(mealsDone).filter((k) => mealsDone[k]).join(","),
    waterMl >= waterGoal,
    streak,
    lang,
    ramadan,
    checkinDay,
    coached,
    onboarded,
    waterGoal,
    dayKey,
    mealKey,
  ]);

  return null;
}
