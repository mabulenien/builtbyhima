import AsyncStorage from "@react-native-async-storage/async-storage";
import { PICKS, validMakeUps } from "../data/makeup";
import * as Notifications from "expo-notifications";
import { sendNotesToWatch } from "../../modules/watch-bridge";
import { router } from "expo-router";
import { onWatchAction } from "../../modules/watch-bridge";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { ymd } from "../data/coach";
import { backMessage, missedMessage } from "../data/dayCount";
import { daySlots, messageText, motivKey, planMotivation } from "../data/motivationPick";
import { ramadanNames } from "../data/sample";
import { arCount } from "../i18n/arCount";
import { loadSupps, notificationsAllowed, onNotificationsAllowed, onSuppsChanged } from "../data/supplements";
import { foodDayStart, useApp } from "../state/app";
import { useData } from "../state/data";

// Local reminders, made on the phone (no server needed): workout, meals, water, rest day and
// the weekly check-in. They follow the plan (each day's workout name), the language and Ramadan mode,
// and are made again every time something they depend on changes. Tapping one opens the right screen.

const PREFIX = "rem:";

// Watch actions (reminder buttons, water and meal taps) carry an id. The ids done are kept on the phone,
// so a copy that comes again (after a crash, or a message that was sent twice) is never counted twice.
const WATCH_DONE_KEY = "bbh:watchActionsDone";
let watchDone: string[] = [];
const watchDoneReady: Promise<void> = Platform.OS === "web"
  ? Promise.resolve()
  : AsyncStorage.getItem(WATCH_DONE_KEY)
      .then((v) => {
        const list = v ? (JSON.parse(v) as unknown) : [];
        if (Array.isArray(list)) watchDone = list.filter((x): x is string => typeof x === "string");
      })
      .catch(() => {});

/** The latest watch action ids done here: sent back to the watch, which stops showing them on top of the phone's numbers. */
export function watchActionAcks(): string[] {
  return watchDone.slice(-30).map((k) => k.split("|")[0]);
}

const at = (d: Date, h: number, m: number) => {
  const x = new Date(d);
  x.setHours(h, m, 0, 0);
  return x;
};

/** Meal times by how many meals there are (normal days / Ramadan). */
function mealTimes(count: number, ramadan: boolean): [number, number][] {
  if (ramadan) {
    // Iftar at 17:00, Suhoor at 03:30, the rest spread evenly between (one time per meal, whatever the count)
    if (count <= 1) return [[17, 0]];
    const first = 17 * 60;
    const last = 27 * 60 + 30; // 03:30 the next morning
    return Array.from({ length: count }, (_, i) => {
      const t = Math.round((first + ((last - first) * i) / (count - 1)) / 15) * 15;
      return [Math.floor(t / 60) % 24, t % 60] as [number, number];
    });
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

/**
 * Which meals get a reminder (by position), so a week of reminders fits iOS's limit:
 * at most 3 a day — breakfast, the middle (lunch) and the last meal; in Ramadan Iftar and Suhoor.
 */
function mainMeals(count: number, ramadan: boolean): Set<number> {
  if (count <= 0) return new Set();
  if (ramadan) return new Set([0, count - 1]);
  if (count <= 3) return new Set(Array.from({ length: count }, (_, i) => i));
  return new Set([0, Math.round((count - 1) / 2), count - 1]);
}

export function Reminders() {
  const {
    reminders,
    lang,
    ramadan,
    ramadanMonth,
    checkinDay,
    coached,
    onboarded,
    waterGoal,
    motiv,
    set,
    workoutDone,
    mealsDone,
    waterMl,
    waterLog,
    goal,
    makeups,
    sex,
  } = useApp();
  const { week, meals, streak, workoutsDone, trainedDates, workoutWaiting, mealsWaiting, missedNow, backRun, backGap } = useData();
  // trained today = any set logged today (the workout does not have to be finished)
  const trainedToday = workoutDone || trainedDates.includes(ymd(new Date()));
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
    const next = planMotivation(motiv ?? { plan: {}, used: [] }, days, lang, ramadan, coached, goal);
    if (next) set({ motiv: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded, lang, ramadan, coached, goal, checkinDay, missed, week.length, new Date().toDateString()]);
  const motivSig = Object.keys(motiv?.plan ?? {}).length + ":" + (motiv?.used.length ?? 0);

  // open the screen a reminder points at
  // buttons on the notifications (iPhone and Apple Watch), in the app's language
  useEffect(() => {
    if (Platform.OS === "web") return;
    const L = (en: string, a: string) => (ar ? a : en);
    const fg = { opensAppToForeground: true };
    const bg = { opensAppToForeground: false };
    Notifications.setNotificationCategoryAsync("workout", [
      { identifier: "start", buttonTitle: L("Start workout", "ابدأ التمرين"), options: fg },
    ]).catch(() => {});
    Notifications.setNotificationCategoryAsync("meal", [
      { identifier: "eaten", buttonTitle: L("I ate it ✓", "تناولتها ✓"), options: bg },
    ]).catch(() => {});
    Notifications.setNotificationCategoryAsync("water", [
      { identifier: "w250", buttonTitle: L("+250 ml", "+250 مل"), options: bg },
      { identifier: "w500", buttonTitle: L("+500 ml", "+500 مل"), options: bg },
    ]).catch(() => {});
    Notifications.setNotificationCategoryAsync("rest", [
      { identifier: "next", buttonTitle: L("Next set", "المجموعة التالية"), options: fg },
    ]).catch(() => {});
    for (const cat of ["word", "streak", "restday", "checkin"])
      Notifications.setNotificationCategoryAsync(cat, []).catch(() => {});
  }, [ar]);

  // what a tap or a button on a notification does
  const live = useRef({ waterLog, mealsDone, set, ramadan });
  live.current = { waterLog, mealsDone, set, ramadan };
  useEffect(() => {
    if (Platform.OS === "web") return;
    // the same press can arrive twice (phone + watch, or the cold-start check): do it once
    const done = new Set<string>();
    const act = (key: string, action: string, data: Record<string, unknown>, fromWatch = false, at?: number) => {
      if (done.has(key)) return;
      done.add(key);
      const { waterLog: wl, mealsDone: md, set: st, ramadan: rm } = live.current;
      // pressed on the watch: it counts for the time it was pressed. A press from an earlier food day
      // (delivered late) does not go on today's water or meals.
      const when = typeof at === "number" && at > 0 && at <= Date.now() + 60_000 ? new Date(at) : new Date();
      const stale = when.getTime() < foodDayStart(rm).getTime();
      if (action === "w250" || action === "w500") {
        if (stale) return;
        const ml = action === "w250" ? 250 : 500;
        // a unique id even for two taps in the same millisecond
        let wid = `w${when.getTime()}`;
        while (wl.some((x) => x.id === wid)) wid += "_";
        const nextLog = [...wl, { id: wid, ml, at: `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}` }];
        // kept at once: a second tap before the next render builds on this one instead of overwriting it
        live.current = { ...live.current, waterLog: nextLog };
        st({ waterLog: nextLog });
        return;
      }
      if (action === "eaten" && typeof data.mealId === "string") {
        if (stale) return;
        const nextDone = { ...md, [data.mealId]: true };
        live.current = { ...live.current, mealsDone: nextDone };
        st({ mealsDone: nextDone });
        return;
      }
      if (fromWatch) return; // opening a screen only makes sense on the device that was tapped
      const url = action === "start" ? "/(tabs)/train" : data.url;
      if (typeof url === "string" && url)
        setTimeout(() => router.push(url as never), 300);
    };
    const handle = (r: Notifications.NotificationResponse) =>
      act(`${r.notification.request.identifier}|${r.actionIdentifier}`, r.actionIdentifier, (r.notification.request.content.data ?? {}) as Record<string, unknown>);
    const offWatch = onWatchAction(async (a) => {
      await watchDoneReady;
      const id = `${a.id}|${a.action}`;
      if (watchDone.includes(id)) return;
      watchDone = [...watchDone, id].slice(-200);
      // remembered before it is done: a crash in between loses one tap rather than counting it twice
      await AsyncStorage.setItem(WATCH_DONE_KEY, JSON.stringify(watchDone)).catch(() => {});
      act(id, a.action, { mealId: a.mealId, url: a.url }, true, Number(a.at));
    });
    const last = Notifications.getLastNotificationResponse();
    if (last && Date.now() - (last.notification.date ?? 0) < 10 * 60_000) handle(last);
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => {
      sub.remove();
      offWatch();
    };
  }, []);

  // notification permission: never asked here (Apple: only at a useful moment the person chose).
  // When it becomes allowed (a reminder switched on, the soft prompt, or in Settings), schedule again.
  const [allowed, setAllowed] = useState(false);
  // supplements added, changed or switched off: plan the reminders again
  const [suppSig, setSuppSig] = useState(0);
  useEffect(() => onSuppsChanged(() => setSuppSig((n) => n + 1)), []);
  useEffect(() => {
    if (Platform.OS === "web") return;
    let live = true;
    const check = () => notificationsAllowed().then((ok) => live && setAllowed(ok));
    check();
    const off = onNotificationsAllowed(() => live && setAllowed(true));
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") check();
    });
    return () => {
      live = false;
      off();
      sub.remove();
    };
  }, []);

  const dayKey = week.map((d) => `${d.id}:${d.rest ? 1 : 0}:${d.en}`).join("|");
  const mealKey = meals.meals.map((m) => `${m.id}:${m.en}`).join("|");

  useEffect(() => {
    if (Platform.OS === "web" || !onboarded) return;
    let cancelled = false;
    (async () => {
      const supps = await loadSupps();
      const suppsOn = supps?.reminders !== false && (supps?.items ?? []).some((x) => x.times.length > 0);
      const anyOn =
        suppsOn ||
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
          // also the old daily supplement reminders ('supp:'): they are planned here now
          .filter((x) => x.identifier.startsWith(PREFIX) || x.identifier.startsWith("supp:"))
          .map((x) =>
            Notifications.cancelScheduledNotificationAsync(x.identifier).catch(
              () => {},
            ),
          ),
      );
      if (!anyOn || cancelled) {
        if (!cancelled) sendNotesToWatch(lang, []);
        return;
      }
      // not allowed yet: skip quietly (no system prompt from here)
      if (!allowed || !(await notificationsAllowed()) || cancelled) {
        if (!cancelled) sendNotesToWatch(lang, []);
        return;
      }

      const now = new Date();
      const jobs: {
        id: string;
        title: string;
        body: string;
        date: Date;
        url: string;
        cat: string;
        mealId?: string;
      }[] = [];
      // counted mornings (owner, Dec 22): while training is missed, each morning counts the missed days and gives one
      // step back; the morning after a training day that ended a break counts the days back. Worked out ahead for the
      // next 7 days as if nothing more is trained (a training day plans them all again). It takes the place of
      // that morning's "word", so the person gets one message, not two.
      const counted: ({ title: string; body: string; url: string } | null)[] = Array(7).fill(null);
      if (reminders.workout && !workoutWaiting && missedNow != null) {
        const turn = workoutsDone; // a different variant on every break
        let m = trainedToday ? 0 : missedNow;
        let k = 0; // the plan slot of day i (the plan waits on a missed training day, moves on over rest days)
        let grew = !trainedToday && missedNow > 0 && !week[0]?.rest;
        for (let i = 0; i < 7 && i < week.length; i++) {
          if (i > 0) {
            const slot = week[k % week.length];
            if (i === 1 && trainedToday) {
              k++;
              grew = false;
              const b = backMessage(backRun, backGap, lang, sex);
              if (b) counted[i] = { ...b, url: "/(tabs)/train" };
            } else if (slot?.rest) {
              k++;
              grew = false;
            } else {
              m++;
              grew = true;
            }
          }
          if (grew && m > 0) {
            const msg = missedMessage(m, lang, sex, coached, turn);
            if (msg) counted[i] = { ...msg, url: coached && (m === 4 || m === 7) && turn % 2 === 1 ? "/(tabs)/coach" : "/(tabs)/train" };
          }
        }
      }
      // meals and water follow the food day (noon to noon in Ramadan), so day 0 is the day being ticked now
      const foodStart = foodDayStart(ramadan, now);
      // the next 7 days, one by one, so each reminder can name that day's workout
      for (let i = 0; i < 7; i++) {
        const day = new Date(now);
        day.setDate(now.getDate() + i);
        const fday = new Date(foodStart);
        fday.setDate(foodStart.getDate() + i);
        const plan = week[i];
        if (!plan) continue;
        const name = ar ? plan.ar : plan.en;
        const word = messageText(motiv?.plan[motivKey(lang, day)], lang);
        const cnt = counted[i];
        if (cnt) {
          jobs.push({
            id: `${PREFIX}count:${i}`,
            title: cnt.title,
            body: cnt.body,
            date: at(day, ramadan ? 14 : 8, 0),
            url: cnt.url, cat: "word",
          });
        } else if ((reminders.motivation ?? true) && word) {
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
            url: "/(tabs)", cat: "word",
          });
        }
        // the day's other moments from Hima: midday food, before training, the evening craving hour, before sleep
        if (reminders.motivation ?? true) {
          const info = { date: day, rest: !!plan.rest, checkin: false, missed: false };
          for (const [slot, h, mi] of daySlots(info, ramadan, coached, goal)) {
            // already trained today: no "time to train" push
            if (i === 0 && slot === 2 && trainedToday && !ramadan) continue;
            const w2 = messageText(motiv?.plan[motivKey(lang, day, slot)], lang);
            if (!w2) continue;
            jobs.push({
              id: `${PREFIX}motiv:${i}:${slot}`,
              title: coached ? (ar ? "هيما 🧡" : "Hima 🧡") : ar ? "تذكير 🧡" : "Reminder 🧡",
              body: w2,
              date: at(day, h, mi),
              url: "/(tabs)", cat: "word",
            });
          }
        }
        // streak saver: tonight only, when today's training isn't logged yet (made again when it is)
        if (i === 0 && reminders.workout && !workoutWaiting && !plan.rest && !trainedToday && streak >= 2) {
          jobs.push({
            id: `${PREFIX}streak`,
            title: ar
              ? `${arCount(streak, { one: "يوم واحد", two: "يومان متتاليان", few: "{n} أيام متتالية", many: "{n} يومًا متتاليًا", hundred: "{n} يوم متتالٍ" })} 🔥`
              : `${streak} days in a row 🔥`,
            body: ar
              ? "لا تُضِعها الليلة. عشرون دقيقة تكفي للحفاظ عليها."
              : "Don't hand it back tonight. Twenty minutes keeps it alive.",
            date: at(day, ramadan ? 22 : 20, 30),
            url: "/(tabs)/train", cat: "streak",
          });
        }
        // today's reminder is skipped once any set is logged today
        if (reminders.workout && !workoutWaiting && !plan.rest && !(i === 0 && trainedToday)) {
          const [h, m] = ramadan ? [16, 0] : [18, 0];
          const first = plan.exercises[0];
          jobs.push({
            id: `${PREFIX}workout:${i}`,
            title: ar ? `${name} · اليوم 💪` : `${name} · today 💪`,
            body: ar
              ? `${arCount(plan.exercises.length, { one: "تمرين واحد", two: "تمرينان", few: "{n} تمارين", many: "{n} تمرينًا" })} · حوالي ${arCount(plan.minutes, { one: "دقيقة واحدة", two: "دقيقتين", few: "{n} دقائق", many: "{n} دقيقة" })}. سخّن جيداً وابدأ بـ${first ? first.ar : "التمرين الأول"}.`
              : `${plan.exercises.length} exercises · about ${plan.minutes} min. Warm up, then start with ${first ? first.en : "your first move"}.`,
            date: at(day, h, m),
            url: "/(tabs)/train", cat: "workout",
          });
        }
        if (reminders.rest && !workoutWaiting && plan.rest) {
          jobs.push({
            id: `${PREFIX}rest:${i}`,
            title: ar ? "يوم راحة 🌙" : "Rest day 🌙",
            body: ar
              ? "العضلات تُبنى وقت الراحة. مشي 20 دقيقة، ماءك، وبروتينك كامل. هذه مهمة اليوم."
              : "Muscles are built while you rest. A 20-minute walk, your water and your protein. That's today's job.",
            date: at(day, 10, 0),
            url: "/(tabs)", cat: "restday",
          });
        }
        if (reminders.meals && !mealsWaiting) {
          const count = meals.meals.length;
          const times = mealTimes(count, ramadan);
          const names = ramadan ? ramadanNames(count, ar, ramadanMonth) : null;
          const main = mainMeals(count, ramadan);
          const wd = (fday.getDay() + 1) % 7; // 0 = Saturday
          meals.meals.slice(0, times.length).forEach((meal, mi) => {
            if (!main.has(mi)) return; // reminders for the main meals only (snacks don't need one)
            if (i === 0 && mealsDone[meal.id]) return; // already eaten today
            const dish = meal.options?.find((o) => o.days.includes(wd)) ?? meal;
            const [h, m] = times[mi];
            const date = at(fday, h, m);
            if (ramadan && h < 12) date.setDate(date.getDate() + 1); // after midnight belongs to that night
            const label = names ? names[mi] : ar ? `الوجبة ${mi + 1}` : `Meal ${mi + 1}`;
            jobs.push({
              id: `${PREFIX}meal:${i}:${mi}`,
              title: ar ? `${label} · ${dish.ar} 🍽️` : `${label} · ${dish.en} 🍽️`,
              body: ar
                ? `${dish.kcal} سعرة · ${dish.protein} جم بروتين. ضع علامة عليها بعد الانتهاء.`
                : `${dish.kcal} kcal · ${dish.protein} g protein. Tick it off when you're done.`,
              date,
              url: "/(tabs)/food", cat: "meal", mealId: meal.id,
            });
          });
        }
        if (reminders.water && !(i === 0 && waterMl >= waterGoal)) {
          // two a day is enough; none left today once the goal is reached
          const hours = ramadan ? [20, 1] : [11, 17];
          const goal = (waterGoal / 1000).toFixed(1);
          const lines = ramadan
            ? ar
              ? [`بين الإفطار والسحور: اشرب كوبًا كل ساعة. هدفك ${goal} لتر.`, `قبل السحور: أكمل ${goal} لتر قبل الإمساك.`]
              : [`Between Iftar and Suhoor: a glass every hour. Goal: ${goal} L.`, `Before Suhoor: finish your ${goal} L before the fast starts.`]
            : ar
              ? [`هل شربت ما يكفي حتى الآن؟ هدفك اليوم ${goal} لتر.`, `المرحلة الأخيرة. أكمل ${goal} لتر.`]
              : [`Had enough water so far? Goal today: ${goal} L.`, `Last stretch. Finish your ${goal} L.`];
          hours.forEach((h, wi) => {
            const date = at(fday, h, 0);
            if (ramadan && h < 12) date.setDate(date.getDate() + 1);
            jobs.push({
              id: `${PREFIX}water:${i}:${wi}`,
              title: ar ? "وقت الماء 💧" : "Water break 💧",
              body: lines[Math.min(wi, lines.length - 1)],
              date,
              url: "/water", cat: "water",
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
              ? "سجّل وزنك قبل الفطور، ثم التقط 3 صور. هيما يراجع تقدّمك اليوم."
              : "Weigh in before breakfast, then 3 photos. Hima reviews your progress today.",
            date: at(day, 9, 0),
            url: "/checkin", cat: "checkin",
          });
        }
      }

      // "Make it up": a morning reminder on the day of each make-up still to do
      for (const mu of validMakeUps(makeups)) {
        if (mu.done) continue;
        const p = PICKS[mu.pick];
        jobs.push({
          id: `${PREFIX}makeup:${mu.id}`,
          title: ar ? "رجّعها اليوم" : "Make it up today",
          body: `${p.today[lang]}. ${p.todayD[lang]}`,
          date: at(new Date(`${mu.day}T12:00:00`), ramadan ? 14 : 8, 30),
          url: "/(tabs)",
          cat: "makeup",
        });
      }

      // supplements: each time of each one, today and tomorrow (planned again every time the app opens)
      if (suppsOn)
        for (const it of supps?.items ?? [])
          for (const t of it.times) {
            const [h, mi] = t.split(":").map(Number);
            for (let i = 0; i < 2; i++) {
              const day = new Date(now);
              day.setDate(now.getDate() + i);
              const name = ar ? (it.ar ?? it.name) : it.name;
              const dose = ar ? (it.doseAr ?? it.dose) : it.dose;
              jobs.push({
                id: `${PREFIX}supp:${it.id}:${t}:${i}`,
                title: ar ? "موعد المكمّل" : "Supplement time",
                body: `${name}: ${dose}` + (it.withFood ? (ar ? " مع وجبة" : " with a meal") : ""),
                date: at(day, h, mi),
                url: "/supplements",
                cat: "supp",
              });
            }
          }

      // iOS keeps at most 64 scheduled reminders: the weekly check-in always, then the soonest first
      const ahead = jobs
        .filter((j) => j.date.getTime() > Date.now() + 60_000)
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      const soon = [...ahead.filter((j) => j.cat === "checkin"), ...ahead.filter((j) => j.cat !== "checkin")].slice(0, 56);
      for (const j of soon) {
        if (cancelled) return;
        await Notifications.scheduleNotificationAsync({
          identifier: j.id,
          content: {
            title: j.title,
            body: j.body,
            data: { url: j.url, mealId: j.mealId ?? null },
            sound: true,
            categoryIdentifier: j.cat,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: j.date,
          },
        }).catch(() => {});
      }
      // the watch rings the same reminders itself, with the same ids (so they show on the watch also
      // while the phone is in use; when both ring, the system shows one)
      if (!cancelled)
        sendNotesToWatch(
          lang,
          soon.map((j) => ({ id: j.id, title: j.title, body: j.body, at: j.date.getTime(), cat: j.cat, url: j.url, mealId: j.mealId ?? null })),
        );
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
    trainedToday,
    Object.keys(mealsDone).filter((k) => mealsDone[k]).join(","),
    waterMl >= waterGoal,
    streak,
    missedNow,
    backRun,
    backGap,
    workoutsDone,
    sex,
    lang,
    ramadan,
    checkinDay,
    coached,
    goal,
    onboarded,
    waterGoal,
    dayKey,
    mealKey,
    allowed,
    workoutWaiting,
    mealsWaiting,
    suppSig,
    (makeups ?? []).map((m) => `${m.id}:${m.done ? 1 : 0}`).join(","),
  ]);

  return null;
}
