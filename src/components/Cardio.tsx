import React from 'react';
import { View } from 'react-native';

import { useApp, type CardioMachine } from '../state/app';
import { keepRanges, type StringKey } from '../i18n/strings';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { NumField } from './NumField';
import { Label, Txt } from './Txt';
import { Btn, Card, Pill, Press, Row, success } from './ui';

// Cardio block of the training day. The plan sets how long; the user picks the
// machine they have (treadmill, stairmaster, elliptical or bike) and logs it.
const machines: { id: CardioMachine; name: StringKey; target: StringKey }[] = [
  { id: 'treadmill', name: 'cardio.treadmill', target: 'cardio.treadmillT' },
  { id: 'stair', name: 'cardio.stair', target: 'cardio.stairT' },
  { id: 'elliptical', name: 'cardio.elliptical', target: 'cardio.ellipticalT' },
  { id: 'bike', name: 'cardio.bike', target: 'cardio.bikeT' },
];

export function Cardio({ planned, note }: { planned: number; note?: string }) {
  const { c, t, n, set, cardioMachine, cardioMin, cardioDone, showToast } = useApp();
  const minutes = cardioMin ?? planned;
  const current = machines.find((m) => m.id === cardioMachine) ?? machines[0];

  return (
    <Card>
      <Row between>
        <Label>{t('cardio.title')}</Label>
        {cardioDone ? (
          <Pill lime icon="check">
            {t('cardio.done')}
          </Pill>
        ) : (
          <Txt size={11} muted>
            {t('cardio.plan', { m: n(planned) })}
          </Txt>
        )}
      </Row>
      {note ? (
        <Txt size={13} w={700} style={{ marginTop: sc(6) }}>
          {keepRanges(n(note))}
        </Txt>
      ) : null}
      <Txt size={11} muted style={{ marginTop: sc(4) }}>
        {t('cardio.pick')}
      </Txt>

      {/* machine choice, two per row */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sc(8), marginTop: sc(10) }}>
        {machines.map((m) => {
          const on = m.id === current.id;
          return (
            <Press key={m.id} onPress={() => set({ cardioMachine: m.id })} accessibilityLabel={t(m.name)} style={{ width: '48%', flexGrow: 1 }}>
              <View
                style={{
                  borderRadius: sc(14),
                  borderWidth: 1.5,
                  borderColor: on ? c.limeText : c.line,
                  backgroundColor: on ? c.limeSoft : c.panel2,
                  paddingVertical: sc(11),
                  paddingHorizontal: sc(12),
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sc(8),
                }}
              >
                <View style={{ width: sc(16), height: sc(16), borderRadius: sc(8), borderWidth: 1.5, borderColor: on ? c.limeText : c.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.lime : 'transparent' }}>
                  {on ? <Icon name="check" size={sc(9)} color={c.onLime} /> : null}
                </View>
                <Txt w={700} size={13} style={{ flex: 1 }}>
                  {t(m.name)}
                </Txt>
              </View>
            </Press>
          );
        })}
      </View>

      {/* what to set on the chosen machine */}
      <View style={{ marginTop: sc(10), borderRadius: sc(12), backgroundColor: c.panel2, padding: sc(11) }}>
        <Txt size={10} w={700} muted>
          {t('cardio.target')}
        </Txt>
        <Txt size={13} w={600} style={{ marginTop: sc(2) }}>
          {t(current.target)}
        </Txt>
      </View>

      <Row between style={{ marginTop: sc(10) }}>
        <Txt size={13} w={600}>
          {t('cardio.minutes')}
        </Txt>
        <NumField label={t('cardio.minutes')} value={minutes} min={5} max={120} step={5} size={16} onChange={(v) => set({ cardioMin: v })} />
      </Row>

      <Btn
        title={t(cardioDone ? 'cardio.undo' : 'cardio.log')}
        ghost={cardioDone}
        small
        stretch
        style={{ marginTop: sc(10) }}
        onPress={() => {
          if (!cardioDone) {
            success();
            showToast(t('cardio.saved', { m: n(minutes), machine: t(current.name) }));
          }
          set({ cardioDone: !cardioDone });
        }}
      />
    </Card>
  );
}
