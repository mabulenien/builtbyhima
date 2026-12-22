import React, { useEffect, useRef, useState } from 'react';
import { Visual } from '../components/Visual';
import { TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, Divider, IconBtn, Pill, Press, Ring, Rise, Row, success, thud } from '../components/ui';
import { waterFor } from '../data/calories';
import { goBack } from '../data/nav';
import { StringKey } from '../i18n/strings';
import { useApp, useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';
import { latinDigits } from '../lib/digits';

const QUICK: { ml: number; label: StringKey }[] = [
  { ml: 250, label: 'water.cup' },
  { ml: 500, label: 'water.bottle' },
  { ml: 1000, label: 'water.big' },
];

// Water: today's total against the goal, one-tap amounts, a typed amount,
// today's entries (each can be removed) and the daily goal.
export default function Water() {
  const { c, t, n, set, waterLog, waterMl, waterGoal, lang, showToast, weight, goal: goalKind, coached, waterManual } = useApp();
  const d = useDir();
  const [custom, setCustom] = useState('');
  // the newest list, also between fast taps before the screen re-renders, so no tap overwrites another
  const logRef = useRef(waterLog);
  useEffect(() => {
    logRef.current = waterLog;
  }, [waterLog]);

  const litres = (ml: number) => (ml / 1000).toFixed(ml % 1000 === 0 ? 0 : ml % 100 === 0 ? 1 : 2);
  const left = Math.max(0, waterGoal - waterMl);

  const add = (ml: number) => {
    if (!ml || ml <= 0) return;
    // one entry is at most 3 L: say so instead of quietly logging less than was typed
    if (ml > 3000) return showToast(t('water.tooMuch'));
    const now = new Date();
    // 24-hour time (no AM/PM needed, same in both languages)
    const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const cur = logRef.current;
    const before = cur.reduce((sum, e) => sum + e.ml, 0);
    const wasBelow = before < waterGoal;
    const amount = Math.round(ml);
    const next = [...cur, { id: `w${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, ml: amount, at }];
    logRef.current = next;
    set({ waterLog: next });
    if (wasBelow && before + amount >= waterGoal) success();
    else thud();
  };
  const remove = (id: string) => {
    const next = logRef.current.filter((e) => e.id !== id);
    logRef.current = next;
    set({ waterLog: next });
  };
  const addCustom = () => {
    const ml = parseInt(custom, 10) || 0;
    add(ml);
    if (ml <= 3000) setCustom(''); // too much: keep the typed number so it can be fixed
  };
  const goal = (delta: number) => set({ waterGoal: Math.min(6000, Math.max(1000, waterGoal + delta)), waterManual: true });
  // what fits their body and goal; a coached client's goal comes from Hima's plan
  const rec = waterFor(weight, goalKind);
  const useRec = () => set({ waterGoal: rec, waterManual: false });

  return (
    <Screen>
      <Row between>
        <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
        <Txt v="display" size={17}>
          {t('water.title')}
        </Txt>
        <View style={{ width: sc(38) }} />
      </Row>

      <Rise i={0}>
        <Card>
          <View style={{ alignItems: 'center', gap: sc(8), paddingVertical: sc(6) }}>
            {/* nothing drunk yet today: the picture instead of an empty ring */}
            {waterMl === 0 ? (
              <Visual name="water-empty" ratio={4 / 5} radius={18} style={{ width: sc(150) }} />
            ) : (
            <Ring size={sc(150)} stroke={sc(14)} value={Math.min(1, waterMl / waterGoal)} color={c.blue}>
              <Txt v="num" latin size={34} align="center">
                {n(litres(waterMl))}
              </Txt>
              <Txt size={11} muted align="center">
                {t('water.of', { n: litres(waterGoal) })}
              </Txt>
            </Ring>
            )}
            <Txt size={12} w={700} color={left === 0 ? c.limeText : c.muted} align="center">
              {left === 0 ? t('water.reached') : t('water.left', { n: litres(left) })}
            </Txt>
          </View>
        </Card>
      </Rise>

      <Rise i={1} style={{ gap: sc(8) }}>
        <Label>{t('water.quick')}</Label>
        <Row gap={8} align="stretch">
          {QUICK.map((q) => (
            <Press key={q.ml} style={{ flex: 1 }} onPress={() => add(q.ml)} accessibilityLabel={`${t(q.label)} ${q.ml}`}>
              <Card pad={12} style={{ flex: 1 }}>
              <View style={{ alignItems: 'center', gap: sc(4) }}>
                <Icon name="drop" size={sc(q.ml === 250 ? 16 : q.ml === 500 ? 20 : 24)} color={c.blue} />
                <Txt w={800} size={13} align="center">
                  {t(q.label)}
                </Txt>
                <Txt size={11} muted align="center">
                  {n(q.ml)} {t('water.ml')}
                </Txt>
              </View>
              </Card>
            </Press>
          ))}
        </Row>
        <Card padV={8} padH={12}>
          <Row gap={8}>
            <TextInput
              value={custom}
              onChangeText={(v) => setCustom(latinDigits(v).replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder={`${t('water.custom')} (${t('water.ml')})`}
              placeholderTextColor={c.muted}
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={addCustom}
              accessibilityLabel={t('water.custom')}
              style={{ flex: 1, minWidth: 0, color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(8), textAlign: d.start }}
            />
            <Btn small title={t('water.add')} onPress={addCustom} />
          </Row>
        </Card>
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('water.log')}</Label>
        <Card padV={4} padH={12}>
          {waterLog.length === 0 ? (
            <Txt size={12} muted style={{ paddingVertical: sc(12) }}>
              {t('water.empty')}
            </Txt>
          ) : (
            [...waterLog].reverse().map((e, i) => (
              <View key={e.id}>
                {i > 0 ? <Divider /> : null}
                <Row between style={{ paddingVertical: sc(8) }}>
                  <Row gap={10}>
                    <Icon name="drop" size={sc(16)} color={c.blue} />
                    <View>
                      <Txt w={700} size={13}>
                        {n(e.ml)} {t('water.ml')}
                      </Txt>
                      <Txt size={11} muted>
                        {e.at ? n(e.at) : t('water.earlier')}
                      </Txt>
                    </View>
                  </Row>
                  <Press onPress={() => remove(e.id)} accessibilityLabel={t('water.remove')}>
                    <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="close" size={sc(13)} color={c.muted} />
                    </View>
                  </Press>
                </Row>
              </View>
            ))
          )}
        </Card>
      </Rise>

      <Rise i={3}>
        <Card padV={10} padH={12}>
          <Row between>
            <Txt size={13} muted>
              {t('water.goal')}
            </Txt>
            <Row gap={8}>
              <Round sign="−" onPress={() => goal(-250)} />
              <Txt v="num" latin size={15} align="center" style={{ minWidth: sc(64) }}>
                {n(litres(waterGoal))} {t('home.l')}
              </Txt>
              <Round sign="+" onPress={() => goal(250)} />
            </Row>
          </Row>
          {!coached ? (
            <Row between style={{ marginTop: sc(8) }}>
              <Txt size={11} muted style={{ flex: 1 }}>
                {t('water.rec', { n: n(litres(rec)) })}
              </Txt>
              {waterManual && rec !== waterGoal ? (
                <Pill lime onPress={useRec}>
                  {t('water.useRec')}
                </Pill>
              ) : null}
            </Row>
          ) : null}
        </Card>
      </Rise>
    </Screen>
  );
}

function Round({ sign, onPress }: { sign: string; onPress: () => void }) {
  const { c } = useUI();
  return (
    <Press onPress={onPress} accessibilityLabel={sign}>
      <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" latin size={15} align="center">
          {sign}
        </Txt>
      </View>
    </Press>
  );
}
