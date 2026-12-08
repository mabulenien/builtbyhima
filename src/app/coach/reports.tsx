import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { Btn, Card, IconBtn, Pill, Row } from '../../components/ui';
import { goBack } from '../../data/nav';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../state/app';
import { sc } from '../../theme/scale';

// Reported community posts (Apple asks for reports to be handled within 24 hours).
// Keep = show it again; Remove = delete the post for everyone.
const SEEN = 'bbh:reports-kept';

type Item = { id: string; caption: string | null; kind: string; hidden: boolean; photo: string | null; reasons: string[]; at: string; name: string };

export async function reportedCount(): Promise<number> {
  const { data } = await supabase.from('community_reports').select('post_id').gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString());
  const kept = new Set<string>(JSON.parse((await AsyncStorage.getItem(SEEN)) ?? '[]'));
  return new Set((data ?? []).map((r) => r.post_id as string).filter((id) => !kept.has(id))).size;
}

export default function Reports() {
  const { c, lang, showToast } = useApp();
  const ar = lang === 'ar';
  const [items, setItems] = useState<Item[] | null>(null);

  const load = useCallback(async () => {
    const kept = new Set<string>(JSON.parse((await AsyncStorage.getItem(SEEN)) ?? '[]'));
    const { data: reps } = await supabase.from('community_reports').select('post_id, reason, created_at').order('created_at', { ascending: false }).limit(200);
    const byPost = new Map<string, { reasons: string[]; at: string }>();
    for (const r of reps ?? []) {
      const id = r.post_id as string;
      if (kept.has(id)) continue;
      const x = byPost.get(id) ?? { reasons: [], at: r.created_at as string };
      x.reasons.push(r.reason as string);
      byPost.set(id, x);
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
    setItems(out);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const keep = async (it: Item) => {
    const { error } = await supabase.from('community_posts').update({ hidden: false }).eq('id', it.id);
    if (error) return showToast(ar ? 'لم يتم الحفظ. حاول مرة أخرى.' : 'Not saved. Try again.');
    const kept: string[] = JSON.parse((await AsyncStorage.getItem(SEEN)) ?? '[]');
    await AsyncStorage.setItem(SEEN, JSON.stringify([...kept, it.id].slice(-500)));
    setItems((xs) => (xs ?? []).filter((x) => x.id !== it.id));
  };
  const remove = async (it: Item) => {
    const { error } = await supabase.from('community_posts').delete().eq('id', it.id);
    if (error) return showToast(ar ? 'لم يتم الحذف. حاول مرة أخرى.' : 'Not removed. Try again.');
    setItems((xs) => (xs ?? []).filter((x) => x.id !== it.id));
  };

  return (
    <Screen gap={12}>
      <Row between style={{ marginTop: sc(2) }}>
        <IconBtn name="back" mirror onPress={goBack} label={ar ? 'رجوع' : 'Back'} />
        <View />
      </Row>
      <Txt v="display" size={28}>
        {ar ? 'منشورات مُبلّغ عنها' : 'Reported posts'}
      </Txt>
      <Txt size={12} muted>
        {ar
          ? 'راجعها خلال 24 ساعة. المنشور الذي يبلّغ عنه شخصان يُخفى تلقائيًا حتى تراجعه.'
          : 'Review within 24 hours. A post reported by 2 people is hidden until you look at it.'}
      </Txt>
      {items === null ? null : items.length === 0 ? (
        <Card>
          <Txt size={13} muted>
            {ar ? 'لا توجد بلاغات.' : 'No reports. All clear.'}
          </Txt>
        </Card>
      ) : (
        items.map((it) => (
          <Card key={it.id}>
            <Row between>
              <Txt w={800} size={13.5}>
                {it.name}
              </Txt>
              {it.hidden ? <Pill warn>{ar ? 'مخفي' : 'Hidden'}</Pill> : null}
            </Row>
            <Txt size={11} muted>
              {`${it.kind} · ${it.reasons.join(', ')}`}
            </Txt>
            {it.photo ? <Image source={{ uri: it.photo }} style={{ width: '100%', height: sc(200), borderRadius: sc(12), marginTop: sc(8) }} resizeMode="cover" /> : null}
            {it.caption ? (
              <Txt size={13} style={{ marginTop: sc(8) }}>
                {it.caption}
              </Txt>
            ) : null}
            <Row gap={8} style={{ marginTop: sc(10) }}>
              <View style={{ flex: 1 }}>
                <Btn small stretch ghost title={ar ? 'إبقاء' : 'Keep'} onPress={() => keep(it)} />
              </View>
              <View style={{ flex: 1 }}>
                <Btn small stretch icon="trash" title={ar ? 'حذف' : 'Remove'} onPress={() => remove(it)} />
              </View>
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
