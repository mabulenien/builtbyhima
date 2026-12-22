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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File } from "expo-file-system";
import { shrinkPhoto } from "../lib/shrink";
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
  demoSlips,
  type Slip,
} from "../data/coach";
import { Board, demoBoard, NO_BOARD } from "../data/board";
import { demoPayments, Payment } from "../data/money";
import type { PlanDay } from "../data/plan";
import type { Meal } from "../data/sample";
import { useK } from "../i18n/coach";
import { callFunction, supabase } from "../lib/supabase";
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
  /** slips and make-ups of the last 2 weeks, newest first */
  slips: Slip[];
  /** what the list does not say: last opens, unused invites, app problems, what happened */
  board: Board;
  /** the client's last message needs no answer (until they write again) */
  replyOk: (clientId: string) => void;
  /** the first load has finished */
  loaded: boolean;
  /** the last load failed and nothing was loaded before (show an error with retry, not "0 clients") */
  loadError: boolean;
  refresh: () => Promise<void>;
  client: (id: string) => ClientRow | undefined;
  loadClient: (id: string) => Promise<ClientDetail | null>;
  /** save the coach's reply (may be empty) and mark the check-in as reviewed; `again` = editing a reply already sent */
  review: (
    clientId: string,
    checkinId: string,
    reply: string,
    asMessage: string,
    again?: boolean,
  ) => Promise<boolean>;
  savePackage: (
    clientId: string,
    p: { name: string; weeks: number; start: string; /** exact last day, null clears it */ end?: string | null },
  ) => Promise<boolean>;
  saveNotes: (clientId: string, body: string) => Promise<boolean>;
  /** deletes the client from BuiltByHima for good (login, data, photos); null = done, else an error code */
  removeClient: (clientId: string) => Promise<string | null>;
  /** start the client's progress over today (weights and Before photos count from the next check-in) */
  restartProgress: (clientId: string, day: string) => Promise<boolean>;
  /** free access (Coach-yourself level) until this day, included; null switches it off */
  saveFreeAccess: (clientId: string, until: string | null) => Promise<boolean>;
  saveWorkout: (clientId: string, days: PlanDay[]) => Promise<string | null>;
  saveMeals: (clientId: string, plan: MealPlan) => Promise<string | null>;
  /**
   * record a payment; with `renew` the client's package starts again on the payment day.
   * A pending payment only remembers the wish: the package starts when it is marked paid.
   */
  addPayment: (
    p: Omit<Payment, "id" | "created_at">,
    renew: boolean,
  ) => Promise<boolean>;
  /** with `renew` a payment marked paid also starts the client's next package (left out: what was chosen when it was recorded) */
  setPaymentStatus: (
    id: string,
    status: Payment["status"],
    renew?: boolean,
  ) => Promise<boolean>;
  /** change a recorded payment (amount, currency, method, day, status, note) */
  updatePayment: (
    id: string,
    p: Partial<Pick<Payment, "amount" | "currency" | "method" | "paid_on" | "status" | "note">>,
    renew?: boolean,
  ) => Promise<boolean>;
  /** a pending payment that should start the next package once it is paid */
  renewOnPaid: (id: string) => boolean;
  /** reported community posts not reviewed yet (0 when there are none or it cannot be read) */
  reports: number;
  refreshReports: () => Promise<void>;
  /** preview only: the sample reported post was kept or removed */
  closeDemoReport: () => void;
  /** preview only: the sample reported post is still waiting */
  demoReportOpen: boolean;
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

/** Pending payments recorded with "start the package again" on (kept on this phone). */
const RENEW_KEY = "bbh:renew-on-paid";

/** Reported posts are counted over the same window on Today, in the menu and on the list. */
export const REPORT_WINDOW_DAYS = 30;
/** Fallback for a server without reviewed_at: post id -> when the coach kept it (this phone only). */
export const REPORTS_KEPT_KEY = "bbh:reports-kept";
export type ReportRow = { post_id: string; reason: string; created_at: string; reviewed_at?: string | null };

/** Read the kept-posts fallback (old format: a list of ids, kept "forever"). */
export async function keptPosts(): Promise<Record<string, string>> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(REPORTS_KEPT_KEY)) ?? "{}");
    if (Array.isArray(v)) return Object.fromEntries(v.map((id: string) => [id, "9999"]));
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

/**
 * The reports in the window that still need the coach: not reviewed on the server, or (an
 * older server without reviewed_at) made after the coach last kept that post on this phone.
 */
export async function openReports(): Promise<ReportRow[]> {
  const since = new Date(Date.now() - REPORT_WINDOW_DAYS * 86400000).toISOString();
  const withReview = await supabase
    .from("community_reports")
    .select("post_id, reason, created_at, reviewed_at")
    .gte("created_at", since)
    .is("reviewed_at", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (!withReview.error) return (withReview.data ?? []) as ReportRow[];
  const plain = await supabase
    .from("community_reports")
    .select("post_id, reason, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  if (plain.error) return [];
  const kept = await keptPosts();
  return ((plain.data ?? []) as ReportRow[]).filter((r) => !kept[r.post_id] || r.created_at > kept[r.post_id]);
}

/** A sample reported post, so the coach can see the review screen in the preview. */
export const DEMO_REPORT_ID = "demo-report-1";

/** client id -> the message (its time) the coach marked "no reply needed", kept on this phone. */
const REPLY_OK_KEY = "bbh:reply-ok";

const sortPays = (list: Payment[]) =>
  [...list].sort(
    (a, b) =>
      b.paid_on.localeCompare(a.paid_on) ||
      b.created_at.localeCompare(a.created_at),
  );

const num = (v: unknown) => (v == null ? null : Number(v));

/** Rows per request: the server hands back at most 1000 rows per select. */
const PAGE = 1000;
/**
 * Read every row of a query, a page at a time (a plain select stops at the server's 1000-row cap).
 * `page(from, to)` builds the same ordered query with `.range(from, to)`.
 */
export async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
  max = 50000,
): Promise<{ data: T[]; error: unknown }> {
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) return { data: out, error };
    const got = (data ?? []) as T[];
    out.push(...got);
    if (got.length < PAGE) break;
  }
  return { data: out, error: null };
}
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
  const k = useK();
  const { session, profile } = useData();
  const uid = session?.user.id ?? null;
  const isCoach = profile?.role === "coach";
  // sample clients: switched on by the coach, or the only thing there is without a login (previews)
  const demo = app.coachDemo;
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loadedRef = useRef(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [weights, setWeights] = useState<Record<string, WeighIn[]>>({});
  const [slips, setSlips] = useState<Slip[]>([]);
  const [reports, setReports] = useState(0);
  const [board, setBoard] = useState<Board>(NO_BOARD);
  const [replied, setReplied] = useState<Record<string, string>>({});
  useEffect(() => {
    AsyncStorage.getItem(REPLY_OK_KEY).then(
      (v) => {
        try {
          setReplied(v ? JSON.parse(v) : {});
        } catch {}
      },
      () => {},
    );
  }, []);
  const [renewIds, setRenewIds] = useState<Record<string, true>>({});
  const demoReportOpen = useRef(true);
  useEffect(() => {
    AsyncStorage.getItem(RENEW_KEY).then(
      (v) => {
        try {
          setRenewIds(v ? JSON.parse(v) : {});
        } catch {}
      },
      () => {},
    );
  }, []);
  const setRenewId = useCallback((id: string, on: boolean) => {
    setRenewIds((cur) => {
      if (!!cur[id] === on) return cur;
      const next = { ...cur };
      if (on) next[id] = true;
      else delete next[id];
      AsyncStorage.setItem(RENEW_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const refreshReports = useCallback(async () => {
    if (demo) {
      setReports(demoReportOpen.current ? 1 : 0);
      return;
    }
    if (!uid || !isCoach) return setReports(0);
    try {
      setReports(new Set((await openReports()).map((r) => r.post_id)).size);
    } catch {
      setReports(0);
    }
  }, [demo, uid, isCoach]);
  const demoStore = useRef<{
    rows: ClientRow[];
    detail: Record<string, ClientDetail>;
    payments: Payment[];
  } | null>(null);

  const refresh = useCallback(async () => {
    if (demo) {
      if (!demoStore.current) {
        const base = demoRows(app.lang);
        const pays = sortPays(demoPayments(base));
        // a client joined before their first payment
        const r = base.map((row) => {
          const first = pays.filter((p) => p.client_id === row.id).map((p) => p.paid_on).sort()[0];
          return first && first < row.created_at.slice(0, 10)
            ? { ...row, created_at: new Date(`${first}T09:00:00`).toISOString() }
            : row;
        });
        demoStore.current = {
          rows: r,
          detail: {},
          payments: pays,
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
      setSlips(demoSlips(store.rows));
      setBoard(demoBoard(store.rows));
      setLoadError(false);
      loadedRef.current = true;
      setLoaded(true);
      return;
    }
    if (!uid || !isCoach) {
      setRows([]);
      setPayments([]);
      setWeights({});
      setSlips([]);
      setBoard(NO_BOARD);
      return;
    }
    // beside the list: a server without it, or a failed call, only leaves the extra warnings out
    supabase.rpc("coach_board").then(
      ({ data, error }) => {
        if (!error && data) setBoard({ ...NO_BOARD, ...(data as Partial<Board>) });
      },
      () => {},
    );
    let o: { data: Record<string, unknown>[]; error: unknown };
    let p: { data: Payment[]; error: unknown };
    let w: { data: unknown[]; error: unknown };
    try {
      // every list is read page by page: past 1000 rows a single select stops short
      [o, p, w] = await Promise.all([
        allRows<Record<string, unknown>>((a, b) => supabase.rpc("coach_overview").range(a, b)),
        allRows<Payment>((a, b) =>
          supabase
            .from("payments")
            .select(
              "id, client_id, amount, currency, method, status, paid_on, package_name, package_weeks, note, created_at",
            )
            .order("paid_on", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id")
            .range(a, b),
        ),
        allRows<unknown>((a, b) => supabase.rpc("coach_weights").range(a, b)),
      ]);
    } catch {
      o = { data: [], error: true };
      p = { data: [], error: true };
      w = { data: [], error: true };
    }
    if (o.error) {
      // offline: keep what we have; with nothing loaded yet, say so (not "0 clients")
      if (!loadedRef.current) setLoadError(true);
      return;
    }
    setLoadError(false);
    // exact end days (Dec 15) are read beside the overview; before the SQL is run the column is missing and none show
    const ends = new Map<string, { package_end: string | null; files_cleared_at?: string | null }>();
    const ids = o.data.map((r) => String(r.id));
    let cols = "id, package_end, files_cleared_at";
    for (let i = 0; i < ids.length; i += 200) {
      let { data: e, error: eErr } = await supabase.from("profiles").select(cols).in("id", ids.slice(i, i + 200));
      // the files_cleared_at column comes with the Dec 15 tracking SQL; without it read the end day alone
      if (eErr && cols.includes("files_cleared_at")) {
        cols = "id, package_end";
        ({ data: e, error: eErr } = await supabase.from("profiles").select(cols).in("id", ids.slice(i, i + 200)));
      }
      if (eErr) break;
      for (const x of (e ?? []) as unknown as { id: string; package_end: string | null; files_cleared_at?: string | null }[]) ends.set(x.id, x);
    }
    setRows(o.data.map((r) => ({ ...cleanRow(r), package_end: ends.get(String(r.id))?.package_end ?? null, files_cleared_at: ends.get(String(r.id))?.files_cleared_at ?? null })));
    // slips and make-ups of the last 2 weeks (table from the Dec 15 tracking SQL; missing = none)
    {
      const since = ymd(new Date(Date.now() - 14 * 86400000));
      const { data: mu, error: muErr } = await supabase.from("makeups").select("client_id, made, day, slip, pick, spun, done").gte("made", since).order("made", { ascending: false }).limit(500);
      if (!muErr) setSlips((mu ?? []) as Slip[]);
    }
    if (!p.error)
      setPayments(
        p.data.map((x) => ({
          ...x,
          // a former client whose account was deleted: the payment stays, without a client
          client_id: x.client_id ?? "",
          amount: Number(x.amount),
        })),
      );
    if (!w.error) {
      const map: Record<string, WeighIn[]> = {};
      for (const x of w.data as {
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
    loadedRef.current = true;
    setLoaded(true);
  }, [uid, isCoach, demo, app.lang]);

  useEffect(() => {
    loadedRef.current = false;
    setLoaded(false);
    setLoadError(false);
    refresh();
  }, [refresh]);
  useEffect(() => {
    refreshReports();
  }, [refreshReports]);

  // stay fresh: when the app comes back to the front, and when any message arrives
  useEffect(() => {
    if (demo || !uid || !isCoach) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    let timer: ReturnType<typeof setTimeout> | null = null;
    let joined = false;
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
      .subscribe((st) => {
        // joined again after the connection dropped: anything sent meanwhile was missed
        if (st === "SUBSCRIBED") {
          if (joined) refresh();
          joined = true;
        }
      });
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
      const [c, w, m, n, free] = await Promise.all([
        allRows<CoachCheckin>((a, b) =>
          supabase
            .from("checkins")
            .select(
              "id, checkin_date, weight_kg, waist_cm, neck_cm, hips_cm, body_fat_pct, energy, sleep, hunger, stress, note, photo_front, photo_side, photo_back, coach_reply, reviewed_at",
            )
            .eq("client_id", id)
            .order("checkin_date")
            .order("created_at")
            .order("id")
            .range(a, b),
        ),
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
        // read on its own: before the free-access SQL is run the column is missing, and the page still opens
        supabase
          .from("profiles")
          .select("*")
          .eq("id", id)
          .maybeSingle()
          .then(
            (r) => (r.error ? null : (r.data as { free_until?: string | null; share_photos?: boolean; health_sync?: Record<string, unknown> | null } | null)),
            () => null,
          ),
      ]);
      if (c.error) return null;
      return {
        checkins: c.data.map((x) => ({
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
        free_until: free?.free_until ?? null,
        share_photos: free?.share_photos === true,
        restart_at: typeof free?.health_sync?.restart_at === "string" ? (free.health_sync.restart_at as string) : null,
      };
    };

    const review = async (
      clientId: string,
      checkinId: string,
      reply: string,
      asMessage: string,
      again = false,
    ) => {
      const now = new Date().toISOString();
      const row = client(clientId);
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d)
          d.checkins = d.checkins.map((x) =>
            x.id === checkinId
              ? { ...x, coach_reply: reply || x.coach_reply, reviewed_at: again ? x.reviewed_at ?? now : now }
              : x,
          );
      } else {
        const { error } = await supabase
          .from("checkins")
          .update({
            ...(again ? {} : { reviewed_at: now }),
            ...(reply ? { coach_reply: reply } : {}),
          })
          .eq("id", checkinId);
        if (error) return false;
        // the reply also lands in the chat, where the client will see it
        if (reply) {
          const sent = await supabase
            .from("messages")
            .insert({ client_id: clientId, body: asMessage })
            .then(
              (r) => !r.error,
              () => false,
            );
          // the review is saved; only its copy in the chat is missing: say so, the coach can resend it
          if (!sent) app.showToast(k("replyNotInChat"));
        }
      }
      if (row)
        patch(clientId, {
          to_review: again ? row.to_review : Math.max(0, row.to_review - 1),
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
      p: { name: string; weeks: number; start: string; end?: string | null },
    ) => {
      const body: Record<string, unknown> = {
        package_name: p.name,
        package_weeks: p.weeks,
        package_start: p.start,
      };
      // an exact last day only when the coach set one (an older server without the column still saves the rest)
      if (p.end !== undefined) body.package_end = p.end;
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

    // Delete a client for good: the same server function as "Delete account" on their phone
    // (every file in every bucket, Sign in with Apple revoke, then the login and every row).
    const removeClient = async (clientId: string) => {
      if (!demo) {
        const { data: s } = await supabase.auth.getSession();
        const r = await callFunction("delete-account", { client_id: clientId }, s.session?.access_token);
        if (!r.ok) return r.error ?? "failed";
      } else if (demoStore.current) {
        demoStore.current.rows = demoStore.current.rows.filter((x) => x.id !== clientId);
        demoStore.current.payments = demoStore.current.payments.map((x) => (x.client_id === clientId ? { ...x, client_id: "" } : x));
      }
      setRows((rs) => rs.filter((x) => x.id !== clientId));
      // their payments stay in Money (the server keeps them, without a client)
      setPayments((ps) => ps.map((x) => (x.client_id === clientId ? { ...x, client_id: "" } : x)));
      return null;
    };

    // the same "Start over" a Coach-yourself person has in Profile, done by Hima for a client
    const restartProgress = async (clientId: string, day: string) => {
      if (demo) {
        const d = demoStore.current?.detail[clientId];
        if (d) d.restart_at = day;
        return true;
      }
      const { data: cur, error: readErr } = await supabase.from("profiles").select("health_sync").eq("id", clientId).maybeSingle();
      if (readErr || !cur) return false;
      const health_sync = { ...((cur.health_sync as Record<string, unknown> | null) ?? {}), restart_at: day };
      const { error } = await supabase.from("profiles").update({ health_sync }).eq("id", clientId);
      return !error;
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

    const saveFreeAccess = async (clientId: string, until: string | null) => {
      if (demo) {
        // sample clients: kept on this phone for the preview
        const d = demoStore.current?.detail[clientId];
        if (d) d.free_until = until;
        return true;
      }
      const { error } = await supabase
        .from("profiles")
        .update({ free_until: until })
        .eq("id", clientId);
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
        // the plan's start day is set once, when it is made; editing it later keeps the client's week count
        const body = { title: "Plan by Hima", days: clean };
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
            .insert({ client_id: clientId, ...body, start_date: ymd(new Date()) });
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
      // money that has not arrived does not start a package: remember the wish until it is paid
      if (renew && saved.status === "pending") setRenewId(saved.id, true);
      if (renew && saved.status === "paid" && p.package_weeks && who) {
        const ok = await savePackage(p.client_id, {
          name: p.package_name || who.package_name || "Coaching",
          weeks: p.package_weeks,
          start: renewStart(who, p.paid_on),
        });
        // the payment is saved; the package did not move: tell the coach to set it on the client page
        if (!ok) app.showToast(k("renewFailed"));
      }
      return true;
    };

    const updatePayment = async (
      id: string,
      change: Partial<Pick<Payment, "amount" | "currency" | "method" | "paid_on" | "status" | "note">>,
      renew?: boolean,
    ) => {
      const pay = payments.find((x) => x.id === id);
      if (!pay) return false;
      if (!demo) {
        const { error } = await supabase
          .from("payments")
          .update(change)
          .eq("id", id);
        if (error) return false;
      }
      const updated = { ...pay, ...change };
      const next = sortPays(payments.map((x) => (x.id === id ? updated : x)));
      setPayments(next);
      if (demoStore.current) demoStore.current.payments = next;
      // a pending payment arriving: start the next package if that was asked for when it was recorded
      const becamePaid = pay.status !== "paid" && updated.status === "paid";
      const wanted = renew ?? !!renewIds[id];
      const who = client(pay.client_id);
      if (becamePaid && wanted && pay.package_weeks && who) {
        const ok = await savePackage(who.id, {
          name: pay.package_name || who.package_name || "Coaching",
          weeks: pay.package_weeks,
          start: renewStart(who, updated.paid_on),
        });
        if (!ok) app.showToast(k("renewFailed"));
      }
      if (updated.status === "pending") {
        if (renew !== undefined) setRenewId(id, renew);
      } else setRenewId(id, false);
      return true;
    };

    const setPaymentStatus = (
      id: string,
      st: Payment["status"],
      renew?: boolean,
    ) => updatePayment(id, { status: st }, renew);

    const deletePayment = async (id: string) => {
      if (!demo) {
        const { error } = await supabase.from("payments").delete().eq("id", id);
        if (error) return false;
      }
      const next = payments.filter((x) => x.id !== id);
      setPayments(next);
      if (demoStore.current) demoStore.current.payments = next;
      setRenewId(id, false);
      return true;
    };

    const renewOnPaid = (id: string) => !!renewIds[id];

    const seen = (clientId: string) => {
      if (client(clientId)?.unread) patch(clientId, { unread: 0 });
    };
    const touched = (clientId: string, m: ChatMsg) =>
      patch(clientId, {
        last_message: m.body,
        last_message_at: m.created_at,
        last_from_client: m.sender_id === clientId,
      });

    // the newest slip of each client rides on their row, so flags (Today, Clients) can show it
    const newest = new Map<string, Slip>();
    for (const x of slips) {
      const cur = newest.get(x.client_id);
      if (!cur || x.made > cur.made) newest.set(x.client_id, x);
    }
    const watch = new Map(board.watch.map((x) => [x.id, x]));
    const full = rows.map((r) => ({
      ...r,
      ...(newest.has(r.id) ? { last_slip: newest.get(r.id)! } : {}),
      ...(watch.has(r.id) ? { watch: watch.get(r.id)! } : {}),
      reply_ok: !!r.last_message_at && replied[r.id] === r.last_message_at,
    }));
    const replyOk = (clientId: string) => {
      const at = client(clientId)?.last_message_at;
      if (!at) return;
      const next = { ...replied, [clientId]: at };
      setReplied(next);
      AsyncStorage.setItem(REPLY_OK_KEY, JSON.stringify(next)).catch(() => {});
    };
    return {
      isCoach,
      demo,
      rows: full,
      board,
      replyOk,
      payments,
      weights,
      slips,
      loaded,
      loadError,
      refresh,
      client: (id: string) => full.find((r) => r.id === id),
      loadClient,
      review,
      savePackage,
      saveFreeAccess,
      saveNotes,
      removeClient,
      restartProgress,
      saveWorkout,
      saveMeals,
      addPayment,
      setPaymentStatus,
      updatePayment,
      renewOnPaid,
      deletePayment,
      reports,
      // the stable callback itself: a new function here on every render made the screens'
      // focus effects (which depend on it) run again after each load, forever
      refreshReports,
      closeDemoReport: () => {
        demoReportOpen.current = false;
        setReports(0);
      },
      demoReportOpen: demo && demoReportOpen.current && reports > 0,
      seen,
      touched,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, payments, weights, slips, board, replied, loaded, loadError, demo, isCoach, refresh, patch, renewIds, setRenewId, reports, refreshReports, app.lang]);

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
    setMsgs((cur) => {
      // loading again (foreground, reconnect) keeps this phone's copy of a sent recording/photo
      const local = new Map(cur.filter((m) => m.local_uri).map((m) => [m.id, m.local_uri]));
      return [
        ...((data ?? []) as unknown as ChatMsg[])
          .reverse()
          .map((m) => (local.has(m.id) ? { ...m, local_uri: local.get(m.id) } : m)),
        ...cur.filter((m) => m.state),
      ];
    });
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
    let joined = false;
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
      .subscribe((st) => {
        // back after the connection dropped: load again, messages sent meanwhile never arrived here
        if (st === "SUBSCRIBED") {
          if (joined) load();
          joined = true;
        }
      });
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
            small = (await shrinkPhoto(uri, { width: 1280, compress: 0.75 })).uri;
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
