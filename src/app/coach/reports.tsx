import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, View } from 'react-native';

import { ask } from '../../components/Dash';
import { Screen } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Row } from '../../components/ui';
import { goBack } from '../../data/nav';
import { CoachKey, useK } from '../../i18n/coach';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../state/app';
import { DEMO_REPORT_ID, keptPosts, openReports, REPORTS_KEPT_KEY, useCoach } from '../../state/coach';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

// Reported community posts (Apple asks for reports to be handled within 24 hours).
// Keep = the reports are marked reviewed on the server and the post shows again (a new report
// brings it back here); Remove = delete the post for everyone.
// Older servers without reviewed_at fall back to remembering kept posts on this phone.

type Item = { id: string; caption: string | null; kind: string; hidden: boolean; photo: string | null; reasons: string[]; at: string; name: string };

const REASONS = ['spam', 'nudity', 'abuse', 'fake', 'other'];
const KINDS = ['before_after', 'milestone', 'workout', 'meal', 'proof'];

export default function Reports() {
  const { lang, n, showToast } = useApp();
  const k = useK();
  const coach = useCoach();
  const { session } = useData();
  const uid = session?.user.id ?? null;
  const [items, setItems] = useState<Item[] | null>(null);
  const demo = coach.demo;
  const { demoReportOpen, refreshReports } = coach;

  const load = useCallback(async () => {
    if (demo) {
      setItems(
        demoReportOpen
          ? [{ id: DEMO_REPORT_ID, caption: k('reportsSampleCaption'), kind: 'milestone', hidden: true, photo: null, reasons: ['spam', 'spam', 'fake'], at: new Date().toISOString(), name: k('reportsSample') }]
          : [],
      );
      return;
    }
    const reps = await openReports();
    const byPost = new Map<string, { reasons: string[]; at: string }>();
    for (const r of reps) {
      const x = byPost.get(r.post_id) ?? { reasons: [], at: r.created_at };
      x.reasons.push(r.reason);
      byPost.set(r.post_id, x);
    }
    const ids = [...byPost.keys()];
    if (!ids.length) return setItems([]);
    const { data: posts } = await supabase.from('community_posts').select('id, user_id, caption, kind, hidden, after_path').in('id', ids);
    const people = [...new Set((posts ?? []).map((p) => p.user_id as string))];
    const { data: names } = people.length ? await supabase.from('community_members').select('user_id, display_name').in('user_id', people) : { data: [] };
    const nameOf = new Map((names ?? []).map((x) => [x.user_id as string, x.display_name as string]));
    const out: Item[] = [];
    for (const p of posts ?? []) {
      const path = p.after_path as string | null;
      const photo = path ? (await supabase.storage.from('community-photos').createSignedUrl(path, 3600)).data?.signedUrl ?? null : null;
      const r = byPost.get(p.id as string)!;
      out.push({ id: p.id as string, caption: p.caption as string | null, kind: p.kind as string, hidden: !!p.hidden, photo, reasons: r.reasons, at: r.at, name: nameOf.get(p.user_id as string) ?? '—' });
    }
    setItems(out.sort((a, b) => b.at.localeCompare(a.at)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, demoReportOpen, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const done = (it: Item) => {
    setItems((xs) => (xs ?? []).filter((x) => x.id !== it.id));
    if (demo) coach.closeDemoReport();
    else refreshReports();
  };

  const keep = async (it: Item) => {
    if (!demo) {
      const { error } = await supabase.from('community_posts').update({ hidden: false }).eq('id', it.id);
      if (error) return showToast(k('reportsNotSaved'));
      const now = new Date().toISOString();
      const rev = await supabase.from('community_reports').update({ reviewed_at: now, reviewed_by: uid }).eq('post_id', it.id).is('reviewed_at', null);
      if (rev.error) {
        // no reviewed_at column yet: remember on this phone when it was kept
        const kept = await keptPosts();
        kept[it.id] = now;
        const recent = Object.entries(kept).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 500);
        await AsyncStorage.setItem(REPORTS_KEPT_KEY, JSON.stringify(Object.fromEntries(recent)));
      }
    }
    showToast(k('reportsKept'));
    done(it);
  };
  const remove = async (it: Item) => {
    if (!(await ask(k('reportsRemoveQ'), k('reportsRemove'), k('cancel')))) return;
    if (!demo) {
      const { error } = await supabase.from('community_posts').delete().eq('id', it.id);
      if (error) return showToast(k('reportsNotRemoved'));
    }
    showToast(k('reportsRemoved'));
    done(it);
  };

  const reasonText = (reasons: string[]) => {
    const count = new Map<string, number>();
    for (const r of reasons) count.set(r, (count.get(r) ?? 0) + 1);
    return [...count.entries()]
      .map(([r, c]) => {
        const label = REASONS.includes(r) ? k(`reason_${r}` as CoachKey) : r;
        return c > 1 ? `${label} (${n(c)})` : label;
      })
      .join(' · ');
  };
  const kindText = (kind: string) => (KINDS.includes(kind) ? k(`kind_${kind}` as CoachKey) : kind);

  return (
    <Screen gap={12}>
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn name="back" mirror onPress={goBack} label={lang === 'ar' ? 'رجوع' : 'Back'} />
        <View />
      </Row>
      <Txt v="display" size={28}>
        {k('reportsNav')}
      </Txt>
      <Txt size={12} muted>
        {k('reportsD')}
      </Txt>
      {items === null ? null : items.length === 0 ? (
        <Card>
          <Txt size={13} muted>
            {k('reportsNone')}
          </Txt>
        </Card>
      ) : (
        items.map((it) => (
          <Card key={it.id}>
            <Row between>
              <Txt w={800} size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                {it.name}
              </Txt>
              {it.hidden ? <Pill warn>{k('reportsHidden')}</Pill> : null}
            </Row>
            <Txt size={11} muted>
              {`${kindText(it.kind)} · ${k('reportsCount', { n: n(it.reasons.length) })}`}
            </Txt>
            <Txt size={11.5} w={700} style={{ marginTop: sc(2) }}>
              {reasonText(it.reasons)}
            </Txt>
            {it.photo ? <Image source={{ uri: it.photo }} style={{ width: '100%', height: sc(200), borderRadius: sc(12), marginTop: sc(8) }} resizeMode="cover" /> : null}
            {it.caption ? (
              <Txt size={13} style={{ marginTop: sc(8) }}>
                {it.caption}
              </Txt>
            ) : null}
            <Row gap={8} style={{ marginTop: sc(10) }}>
              <View style={{ flex: 1 }}>
                <Btn small stretch ghost title={k('reportsKeep')} onPress={() => keep(it)} />
              </View>
              <View style={{ flex: 1 }}>
                <Btn small stretch icon="trash" title={k('reportsRemove')} onPress={() => remove(it)} />
              </View>
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
