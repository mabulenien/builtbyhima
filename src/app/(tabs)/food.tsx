import React from 'react';
import { View } from 'react-native';

import { BuildEntry } from '../../components/Build';
import { Icon } from '../../components/Icon';
import { Screen } from '../../components/Screen';
import { Label, Txt } from '../../components/Txt';
import { Bar, Btn, Card, CheckDot, Divider, Pill, Press, Rise, Ring, Row, thud } from '../../components/ui';
import { useApp } from '../../state/app';
import { useData } from '../../state/data';
import { sc } from '../../theme/scale';

// 06 · Food: calories and macros, the coach's meal plan, swaps
export default function Food() {
  const { c, t, n, lang, mealsDone, set, ramadan, showToast, coached } = useApp();

  const { meals: mealPlan } = useData();
  const eaten = mealPlan.meals.filter((m) => mealsDone[m.id]);
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => eaten.reduce((a, m) => a + m[k], 0);
  const left = Math.max(0, mealPlan.kcal - sum('kcal'));

  const toggle = (id: string) => {
    thud();
    set({ mealsDone: { ...mealsDone, [id]: !mealsDone[id] } });
  };

  return (
    <Screen tabs>
      <Rise i={0}>
        <Row between>
          <Txt v="display" size={26}>
            {t('food.title')}
          </Txt>
          <Pill big icon="cart" onPress={() => showToast(t('common.soon'))}>
            {t('food.grocery')}
          </Pill>
        </Row>
      </Rise>

      {/* people who coach themselves can make or change their own meals from here */}
      {coached ? null : (
        <Rise i={1}>
          <BuildEntry kind="meals" />
        </Rise>
      )}

      <Rise i={1}>
        <Card>
          <Row between>
            <View>
              <Label>{t('food.left')}</Label>
              <Txt v="num" size={30}>
                {n(left.toLocaleString('en-US'))}
              </Txt>
              <Txt size={11} muted>
                {t('food.of', { n: mealPlan.kcal.toLocaleString('en-US') })}
              </Txt>
            </View>
            <Ring size={sc(70)} stroke={sc(8)} value={sum('kcal') / mealPlan.kcal} />
          </Row>
          <Row gap={10} style={{ marginTop: sc(10) }}>
            <Macro label={t('food.protein')} grams={sum('protein')} target={mealPlan.protein} />
            <Macro label={t('food.carbs')} grams={sum('carbs')} target={mealPlan.carbs} color={c.orange} />
            <Macro label={t('food.fat')} grams={sum('fat')} target={mealPlan.fat} color={c.blue} />
          </Row>
        </Card>
      </Rise>

      {ramadan ? (
        <Rise i={2}>
          <Pill lime icon="moon">
            {t('food.ramadanOn')}
          </Pill>
        </Rise>
      ) : null}

      <Rise i={2}>
        <View>
          {mealPlan.meals.map((m, i) => (
            <View key={m.id}>
              {i > 0 ? <Divider /> : null}
              <Press onPress={() => toggle(m.id)} haptic={false}>
                <Row style={{ paddingVertical: sc(9) }}>
                  <View style={{ width: sc(42), height: sc(42), borderRadius: sc(14), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="num" size={13} muted align="center">
                      {n(m.time)}
                    </Txt>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt w={700} size={13}>
                      {m[lang]}
                    </Txt>
                    <Txt size={11}>{lang === 'ar' ? m.itemsAr : m.itemsEn}</Txt>
                    <Txt size={11} muted>
                      {t('food.kcal', { n: m.kcal, p: m.protein })}
                    </Txt>
                  </View>
                  <CheckDot done={!!mealsDone[m.id]} />
                </Row>
              </Press>
            </View>
          ))}
        </View>
      </Rise>

      <Rise i={3}>
        <Card dashed>
          <Row>
            <Icon name="swap" size={sc(18)} color={c.limeText} />
            <View style={{ flex: 1 }}>
              <Txt w={700} size={13}>
                {t('food.swapQ')}
              </Txt>
              <Txt size={11} muted>
                {t('food.swapA')}
              </Txt>
            </View>
          </Row>
        </Card>
      </Rise>

      <Rise i={4}>
        <Row gap={8}>
          <Btn ghost small stretch icon="cam" title={t('food.snap')} style={{ flex: 1 }} onPress={() => showToast(t('common.soon'))} />
          <Btn
            ghost
            small
            stretch
            icon="moon"
            title={t('food.ramadan')}
            style={{ flex: 1 }}
            onPress={() => {
              if (!ramadan) showToast(t('food.ramadanToast'));
              set({ ramadan: !ramadan });
            }}
          />
        </Row>
      </Rise>
    </Screen>
  );
}

function Macro({ label, grams, target, color }: { label: string; grams: number; target: number; color?: string }) {
  const { n, lang } = useApp();
  return (
    <View style={{ flex: 1, gap: sc(4) }}>
      <Row between gap={4}>
        <Txt size={11} w={700}>
          {label}
        </Txt>
        <Txt size={11} muted>
          {n(grams)}
          {lang === 'ar' ? ' جم' : 'g'}
        </Txt>
      </Row>
      <Bar value={grams / target} color={color} />
    </View>
  );
}
