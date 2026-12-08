// The coach's side of the data: the list of clients for the dashboard, one client's
// details, and the things the coach can change (package, notes, check-in review, plans).
// Also the chat, which the client's screen and the coach's screen both use.
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { AppState, Platform } from "react-native";

import {
  ChatMsg,
  ClientDetail,
  ClientRow,
  CoachCheckin,
  demoDetail,
  demoRows,
  demoThread,
  renewStart,
  ymd,
} from "../data/coach";
import { demoPayments, Payment } from "../data/money";
import type { PlanDay } from "../data/plan";
import type { Meal } from "../data/sample";
import { supabase } from "../lib/supabase";
import { useApp } from "./app";
import { useData, type MealPlan } from "./data";

type Ctx = {
  /** this login is the coach */
  isCoach: boolean;
  /** sample clients are showing instead of real ones */
  demo: boolean;
  rows: ClientRow[];
  /** every payment, newest first (money tracker) */
  payments: Payment[];
  /** every client's weigh-ins, oldest first (progress board) */
  weights: Record<string, WeighIn[]>;
  /** the first load has finished */
  loaded: boolean;
  refresh: () => Promise<void>;
  client: (id: string) => ClientRow | undefined;
  loadClient: (id: string) => Promise<ClientDetail | null>;
  /** save the coach's reply (may be empty) and mark the check-in as reviewed */
  review: (
    clientId: string,
    checkinId: string,
    reply: string,
    asMessage: string,
  ) => Promise<boolean>;
  savePackage: (
    clientId: string,
    p: { name: string; weeks: number; start: string },
  ) => Promise<boolean>;
  saveNotes: (clientId: string, body: string) => Promise<boolean>;
  saveWorkout: (clientId: string, days: PlanDay[]) => Promise<string | null>;
  saveMeals: (clientId: string, plan: MealPlan) => Promise<string | null>;
  /** record a payment; with `renew` the client's package starts again on the payment day */
  addPayment: (
    p: Omit<Payment, "id" | "created_at">,
    renew: boolean,
  ) => Promise<boolean>;
  /** with `renew` a payment marked paid also starts the client's next package */
  setPaymentStatus: (
    id: string,
    status: Payment["status"],
    renew?: boolean,
  ) => Promise<boolean>;
  deletePayment: (id: string) => Promise<boolean>;
  /** the conversation was opened: its unread count is now 0 */
  seen: (clientId: string) => void;
  /** a message was sent or received in a conversation */
  touched: (clientId: string, m: ChatMsg) => void;
};

export type WeighIn = {
  date: string;
  kg: number;
  bf: number | null;
  waist: number | null;
};

const CoachContext = createContext<Ctx | null>(null);

const sortPays = (list: Payment[]) =>
  [...list].sort(
    (a, b) =>
      b.paid_on.localeCompare(a.paid_on) ||
      b.created_at.localeCompare(a.created_at),
  );

const num = (v: unknown) => (v == null ? null : Number(v));
const cleanRow = (r: Record<string, unknown>): ClientRow =>
  ({
    ...r,
    full_name: String(r.full_name ?? ""),
    height_cm: num(r.height_cm),
    start_weight_kg: num(r.start_weight_kg),
    goal_weight_kg: num(r.goal_weight_kg),
    last_weight: num(r.last_weight),
    last_body_fat: num(r.last_body_fat),
    checkins: Number(r.checkins ?? 0),
    to_review: Number(r.to_review ?? 0),
    trained_7d: Number(r.trained_7d ?? 0),
    planned_days: num(r.planned_days),
    unread: Number(r.unread ?? 0),
  }) as ClientRow;

/** What the coach is editing in a plan builder right now (set just before the builder opens). */
export const editTarget: {
  current: null | {
    row: ClientRow;
    days: PlanDay[] | null;
    meals: MealPlan | null;
  };
} = { current: null };

export function CoachProvider({ children }: { children: React.ReactNode }) {
  const app = useApp();
  const { session, profile } = useData();
  const uid = session?.user.id ?? null;
  const isCoach = profile?.role === "coach";
  // sample clients: switched on by the coach, or the only thing there is without a login (previews)
  const demo = app.coachDemo;
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [weights, setWeights] = useState<Record<string, WeighIn[]>>({});
  const demoStore = useRef<{
    rows: ClientRow[];
    detail: Record<string, ClientDetail>;
    payments: Payment[];
  } | null>(null);

  const refresh = useCallback(async () => {
    if (demo) {
      if (!demoStore.current) {
        const r = demoRows(app.lang);
        demoStore.current = {
          rows: r,
          detail: {},
          payments: sortPays(demoPayments(r)),
        };
      }
      const store = demoStore.current;
      setRows(store.rows);
      setPayments(store.payments);
      const w: Record<string, WeighIn[]> = {};
      for (const r of store.rows)
        w[r.id] = (store.detail[r.id] ??= demoDetail(r)).checkins.map((x) => ({
          date: x.checkin_date,
          kg: x.weight_kg,
          bf: x.body_fat_pct,
          waist: x.waist_cm,
        }));
      setWeights(w);
      setLoaded(true);
      return;
    }
    if (!uid || !isCoach) {
      setRows([]);
      setPayments([]);
      setWeights({});
      return;
    }
    const [o, p, w] = await Promise.all([
      supabase.rpc("coach_overview"),
      supabase
        .from("payments")
        .select(
          "id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note, created_at",
        )
        .order("paid_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(2000),
      supabase.rpc("coach_weights"),
    ]);
    if (o.error) return; // offline: keep what we have
    setRows(((o.data ?? []) as Record<string, unknown>[]).map(cleanRow));
    if (!p.error)
      setPayments(
        ((p.data ?? []) as Payment[]).map((x) => ({
          ...x,
          amount: Number(x.amount),
        })),
      );
    if (!w.error) {
      const map: Record<string, WeighIn[]> = {};
      for (const x of (w.data ?? []) as {
        client_id: string;
        checkin_date: string;
        weight_kg: number;
        body_fat_pct: number | null;
        waist_cm: number | null;
      }[])
        (map[x.client_id] ??= []).push({
          date: x.checkin_date,
          kg: Number(x.weight_kg),
          bf: num(x.body_fat_pct),
          waist: num(x.waist_cm),
        });
      setWeights(map);
    }
    setLoaded(true);
  }, [uid, isCoach, demo, app.lang]);

  useEffect(() => {
    setLoaded(false);
    refresh();
  }, [refresh]);

  // stay fresh: when the app comes back to the front, and when any message arrives
  useEffect(() => {
    if (demo || !uid || !isCoach) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ch = supabase
      .channel("coach-inbox")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          if (timer) clearTimeout(timer);
          timer = setTimeout(refresh, 400);
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "checkins" },
        () => refresh(),
      )
      .subscribe();
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [uid, isCoach, demo, refresh]);

  const patch = useCallback((id: string, p: Partial<ClientRow>) => {
    setRows((all) => {
      const next = all.map((r) => (r.id === id ? { ...r, ...p } : r));
      if (demoStore.current) demoStore.current.rows = next;
      return next;
    });
  }, []);

  const value = useMemo<Ctx>(() => {
    const client = (id: string) => rows.find((r) => r.id === id);

    const loadClient = async (id: string): Promise<ClientDetail | null> => {
      if (demo) {
        const row = client(id);
        if (!row || !demoStore.current) return null;
        return (demoStore.current.detail[id] ??= demoDetail(row));
      }
      const [c, w, m, n] = await Promise.all([
        supabase
          .from("checkins")
          .select(
            "id, checkin_date, weight_kg, waist_cm, neck_cm, hips_cm, body_fat_pct, energy, sleep, hunger, stress, note, photo_front, photo_side, photo_back, coach_reply, reviewed_at",
          )
          .eq("client_id", id)
          .order("checkin_date")
          .order("created_at"),
        supabase
          .from("workout_plans")
          .select("days")
          .eq("client_id", id)
          .eq("is_active", true)
          .maybeSingle(),
        supabase
          .from("nutrition_plans")
          .select("kcal, protein_g, carbs_g, fat_g, water_ml, meals")
          .eq("client_id", id)
          .eq("is_active", true)
          .maybeSingle(),
        supabase
          .from("coach_notes")
          .select("body")
          .eq("client_id", id)
          .maybeSingle(),
      ]);
      if (c.error) return null;
      return {
        checkins: ((c.data ?? []) as CoachCheckin[]).map((x) => ({
          ...x,
          weight_kg: Number(x.weight_kg),
          waist_cm: num(x.waist_cm),
          neck_cm: num(x.neck_cm),
          hips_cm: num(x.hips_cm),
          body_fat_pct: num(x.body_fat_pct),
        })),
        workout: Array.isArray(w.data?.days)
          ? { days: w.data.days as PlanDay[] }
          : null,
        meals: m.data
          ? {
              kcal: m.data.kcal,
              protein: m.data.protein_g,
              carbs: m.data.carbs_g,
              fat: m.data.fat_g,
              water: m.data.water_ml,
              meals: (m.data.meals as Meal[]) ?? [],
            }
          : null,
        notes: n.data?.body ?? "",
      };
    };

    const review = async (
      clientId: string,
      checkinId: string,
      reply: string,
      asMessage: string,
    ) => {
      const now = new Date().toISOString();
      const row = client(clientId);
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d)
          d.checkins = d.checkins.map((x) =>
            x.id === checkinId
              ? { ...x, coach_reply: reply || x.coach_reply, reviewed_at: now }
              : x,
          );
      } else {
        const { error } = await supabase
          .from("checkins")
          .update({
            reviewed_at: now,
            ...(reply ? { coach_reply: reply } : {}),
          })
          .eq("id", checkinId);
        if (error) return false;
        // the reply also lands in the chat, where the client will see it
        if (reply)
          await supabase
            .from("messages")
            .insert({ client_id: clientId, body: asMessage })
            .then(
              () => {},
              () => {},
            );
      }
      if (row)
        patch(clientId, {
          to_review: Math.max(0, row.to_review - 1),
          ...(reply
            ? {
                last_message: asMessage,
                last_message_at: now,
                last_from_client: false,
              }
            : {}),
        });
      return true;
    };

    const savePackage = async (
      clientId: string,
      p: { name: string; weeks: number; start: string },
    ) => {
      const body = {
        package_name: p.name,
        package_weeks: p.weeks,
        package_start: p.start,
      };
      if (!demo) {
        const { error } = await supabase
          .from("profiles")
          .update(body)
          .eq("id", clientId);
        if (error) return false;
      }
      patch(clientId, body);
      return true;
    };

    const saveNotes = async (clientId: string, body: string) => {
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d) d.notes = body;
        return true;
      }
      const { error } = await supabase
        .from("coach_notes")
        .upsert({
          client_id: clientId,
          body,
          updated_at: new Date().toISOString(),
        });
      return !error;
    };

    const saveWorkout = async (clientId: string, days: PlanDay[]) => {
      const clean = days.map((d) => ({
        ...d,
        exercises: d.exercises.map(({ last: _l, ...e }) => e),
        abs: d.abs.map(({ last: _l, ...e }) => e),
      }));
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d) d.workout = { days };
      } else {
        const body = { title: "Plan by Hima", days: clean, start_date: ymd(new Date()) };
        const upd = await supabase
          .from("workout_plans")
          .update(body)
          .eq("client_id", clientId)
          .eq("is_active", true)
          .select("id");
        if (upd.error) return "failed";
        if (!upd.data?.length) {
          const ins = await supabase
            .from("workout_plans")
            .insert({ client_id: clientId, ...body });
          if (ins.error) return "failed";
        }
      }
      patch(clientId, { planned_days: days.filter((d) => !d.rest).length });
      return null;
    };

    const saveMeals = async (clientId: string, plan: MealPlan) => {
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d) d.meals = plan;
        return null;
      }
      const body = {
        title: "Meals by Hima",
        kcal: Math.round(plan.kcal),
        protein_g: Math.round(plan.protein),
        carbs_g: Math.round(plan.carbs),
        fat_g: Math.round(plan.fat),
        water_ml: plan.water,
        meals: plan.meals,
      };
      const upd = await supabase
        .from("nutrition_plans")
        .update(body)
        .eq("client_id", clientId)
        .eq("is_active", true)
        .select("id");
      if (upd.error) return "failed";
      if (!upd.data?.length) {
        const ins = await supabase
          .from("nutrition_plans")
          .insert({ client_id: clientId, ...body });
        if (ins.error) return "failed";
      }
      return null;
    };

    const addPayment = async (
      p: Omit<Payment, "id" | "created_at">,
      renew: boolean,
    ) => {
      let saved: Payment;
      if (demo) {
        saved = {
          ...p,
          id: `demo-pay-${Date.now()}`,
          created_at: new Date().toISOString(),
        };
      } else {
        const { data, error } = await supabase
          .from("payments")
          .insert(p)
          .select(
            "id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note, created_at",
          )
          .single();
        if (error || !data) return false;
        saved = { ...(data as Payment), amount: Number(data.amount) };
      }
      const next = sortPays([saved, ...payments]);
      setPayments(next);
      if (demoStore.current) demoStore.current.payments = next;
      const who = client(p.client_id);
      if (renew && p.package_weeks && who)
        await savePackage(p.client_id, {
          name: p.package_name || who.package_name || "Coaching",
          weeks: p.package_weeks,
          start: renewStart(who, p.paid_on),
        });
      return true;
    };

    const setPaymentStatus = async (
      id: string,
      st: Payment["status"],
      renew?: boolean,
    ) => {
      const pay = payments.find((x) => x.id === id);
      if (!demo) {
        const { error } = await supabase
          .from("payments")
          .update({ status: st })
          .eq("id", id);
        if (error) return false;
      }
      const next = payments.map((x) =>
        x.id === id ? { ...x, status: st } : x,
      );
      setPayments(next);
      if (demoStore.current) demoStore.current.payments = next;
      const who = pay ? client(pay.client_id) : undefined;
      if (renew && st === "paid" && pay?.package_weeks && who)
        await savePackage(who.id, {
          name: pay.package_name || who.package_name || "Coaching",
          weeks: pay.package_weeks,
          start: renewStart(who, pay.paid_on),
        });
      return true;
    };

    const deletePayment = async (id: string) => {
      if (!demo) {
        const { error } = await supabase.from("payments").delete().eq("id", id);
        if (error) return false;
      }
      const next = payments.filter((x) => x.id !== id);
      setPayments(next);
      if (demoStore.current) demoStore.current.payments = next;
      return true;
    };

    const seen = (clientId: string) => {
      if (client(clientId)?.unread) patch(clientId, { unread: 0 });
    };
    const touched = (clientId: string, m: ChatMsg) =>
      patch(clientId, {
        last_message: m.body,
        last_message_at: m.created_at,
        last_from_client: m.sender_id === clientId,
      });

    return {
      isCoach,
      demo,
      rows,
      payments,
      weights,
      loaded,
      refresh,
      client,
      loadClient,
      review,
      savePackage,
      saveNotes,
      saveWorkout,
      saveMeals,
      addPayment,
      setPaymentStatus,
      deletePayment,
      seen,
      touched,
    };
  }, [rows, payments, weights, loaded, demo, isCoach, refresh, patch]);

  return (
    <CoachContext.Provider value={value}>{children}</CoachContext.Provider>
  );
}

export function useCoach() {
  const ctx = useContext(CoachContext);
  if (!ctx) throw new Error("useCoach outside CoachProvider");
  return ctx;
}

/**
 * One conversation, live. `clientId` names it (a client's own id on their phone, or the
 * client the coach opened). New messages arrive by themselves while the screen is open.
 */
/** A progress card sent in the chat. */
export type ProgressCard = {
  day: number;
  week: number;
  weight: number;
  change: number;
  streak: number;
  workouts: number;
  sets?: number;
};

const MSG_COLS =
  "id, client_id, sender_id, body, created_at, read_at, kind, audio_path, duration_ms, image_path";

/** The bytes of a recording that is still a file on this phone. */
async function bytesOf(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS !== "web") {
    try {
      return await new File(uri).arrayBuffer();
    } catch {}
  }
  return (await fetch(uri)).arrayBuffer();
}

export function useThread(clientId: string | null) {
  const { session } = useData();
  const coach = useContext(CoachContext);
  const me = session?.user.id ?? null;
  const isDemo = !!clientId && clientId.startsWith("demo-");
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [ready, setReady] = useState(false);
  const seenRef = useRef(coach?.seen);
  seenRef.current = coach?.seen;
  const touchedRef = useRef(coach?.touched);
  touchedRef.current = coach?.touched;
  const demoRow = isDemo && clientId ? coach?.client(clientId) : undefined;
  const demoRowRef = useRef(demoRow);
  demoRowRef.current = demoRow;

  const markRead = useCallback(() => {
    if (!clientId) return;
    if (!isDemo)
      supabase.rpc("mark_read", { p_client: clientId }).then(
        () => {},
        () => {},
      );
    seenRef.current?.(clientId);
  }, [clientId, isDemo]);

  const load = useCallback(async () => {
    if (!clientId) return;
    if (isDemo) {
      setMsgs((cur) =>
        cur.length
          ? cur
          : demoRowRef.current
            ? demoThread(demoRowRef.current)
            : [],
      );
      setReady(true);
      markRead();
      return;
    }
    if (!me) return;
    // the latest 300, shown oldest first
    const { data, error } = await supabase
      .from("messages")
      .select(MSG_COLS)
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) return;
    setMsgs((cur) => [
      ...((data ?? []) as unknown as ChatMsg[]).reverse(),
      ...cur.filter((m) => m.state),
    ]);
    setReady(true);
    markRead();
  }, [clientId, isDemo, me, markRead]);

  useEffect(() => {
    setMsgs([]);
    setReady(false);
    load();
  }, [load]);

  useEffect(() => {
    if (!clientId || isDemo || !me) return;
    const ch = supabase
      .channel(`thread-${clientId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `client_id=eq.${clientId}`,
        },
        (p) => {
          const m = p.new as ChatMsg;
          setMsgs((cur) =>
            cur.some((x) => x.id === m.id)
              ? cur
              : [
                  ...cur.filter(
                    (x) =>
                      !(
                        x.state === "sending" &&
                        x.sender_id === m.sender_id &&
                        x.body === m.body
                      ),
                  ),
                  m,
                ],
          );
          if (m.sender_id !== me) markRead();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `client_id=eq.${clientId}`,
        },
        (p) => {
          const m = p.new as ChatMsg;
          setMsgs((cur) =>
            cur.map((x) => (x.id === m.id ? { ...x, read_at: m.read_at } : x)),
          );
        },
      )
      .subscribe();
    // a phone that was asleep may have missed messages: load again when the app comes back
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => {
      supabase.removeChannel(ch);
      sub.remove();
    };
  }, [clientId, isDemo, me, load, markRead]);

  const send = useCallback(
    async (text: string, retryId?: string) => {
      const body = text.trim();
      if (!body || !clientId) return;
      const tempId = retryId ?? `tmp-${Date.now()}`;
      const temp: ChatMsg = {
        id: tempId,
        client_id: clientId,
        sender_id: isDemo ? "coach" : (me ?? ""),
        body,
        created_at: new Date().toISOString(),
        read_at: null,
        state: "sending",
      };
      setMsgs((cur) => [...cur.filter((m) => m.id !== tempId), temp]);
      if (isDemo) {
        const done = { ...temp, state: undefined };
        setMsgs((cur) => cur.map((m) => (m.id === tempId ? done : m)));
        touchedRef.current?.(clientId, done);
        return;
      }
      const { data, error } = await supabase
        .from("messages")
        .insert({ client_id: clientId, body })
        .select(MSG_COLS)
        .single();
      if (error || !data) {
        setMsgs((cur) =>
          cur.map((m) => (m.id === tempId ? { ...m, state: "failed" } : m)),
        );
        return;
      }
      const saved = data as unknown as ChatMsg;
      setMsgs((cur) =>
        cur.some((m) => m.id === saved.id)
          ? cur.filter((m) => m.id !== tempId)
          : cur.map((m) => (m.id === tempId ? saved : m)),
      );
      touchedRef.current?.(clientId, saved);
    },
    [clientId, isDemo, me],
  );

  /** Send a recording: upload the sound, then the message that points at it. */
  const sendVoice = useCallback(
    async (uri: string, ms: number, retryId?: string) => {
      if (!uri || !clientId) return;
      const body = `[voice] ${Math.floor(Math.round(ms / 1000) / 60)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;
      const tempId = retryId ?? `tmp-${Date.now()}`;
      const temp: ChatMsg = {
        id: tempId,
        client_id: clientId,
        sender_id: isDemo ? "coach" : (me ?? ""),
        body,
        created_at: new Date().toISOString(),
        read_at: null,
        state: "sending",
        kind: "voice",
        duration_ms: ms,
        local_uri: uri,
      };
      setMsgs((cur) => [...cur.filter((m) => m.id !== tempId), temp]);
      if (isDemo) {
        const done = { ...temp, state: undefined };
        setMsgs((cur) => cur.map((m) => (m.id === tempId ? done : m)));
        touchedRef.current?.(clientId, done);
        return;
      }
      const fail = () =>
        setMsgs((cur) =>
          cur.map((m) => (m.id === tempId ? { ...m, state: "failed" } : m)),
        );
      try {
        const web = Platform.OS === "web";
        const path = `${clientId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${web ? "webm" : "m4a"}`;
        const up = await supabase.storage
          .from("voice-notes")
          .upload(path, await bytesOf(uri), {
            contentType: web ? "audio/webm" : "audio/mp4",
          });
        if (up.error) return fail();
        const { data, error } = await supabase
          .from("messages")
          .insert({
            client_id: clientId,
            body,
            kind: "voice",
            audio_path: path,
            duration_ms: Math.round(ms),
          })
          .select(MSG_COLS)
          .single();
        if (error || !data) return fail();
        // keep the copy on this phone, so it plays at once
        const saved = { ...(data as unknown as ChatMsg), local_uri: uri };
        setMsgs((cur) => [
          ...cur.filter((m) => m.id !== tempId && m.id !== saved.id),
          saved,
        ]);
        touchedRef.current?.(clientId, saved);
      } catch {
        fail();
      }
    },
    [clientId, isDemo, me],
  );

  /** Send a photo: upload it (made smaller first), then the message that points at it. */
  const sendPhoto = useCallback(
    async (uri: string, retryId?: string) => {
      if (!uri || !clientId) return;
      const body = "[photo]";
      const tempId = retryId ?? `tmp-${Date.now()}`;
      const temp: ChatMsg = {
        id: tempId,
        client_id: clientId,
        sender_id: isDemo ? "coach" : (me ?? ""),
        body,
        created_at: new Date().toISOString(),
        read_at: null,
        state: "sending",
        kind: "photo",
        local_uri: uri,
      };
      setMsgs((cur) => [...cur.filter((m) => m.id !== tempId), temp]);
      if (isDemo) {
        const done = { ...temp, state: undefined };
        setMsgs((cur) => cur.map((m) => (m.id === tempId ? done : m)));
        touchedRef.current?.(clientId, done);
        return;
      }
      const fail = () =>
        setMsgs((cur) =>
          cur.map((m) => (m.id === tempId ? { ...m, state: "failed" } : m)),
        );
      try {
        let small = uri;
        if (Platform.OS !== "web") {
          try {
            const img = await ImageManipulator.manipulate(uri)
              .resize({ width: 1280 })
              .renderAsync();
            small = (
              await img.saveAsync({ compress: 0.75, format: SaveFormat.JPEG })
            ).uri;
          } catch {
            // send the original
          }
        }
        const path = `${clientId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
        const up = await supabase.storage
          .from("chat-photos")
          .upload(path, await bytesOf(small), { contentType: "image/jpeg" });
        if (up.error) return fail();
        const { data, error } = await supabase
          .from("messages")
          .insert({
            client_id: clientId,
            body,
            kind: "photo",
            image_path: path,
          })
          .select(MSG_COLS)
          .single();
        if (error || !data) return fail();
        const saved = { ...(data as unknown as ChatMsg), local_uri: uri };
        setMsgs((cur) => [
          ...cur.filter((m) => m.id !== tempId && m.id !== saved.id),
          saved,
        ]);
        touchedRef.current?.(clientId, saved);
      } catch {
        fail();
      }
    },
    [clientId, isDemo, me],
  );

  /** Send a progress card: its numbers travel as JSON in the message text. */
  const sendCard = useCallback(
    async (card: ProgressCard, retryId?: string) => {
      if (!clientId) return;
      const body = JSON.stringify(card);
      const tempId = retryId ?? `tmp-${Date.now()}`;
      const temp: ChatMsg = {
        id: tempId,
        client_id: clientId,
        sender_id: isDemo ? "coach" : (me ?? ""),
        body,
        created_at: new Date().toISOString(),
        read_at: null,
        state: "sending",
        kind: "card",
      };
      setMsgs((cur) => [...cur.filter((m) => m.id !== tempId), temp]);
      if (isDemo) {
        const done = { ...temp, state: undefined };
        setMsgs((cur) => cur.map((m) => (m.id === tempId ? done : m)));
        touchedRef.current?.(clientId, done);
        return;
      }
      const { data, error } = await supabase
        .from("messages")
        .insert({ client_id: clientId, body, kind: "card" })
        .select(MSG_COLS)
        .single();
      if (error || !data) {
        setMsgs((cur) =>
          cur.map((m) => (m.id === tempId ? { ...m, state: "failed" } : m)),
        );
        return;
      }
      const saved = data as unknown as ChatMsg;
      setMsgs((cur) => [
        ...cur.filter((m) => m.id !== tempId && m.id !== saved.id),
        saved,
      ]);
      touchedRef.current?.(clientId, saved);
    },
    [clientId, isDemo, me],
  );

  return {
    msgs,
    ready,
    send,
    sendVoice,
    sendPhoto,
    sendCard,
    me: isDemo ? "coach" : me,
  };
}
