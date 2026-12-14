import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { CoachPhoto } from '../../../components/CoachPhoto';
import { shortDate } from '../../../components/CoachUI';
import { Screen } from '../../../components/Screen';
import { Label, Txt } from '../../../components/Txt';
import { Btn, Card, Divider, IconBtn, Pill, Rise, Row, success } from '../../../components/ui';
import { ClientDetail, photosHidden } from '../../../data/coach';
import { goBack } from '../../../data/nav';
import { useK } from '../../../i18n/coach';
import { useApp, useDir } from '../../../state/app';
import { useCoach } from '../../../state/coach';
import { sc } from '../../../theme/scale';

// Coach · one check-in: the numbers against last time, how the week felt, the photos, and the coach's reply.
export default function CoachCheckin() {
  const { id, client: clientId } = useLocalSearchParams<{ id: string; client: string }>();
  const { c, n, lang, showToast } = useApp();
  const d = useDir();
  const k = useK();
  const coach = useCoach();
  const row = coach.client(clientId);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  // a reply already sent can be changed (the corrected one is sent to the client again)
  const [editing, setEditing] = useState(false);
  const { loadClient } = coach;
  useEffect(() => {
    let live = true;
    loadClient(clientId).then((x) => live && x && setDetail(x));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const ix = detail?.checkins.findIndex((x) => x.id === id) ?? -1;
  const x = ix >= 0 ? detail!.checkins[ix] : null;
  const prev = ix > 0 ? detail!.checkins[ix - 1] : null;

  const send = async () => {
    if (busy || !x) return;
    setBusy(true);
    const text = reply.trim();
    const again = !!x.reviewed_at;
    if (again && (!text || text === (x.coach_reply ?? ''))) {
      setBusy(false);
      setEditing(false);
      return;
    }
    const ok = await coach.review(clientId, x.id, text, `${k(again ? 'replyEditedPrefix' : 'replyPrefix')}${text}`, again);
    setBusy(false);
    if (!ok) return showToast(k('failed'));
    success();
    showToast(text ? k('replySent') : k('saved'));
    if (again) {
      setEditing(false);
      setDetail((d) => (d ? { ...d, checkins: d.checkins.map((y) => (y.id === x.id ? { ...y, coach_reply: text } : y)) } : d));
      return;
    }
    goBack();
  };

  const measure = (label: string, v: number | null, unit: string, before: number | null | undefined, good: 'down' | 'up' | null = 'down') => {
    const diff = v != null && before != null ? Math.round((v - before) * 10) / 10 : null;
    return (
      <Row between style={{ paddingVertical: sc(10) }}>
        <Txt size={13}>{label}</Txt>
        <View style={{ flexDirection: d.row, alignItems: 'baseline', gap: sc(8) }}>
          {diff != null && diff !== 0 ? (
            <Txt size={11.5} w={700} color={good == null ? c.muted : (good === 'down') === diff < 0 ? c.limeText : c.orange}>
              {`⁦${diff > 0 ? '+' : ''}${n(diff)}⁩`}
            </Txt>
          ) : null}
          <Txt v="num" size={17}>
            {v != null ? n(v) : '–'}
          </Txt>
          <Txt size={11} muted>
            {unit}
          </Txt>
        </View>
      </Row>
    );
  };
  const feel = (label: string, v: number | null) => (
    <View style={{ flex: 1, gap: sc(5) }}>
      <Txt size={11} muted>
        {label}
      </Txt>
      <View style={{ flexDirection: d.row, gap: sc(3) }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ flex: 1, height: sc(5), borderRadius: 3, backgroundColor: v != null && i <= v ? c.limeText : c.panel2 }} />
        ))}
      </View>
    </View>
  );

  return (
    <Screen
      gap={14}
      footer={
        x && !x.reviewed_at ? (
          <Btn title={busy ? '…' : reply.trim() ? k('sendReply') : k('markReviewed')} onPress={send} />
        ) : x && editing ? (
          <Btn title={busy ? '…' : k('saveReply')} onPress={send} ghost={!reply.trim() || reply.trim() === (x.coach_reply ?? '')} />
        ) : undefined
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} label="back" />
          <View style={{ flex: 1 }}>
            <Txt w={800} size={16} numberOfLines={1}>
              {row?.full_name || k('noName')}
            </Txt>
            <Txt size={11.5} muted>
              {x ? k('checkinOf', { date: n(shortDate(x.checkin_date, lang)) }) : ''}
            </Txt>
          </View>
          {x ? x.reviewed_at ? <Pill>{k('reviewed')}</Pill> : <Pill lime solid>{k('isNew')}</Pill> : null}
        </Row>
      </Rise>

      {x ? (
        <>
          <Rise i={1} style={{ gap: sc(8) }}>
            <Row between>
              <Label>{k('checkins')}</Label>
              <Txt size={11} muted>
                {prev ? k('vsLast') : k('firstOne')}
              </Txt>
            </Row>
            <Card padV={2} padH={12}>
              {measure(k('weight'), x.weight_kg, k('kg'), prev?.weight_kg ?? row?.start_weight_kg, row?.goal_weight_kg != null && row.start_weight_kg != null && row.goal_weight_kg > row.start_weight_kg ? 'up' : 'down')}
              <Divider />
              {measure(k('bodyFat'), x.body_fat_pct, '%', prev?.body_fat_pct)}
              <Divider />
              {measure(k('waist'), x.waist_cm, k('cm'), prev?.waist_cm)}
              <Divider />
              {measure(k('neck'), x.neck_cm, k('cm'), prev?.neck_cm, null)}
              {x.hips_cm != null ? (
                <>
                  <Divider />
                  {measure(k('hips'), x.hips_cm, k('cm'), prev?.hips_cm)}
                </>
              ) : null}
            </Card>
          </Rise>

          {x.energy != null || x.sleep != null ? (
            <Rise i={2} style={{ gap: sc(8) }}>
              <Label>{k('feeling')}</Label>
              <Card>
                <View style={{ gap: sc(12) }}>
                  <View style={{ flexDirection: d.row, gap: sc(14) }}>
                    {feel(k('energy'), x.energy)}
                    {feel(k('sleep'), x.sleep)}
                  </View>
                  <View style={{ flexDirection: d.row, gap: sc(14) }}>
                    {feel(k('hunger'), x.hunger)}
                    {feel(k('stress'), x.stress)}
                  </View>
                </View>
              </Card>
            </Rise>
          ) : null}

          {x.note ? (
            <Rise i={3} style={{ gap: sc(8) }}>
              <Label>{k('clientNote')}</Label>
              <Card>
                <Txt size={13} style={{ lineHeight: sc(20) }}>
                  {x.note}
                </Txt>
              </Card>
            </Rise>
          ) : null}

          <Rise i={4} style={{ gap: sc(8) }}>
            <Label>{k('photos')}</Label>
            {photosHidden(row, detail) ? (
              <Card>
                <Txt size={12} muted>
                  {k(photosHidden(row, detail)!)}
                </Txt>
              </Card>
            ) : x.photo_front || x.photo_side || x.photo_back ? (
              <View style={{ flexDirection: d.row, gap: sc(8) }}>
                <CoachPhoto path={x.photo_front} label={k('front')} />
                <CoachPhoto path={x.photo_side} label={k('side')} />
                <CoachPhoto path={x.photo_back} label={k('backPos')} />
              </View>
            ) : (
              <Card>
                <Txt size={12} muted>
                  {ix > 0 && ix < (detail?.checkins.length ?? 0) - 2 ? k('photosGone') : k('photosNone')}
                </Txt>
              </Card>
            )}
          </Rise>

          <Rise i={5} style={{ gap: sc(8) }}>
            <Row between>
              <Label>{k('yourReply')}</Label>
              {x.reviewed_at && !editing ? (
                <Pill
                  onPress={() => {
                    setReply(x.coach_reply ?? '');
                    setEditing(true);
                  }}
                >
                  {k('editReply')}
                </Pill>
              ) : null}
            </Row>
            {x.reviewed_at && !editing ? (
              x.coach_reply ? (
                <Card highlight>
                  <Txt size={13} style={{ lineHeight: sc(20) }}>
                    {x.coach_reply}
                  </Txt>
                </Card>
              ) : (
                <Txt size={12} muted>
                  {k('reviewed')}
                </Txt>
              )
            ) : (
              <TextInput
                value={reply}
                onChangeText={setReply}
                placeholder={k('replyPh')}
                placeholderTextColor={c.muted}
                multiline
                accessibilityLabel={k('yourReply')}
                style={{ color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_400Regular' : 'Inter_400Regular', fontSize: sc(13.5), minHeight: sc(96), paddingVertical: sc(10), paddingHorizontal: sc(12), borderRadius: sc(16), borderWidth: 1, borderColor: c.line, backgroundColor: c.panel, textAlign: d.start, textAlignVertical: 'top' }}
              />
            )}
          </Rise>
        </>
      ) : null}
    </Screen>
  );
}
