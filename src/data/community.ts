// The community: weekly leaderboards and a before/after wall. Joining is a choice, each
// person decides what is shown, and any post can be reported; people can block others.
// A reported post is hidden for everyone after the first report until the coach reviews it
// (server: supabase/migrations/20261209100000_report_hide_first.sql), and blocked people's posts
// are hidden on the server and again here.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '../lib/supabase';

export type Metric = 'workouts' | 'progress' | 'steps' | 'calories';
export type Member = { user_id: string; display_name: string; share_progress: boolean; share_health: boolean; avatar?: string | null };
/** av: the person's avatar id ('m01'...) or a signed link to their own photo */
export type RankRow = { user_id: string; display_name: string; value: number; rank: number; me: boolean; av?: string | null };
export type Post = {
  id: string;
  user_id: string;
  name: string;
  /** the poster's avatar: an id ('m01'...) or a signed link to their photo */
  av?: string | null;
  kind: 'before_after' | 'milestone' | 'workout' | 'meal' | 'proof';
  caption: string | null;
  before?: string | null;
  after?: string | null;
  /** goal: the poster's goal, so the weight change is coloured the right way (fat = down is good) */
  stats: {
    days?: number;
    kg?: number;
    muscle?: number;
    goal?: 'fat' | 'muscle' | 'fit';
    /** "Post today": the numbers came from what was logged in BBH (not typed in) */
    tracked?: boolean;
    title?: string;
    sets?: number;
    lifted?: number;
    records?: number;
    kcal?: number;
    /** the picture is a designed post (logo, numbers and headline drawn on it): show it whole */
    shot?: boolean;
  };
  created_at: string;
  cheers: number;
  cheered: boolean;
  mine: boolean;
};
export type ReportReason = 'spam' | 'nudity' | 'abuse' | 'fake' | 'other';

// words that are never allowed in a caption or a display name (Apple asks for a filter on what people post).
// English: the word and its endings ("fucking"). Arabic: whole words only (an optional و / ال / بال in front),
// so everyday words that merely contain the letters - زبادي (yogurt), مكسب (gain), كسرة - are fine.
const BLOCKED_EN = /\b(fuck|shit|bitch|cunt|nigg|whore|slut|porn)\w*|\bsex(y|ual)?\b/i;
const BLOCKED_AR = /(?:^|[^\u0600-\u06FF\u0750-\u077FA-Za-z0-9])(?:و|ف)?(?:ال|بال|لل)?(?:كس|زب|شرموطه?|شرموطة|عاهره?|عاهرة|منيك|خول)(?:ك|ها|كم)?(?=$|[^\u0600-\u06FF\u0750-\u077FA-Za-z0-9])/;
// Arabic letter forms that people use to dodge a filter: tatweel and diacritics dropped
const plain = (s: string) => s.replace(/[\u0640\u064B-\u065F\u0670]/g, '');
export const cleanCaption = (s: string) => !BLOCKED_EN.test(s) && !BLOCKED_AR.test(plain(s));
/** a display name as shown to others: one that breaks the word rule is never shown */
export const safeName = (s?: string | null) => (s && cleanCaption(s) ? s : '—');

const SAMPLE_NAMES = ['Omar Khaled', 'Sara Mostafa', 'Youssef Adel', 'Nour Hassan', 'Karim Ezzat', 'Laila Samir', 'Ahmed Reda', 'Mariam Tarek', 'Hassan Fouad'];
const SAMPLE: Record<Metric, number[]> = {
  workouts: [7, 6, 6, 5, 5, 4, 4, 3, 2],
  progress: [92, 81, 74, 66, 58, 47, 39, 30, 22],
  steps: [14820, 12950, 11760, 10480, 9930, 8410, 7720, 6850, 5410],
  calories: [820, 760, 690, 640, 590, 520, 470, 410, 360],
};
const SAMPLE_NAMES_AR = ['عمر ك.', 'سارة م.', 'يوسف أ.', 'نور ح.', 'كريم ع.', 'ليلى س.', 'أحمد ر.', 'مريم ط.', 'حسن ف.'];
export function sampleBoard(metric: Metric, lang: 'en' | 'ar' = 'en'): RankRow[] {
  const names = [...(lang === 'ar' ? SAMPLE_NAMES_AR : SAMPLE_NAMES)];
  names.splice(3, 0, 'You');
  const vals = [...SAMPLE[metric]];
  vals.splice(3, 0, metric === 'workouts' ? SAMPLE[metric][3] : Math.round((SAMPLE[metric][2] + SAMPLE[metric][3]) / 2));
  return names.map((n, i) => ({ user_id: `s${i}`, display_name: n, value: vals[i], rank: i + 1, me: n === 'You' }));
}
export const samplePosts = (lang: 'en' | 'ar' = 'en'): Post[] => [
  { id: 'p1', user_id: 's0', name: lang === 'ar' ? 'عمر ك.' : 'Omar K.', kind: 'before_after', caption: lang === 'ar' ? '12 أسبوعاً. النادي نفسه، وأنا نفسي، بعادات جديدة.' : '12 weeks. Same gym, same me, new habits.', stats: { days: 84, kg: -7.4, muscle: 1.2 }, created_at: new Date(Date.now() - 2 * 3600e3).toISOString(), cheers: 48, cheered: false, mine: false },
  { id: 'p2', user_id: 's1', name: lang === 'ar' ? 'سارة م.' : 'Sara M.', kind: 'milestone', caption: lang === 'ar' ? 'أول عقلة في حياتي اليوم!' : 'First pull-up ever today!', stats: { days: 41 }, created_at: new Date(Date.now() - 9 * 3600e3).toISOString(), cheers: 31, cheered: true, mine: false },
  { id: 'p3', user_id: 's3', name: lang === 'ar' ? 'نور ح.' : 'Nour H.', kind: 'before_after', caption: null, stats: { days: 63, kg: -5.1 }, created_at: new Date(Date.now() - 30 * 3600e3).toISOString(), cheers: 22, cheered: false, mine: false },
];

async function signed(path?: string | null) {
  if (!path) return null;
  const { data } = await supabase.storage.from('community-photos').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/** A member's avatar as something to show: an icon id stays as it is, an own photo becomes a signed link. */
async function avatarOf(v?: string | null) {
  if (!v) return null;
  if (v.startsWith('photo:')) return signed(v.slice(6));
  return v;
}

/** Avatars of many members at once (errors and an old table without the column give none). */
async function avatarsFor(ids: string[]) {
  const out = new Map<string, string | null>();
  if (!ids.length) return out;
  const { data } = await supabase.from('community_members').select('*').in('user_id', ids);
  await Promise.all(((data ?? []) as Member[]).map(async (m) => out.set(m.user_id, await avatarOf(m.avatar).catch(() => null))));
  return out;
}

export function useCommunity(uid: string | null, lang: 'en' | 'ar' = 'en') {
  const demo = !uid;
  const [member, setMember] = useState<Member | null | undefined>(demo ? undefined : undefined);
  const [posts, setPosts] = useState<Post[]>(demo ? samplePosts(lang) : []);

  const loadMember = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('community_members').select('*').eq('user_id', uid).maybeSingle();
    setMember((data as Member) ?? null);
  }, [uid]);

  const loadPosts = useCallback(async () => {
    if (!uid) return;
    const [{ data }, { data: mine }, { data: blocks }] = await Promise.all([
      supabase.from('community_posts').select('*').order('created_at', { ascending: false }).limit(40),
      // posts I reported stay out of my feed, also after a reload
      supabase.from('community_reports').select('post_id').eq('reporter', uid),
      // people I blocked (the server hides them too; this keeps them out even before that rule is live)
      supabase.from('community_blocks').select('blocked').eq('blocker', uid),
    ]);
    const reported = new Set(((mine ?? []) as { post_id: string }[]).map((x) => x.post_id));
    const blocked = new Set(((blocks ?? []) as { blocked: string }[]).map((x) => x.blocked));
    // a hidden post (reported, waiting for review) never shows to others, even if a row comes back
    const rows = ((data ?? []) as Record<string, unknown>[]).filter(
      (r) => !reported.has(r.id as string) && !blocked.has(r.user_id as string) && (r.user_id === uid || !r.hidden),
    );
    const ids = rows.map((r) => r.id as string);
    const people = [...new Set(rows.map((r) => r.user_id as string))];
    const [{ data: names }, { data: cheers }] = await Promise.all([
      people.length ? supabase.from('community_members').select('*').in('user_id', people) : Promise.resolve({ data: [] as Member[] }),
      ids.length ? supabase.from('community_cheers').select('post_id, user_id').in('post_id', ids) : Promise.resolve({ data: [] as { post_id: string; user_id: string }[] }),
    ]);
    const nameOf = new Map(((names ?? []) as Member[]).map((n) => [n.user_id, n.display_name]));
    const avOf = new Map<string, string | null>();
    await Promise.all(((names ?? []) as Member[]).map(async (n) => avOf.set(n.user_id, await avatarOf(n.avatar).catch(() => null))));
    // all photo links at once (one after the other took seconds on a slow line)
    const links = await Promise.all(rows.map((r) => Promise.all([signed(r.before_path as string), signed(r.after_path as string)])));
    const out: Post[] = [];
    for (const [ri, r] of rows.entries()) {
      const cs = (cheers ?? []).filter((x) => x.post_id === r.id);
      out.push({
        id: r.id as string,
        user_id: r.user_id as string,
        name: safeName(nameOf.get(r.user_id as string)),
        av: avOf.get(r.user_id as string) ?? null,
        kind: r.kind as Post['kind'],
        caption: (r.caption as string) ?? null,
        before: links[ri][0],
        after: links[ri][1],
        stats: (r.stats as Post['stats']) ?? {},
        created_at: r.created_at as string,
        cheers: cs.length,
        cheered: cs.some((x) => x.user_id === uid),
        mine: r.user_id === uid,
      });
    }
    setPosts(out);
  }, [uid]);

  useEffect(() => {
    loadMember();
  }, [loadMember]);
  useEffect(() => {
    if (member) loadPosts();
  }, [member, loadPosts]);

  const board = useCallback(
    async (metric: Metric): Promise<RankRow[]> => {
      if (demo) return sampleBoard(metric, lang);
      const { data } = await supabase.rpc('community_leaderboard', { p_metric: metric });
      const rows = (data ?? []) as RankRow[];
      const avs = await avatarsFor(rows.map((r) => r.user_id)).catch(() => new Map<string, string | null>());
      return rows.map((r) => ({ ...r, display_name: safeName(r.display_name), value: Number(r.value), rank: Number(r.rank), av: avs.get(r.user_id) ?? null }));
    },
    [demo, lang],
  );

  const join = useCallback(
    async (m: Omit<Member, 'user_id'>) => {
      if (!uid) return 'not_signed_in';
      if (!cleanCaption(m.display_name)) return 'words';
      const { error } = await supabase.from('community_members').upsert({ user_id: uid, ...m });
      if (error) return 'failed';
      await loadMember();
      return null;
    },
    [uid, loadMember],
  );

  /** Show my avatar to others: an icon id, or my own photo (uploaded to my folder). Quietly does nothing if the server is not ready. */
  const setAvatar = useCallback(
    async (choice: string | null, localPhoto?: string | null) => {
      if (!uid) return 'not_signed_in';
      let value: string | null = choice;
      if (choice === 'photo') {
        if (!localPhoto) return 'failed';
        try {
          const buf = await (await fetch(localPhoto)).arrayBuffer();
          // a new name each time (the wall's photos can be added and removed, not replaced)
          const path = `${uid}/avatar-${Date.now()}.jpg`;
          const { error } = await supabase.storage.from('community-photos').upload(path, new Uint8Array(buf), { contentType: 'image/jpeg' });
          if (error) return 'failed';
          value = `photo:${path}`;
        } catch {
          return 'failed';
        }
      }
      const old = member?.avatar;
      const { error } = await supabase.from('community_members').update({ avatar: value }).eq('user_id', uid);
      if (error) {
        if (value?.startsWith('photo:')) await supabase.storage.from('community-photos').remove([value.slice(6)]).catch(() => null);
        return 'failed';
      }
      // the old photo is not needed any more
      if (old?.startsWith('photo:') && old !== value) await supabase.storage.from('community-photos').remove([old.slice(6)]).catch(() => null);
      setMember((m) => (m ? { ...m, avatar: value } : m));
      return null;
    },
    [uid, member?.avatar],
  );

  // Leaving takes my posts (and their photos) off the wall too, then the membership.
  const leave = useCallback(async () => {
    if (!uid) return 'not_signed_in';
    const { data: rows, error: readErr } = await supabase.from('community_posts').select('id, before_path, after_path').eq('user_id', uid);
    if (readErr) return 'failed';
    const paths = ((rows ?? []) as { before_path: string | null; after_path: string | null }[]).flatMap((r) => [r.before_path, r.after_path]).filter((x): x is string => !!x);
    if (member?.avatar?.startsWith('photo:')) paths.push(member.avatar.slice(6));
    if ((rows ?? []).length) {
      const { error } = await supabase.from('community_posts').delete().eq('user_id', uid);
      if (error) return 'failed';
    }
    if (paths.length) await supabase.storage.from('community-photos').remove(paths).catch(() => null);
    const { error } = await supabase.from('community_members').delete().eq('user_id', uid);
    if (error) return 'failed';
    setPosts([]);
    setMember(null);
    return null;
  }, [uid, member?.avatar]);

  /** Copy two check-in photos to the wall's own folder and post them. */
  const postBeforeAfter = useCallback(
    async (caption: string, beforeUrl: string | null, afterUrl: string | null, stats: Post['stats']) => {
      if (!uid) return 'not_signed_in';
      if (caption && !cleanCaption(caption)) return 'words';
      const id = `${Date.now()}`;
      const copy = async (url: string | null, tag: string) => {
        if (!url) return null;
        const buf = await (await fetch(url)).arrayBuffer();
        const path = `${uid}/${id}-${tag}.jpg`;
        const { error } = await supabase.storage.from('community-photos').upload(path, new Uint8Array(buf), { contentType: 'image/jpeg' });
        return error ? null : path;
      };
      try {
        const [a, b] = await Promise.all([copy(beforeUrl, 'a'), copy(afterUrl, 'b')]);
        // photos were asked for but one did not upload: clean up and say it failed (never a silent milestone)
        const uploaded = [a, b].filter((x): x is string => !!x);
        if ((beforeUrl && !a) || (afterUrl && !b)) {
          if (uploaded.length) await supabase.storage.from('community-photos').remove(uploaded).catch(() => null);
          return 'failed';
        }
        const { error } = await supabase
          .from('community_posts')
          .insert({ user_id: uid, kind: a && b ? 'before_after' : 'milestone', caption: caption || null, before_path: a, after_path: b, stats });
        if (error) {
          if (uploaded.length) await supabase.storage.from('community-photos').remove(uploaded).catch(() => null);
          return 'failed';
        }
      } catch {
        return 'failed';
      }
      await loadPosts();
      return null;
    },
    [uid, loadPosts],
  );

  /** "Post today": a workout, a meal or proof (gym, steps...). Max 3 a day (also enforced on the server). */
  const postToday = useCallback(
    async (kind: 'workout' | 'meal' | 'proof' | 'before_after', caption: string, photoUri: string | null, stats: Post['stats']) => {
      if (!uid) return 'not_signed_in';
      if (caption && !cleanCaption(caption)) return 'words';
      if (kind === 'before_after' && !photoUri) return 'failed';
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { count } = await supabase
        .from('community_posts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid)
        .in('kind', ['workout', 'meal', 'proof'])
        .gte('created_at', since.toISOString());
      // the 3-a-day limit is for workout / meal / proof (before & after posts are rare)
      if (kind !== 'before_after' && (count ?? 0) >= 3) return 'limit';
      let path: string | null = null;
      try {
        if (photoUri) {
          const buf = await (await fetch(photoUri)).arrayBuffer();
          path = `${uid}/${Date.now()}-t.jpg`;
          const { error } = await supabase.storage.from('community-photos').upload(path, new Uint8Array(buf), { contentType: 'image/jpeg' });
          if (error) return 'failed';
        }
        const { error } = await supabase.from('community_posts').insert({ user_id: uid, kind, caption: caption || null, after_path: path, stats });
        if (error) {
          if (path) await supabase.storage.from('community-photos').remove([path]).catch(() => null);
          return /limit|check/i.test(error.message) ? 'limit' : 'failed';
        }
      } catch {
        return 'failed';
      }
      await loadPosts();
      return null;
    },
    [uid, loadPosts],
  );

  const cheer = useCallback(
    async (p: Post) => {
      setPosts((ps) => ps.map((x) => (x.id === p.id ? { ...x, cheered: !x.cheered, cheers: x.cheers + (x.cheered ? -1 : 1) } : x)));
      if (!uid) return;
      if (p.cheered) await supabase.from('community_cheers').delete().eq('post_id', p.id).eq('user_id', uid);
      else await supabase.from('community_cheers').insert({ post_id: p.id, user_id: uid });
    },
    [uid],
  );

  /** Report a post; it leaves my feed only once the report is saved (null = done). */
  const report = useCallback(
    async (p: Post, reason: ReportReason) => {
      if (!uid) {
        setPosts((ps) => ps.filter((x) => x.id !== p.id));
        return null;
      }
      const { error } = await supabase.from('community_reports').insert({ post_id: p.id, reporter: uid, reason });
      // 23505 = already reported by me: that counts as done
      if (error && error.code !== '23505') return 'failed';
      setPosts((ps) => ps.filter((x) => x.id !== p.id));
      return null;
    },
    [uid],
  );

  const block = useCallback(
    async (p: Post) => {
      setPosts((ps) => ps.filter((x) => x.user_id !== p.user_id));
      if (!uid) return;
      // 23505 = already blocked
      await supabase.from('community_blocks').insert({ blocker: uid, blocked: p.user_id });
    },
    [uid],
  );

  /** Delete my post and its photos (null = done). */
  const remove = useCallback(
    async (p: Post) => {
      if (!uid) {
        setPosts((ps) => ps.filter((x) => x.id !== p.id));
        return null;
      }
      const { data: row } = await supabase.from('community_posts').select('before_path, after_path').eq('id', p.id).maybeSingle();
      const { error } = await supabase.from('community_posts').delete().eq('id', p.id);
      if (error) return 'failed';
      const paths = [row?.before_path, row?.after_path].filter((x): x is string => !!x);
      if (paths.length) await supabase.storage.from('community-photos').remove(paths).catch(() => null);
      setPosts((ps) => ps.filter((x) => x.id !== p.id));
      return null;
    },
    [uid],
  );

  return { demo, setAvatar, member: demo ? ({ user_id: 'you', display_name: 'You', share_progress: true, share_health: true } as Member) : member, posts, board, join, leave, postBeforeAfter, postToday, cheer, report, block, remove, reload: loadPosts };
}
