import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Btn, Card, CheckDot, IconBtn, Press, Rise, Ring, Row, success, Toggle } from '../components/ui';
import { goBack } from '../data/nav';
import { askNotifications, PRESETS, Supp, useSupplements } from '../data/supplements';
import { useL } from '../i18n/local';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

const W = {
  title: ['Supplements', 'المكمّلات'],
  sub: ['Vitamins and supplements, on time every day', 'فيتاميناتك ومكمّلاتك في وقتها كل يوم'],
  today: ['today', 'اليوم'],
  ofN: ['{x} of {y} taken', 'تناولت {x} من {y}'],
  none: ['Add your first one', 'أضف أول مكمّل'],
  allDone: ['All done for today', 'أنهيت جرعات اليوم'],
  next: ['Next: {x} at {y}', 'التالي: {x} الساعة {y}'],
  schedule: ["Today's schedule", 'جدول اليوم'],
  withFood: ['with food', 'مع الطعام'],
  empty: ['Nothing yet. Add your first supplement below.', 'لا شيء بعد. أضف أول مكمّل بالأسفل.'],
  reminders: ['Remind me', 'ذكّرني'],
  remindersD: ['A notification at each time', 'إشعار في كل موعد'],
  mine: ['My supplements', 'مكمّلاتي'],
  add: ['Add a supplement', 'أضف مكمّلاً'],
  editT: ['Edit supplement', 'تعديل المكمّل'],
  needName: ['Write the supplement name first', 'اكتب اسم المكمّل أولاً'],
  pick: ['Pick one or type your own', 'اختر واحداً أو اكتب اسمه'],
  name: ['Name', 'الاسم'],
  dose: ['Dose', 'الجرعة'],
  time: ['Time', 'الوقت'],
  addTime: ['Add time', 'أضف وقتاً'],
  food: ['Take with food', 'يؤخذ مع الطعام'],
  save: ['Save', 'حفظ'],
  cancel: ['Cancel', 'إلغاء'],
  remove: ['Remove', 'حذف'],
  mineHint: ['Tap one to edit it, or × to remove it.', 'اضغط على المكمّل لتعديله، أو × لحذفه.'],
  saved: ['Saved. You will get a reminder.', 'حُفظ. سيصلك تذكير.'],
  savedWeb: ['Saved', 'حُفظ'],
  nTitle: ['Supplement time', 'موعد المكمّل'],
  nBody: ['{x}: {y}', '{x}: {y}'],
  nFood: [' with a meal', ' مع وجبة'],
  note: ['Take what your doctor or coach advised. This list only reminds you.', 'تناول ما نصحك به طبيبك أو مدربك. هذه القائمة للتذكير فقط.'],
  badTime: ['Use a time like 08:30', 'اكتب الوقت بصيغة 08:30'],
} as const;

const COLORS = ['#D4FF3F', '#5AB8FF', '#F5C542', '#FF7A3D', '#B79CFF', '#4FD1C5', '#FF5A8A'];

export default function Supplements() {
  const { c, n, lang, showToast } = useApp();
  const d = useDir();
  const L = useL(W);
  const words = useMemo(
    () => ({ title: L('nTitle'), ar: lang === 'ar', body: (name: string, dose: string, food: boolean) => L('nBody', { x: name, y: dose }) + (food ? L('nFood') : '') }),
    [L, lang],
  );
  const s = useSupplements(words);
  const nm = (it: Supp) => (lang === 'ar' && it.ar ? it.ar : it.name);
  const ds = (it: Supp) => (lang === 'ar' && it.doseAr ? it.doseAr : it.dose);
  const [edit, setEdit] = useState<Supp | null>(null);

  const total = s.doses.length;
  const taken = s.doses.filter((x) => s.done.includes(x.key)).length;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const next = s.doses.find((x) => !s.done.includes(x.key) && x.time >= hhmm) ?? s.doses.find((x) => !s.done.includes(x.key));
  const showTime = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? (lang === 'ar' ? 'ص' : 'AM') : lang === 'ar' ? 'م' : 'PM'}`;
  };

  if (edit) return <Editor initial={edit} onCancel={() => setEdit(null)} onSave={async (it) => {
    const isNew = !s.items.some((x) => x.id === it.id);
    if (isNew) s.add(it);
    else s.update(it);
    setEdit(null);
    success();
    const ok = s.reminders ? await askNotifications() : false;
    showToast(L(ok ? 'saved' : 'savedWeb'));
  }} mine={s.items.some((x) => x.id === edit.id) ? undefined : { items: s.items, remove: s.remove }} onRemove={s.items.some((x) => x.id === edit.id) ? () => {
    s.remove(edit.id);
    setEdit(null);
  } : undefined} />;

  const blank = (): Supp => ({ id: `s${Date.now()}`, name: '', dose: '', times: ['09:00'], withFood: false, color: COLORS[s.items.length % COLORS.length] });

  return (
    <Screen
      footer={
        <View style={{ paddingHorizontal: sc(18) }}>
          <Btn icon="plus" title={L('add')} onPress={() => setEdit(blank())} />
        </View>
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={goBack} />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={26}>
              {L('title')}
            </Txt>
            <Txt size={11} muted>
              {L('sub')}
            </Txt>
          </View>
        </Row>
      </Rise>

      <Rise i={1}>
        <Card highlight>
          <Row gap={14}>
            <Ring size={sc(84)} stroke={sc(10)} value={total ? taken / total : 0}>
              <Txt v="num" size={22} align="center">
                {n(`${taken}/${total}`)}
              </Txt>
              <Txt size={9} muted align="center" style={{ marginTop: -3 }}>
                {L('today')}
              </Txt>
            </Ring>
            <View style={{ flex: 1, gap: sc(4) }}>
              <Txt v="display" size={19}>
                {!total ? L('none') : taken === total ? L('allDone') : L('ofN', { x: n(taken), y: n(total) })}
              </Txt>
              {next && !(taken === total) ? (
                <Row gap={5}>
                  <Icon name="clock" size={sc(13)} color={c.limeText} />
                  <Txt size={11.5} lime w={700}>
                    {L('next', { x: nm(next.item), y: showTime(next.time) })}
                  </Txt>
                </Row>
              ) : null}
            </View>
          </Row>
        </Card>
      </Rise>

      <Rise i={2}>
        <Card>
          <Label>{L('schedule')}</Label>
          {s.doses.length === 0 ? (
            <Txt size={12} muted style={{ marginTop: sc(8) }}>
              {L('empty')}
            </Txt>
          ) : (
            <View style={{ marginTop: sc(4) }}>
              {s.doses.map((x, i) => {
                const done = s.done.includes(x.key);
                return (
                  <Press key={x.key} onPress={() => s.toggle(x.key)} onLongPress={() => setEdit(x.item)} accessibilityLabel={nm(x.item)}>
                    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(12), paddingVertical: sc(10), borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: done ? 0.55 : 1 }}>
                      <Txt v="num" size={13} muted style={{ width: sc(62) }} latin>
                        {showTime(x.time)}
                      </Txt>
                      <View style={{ width: sc(34), height: sc(34), borderRadius: sc(12), backgroundColor: `${x.item.color}26`, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="pill" size={sc(17)} color={x.item.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Txt w={800} size={13.5} style={done ? { textDecorationLine: 'line-through' } : undefined}>
                          {nm(x.item)}
                        </Txt>
                        <Txt size={11} muted>
                          {ds(x.item)}
                          {x.item.withFood ? ` · ${L('withFood')}` : ''}
                        </Txt>
                      </View>
                      <CheckDot done={done} size={26} />
                    </View>
                  </Press>
                );
              })}
            </View>
          )}
        </Card>
      </Rise>

      <Rise i={3}>
        <Card>
          <Row between>
            <View>
              <Txt w={800} size={13.5}>
                {L('reminders')}
              </Txt>
              <Txt size={11} muted>
                {L('remindersD')}
              </Txt>
            </View>
            <Toggle
              on={s.reminders}
              label={L('reminders')}
              onChange={async (v) => {
                if (v) await askNotifications();
                s.setReminders(v);
              }}
            />
          </Row>
        </Card>
      </Rise>

      {s.items.length ? (
        <Rise i={4}>
          <Card>
            <Label>{L('mine')}</Label>
            <Txt size={10.5} muted style={{ marginTop: sc(2) }}>
              {L('mineHint')}
            </Txt>
            <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8), marginTop: sc(8) }}>
              {s.items.map((it) => (
                <View key={it.id} style={{ flexDirection: d.row, alignItems: 'center', borderRadius: 999, backgroundColor: c.panel2 }}>
                  <Press onPress={() => setEdit(it)}>
                    <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), paddingVertical: sc(7), paddingStart: sc(12), paddingEnd: sc(6) }}>
                      <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: it.color }} />
                      <Txt w={700} size={12}>
                        {nm(it)}
                      </Txt>
                    </View>
                  </Press>
                  <Press onPress={() => s.remove(it.id)} accessibilityLabel={`${L('remove')} ${nm(it)}`}>
                    <View style={{ paddingVertical: sc(7), paddingStart: sc(4), paddingEnd: sc(10) }}>
                      <Icon name="close" size={sc(12)} color={c.muted} />
                    </View>
                  </Press>
                </View>
              ))}
            </View>
          </Card>
        </Rise>
      ) : null}

      <Rise i={5}>
        <Txt size={10} muted align="center" style={{ paddingHorizontal: sc(10) }}>
          {L('note')}
        </Txt>
      </Rise>
    </Screen>
  );
}

function Editor({ initial, onSave, onCancel, onRemove, mine }: { initial: Supp; onSave: (s: Supp) => void; onCancel: () => void; onRemove?: () => void; mine?: { items: Supp[]; remove: (id: string) => void } }) {
  const { c, lang, showToast } = useApp();
  const d = useDir();
  const L = useL(W);
  const [it, setIt] = useState<Supp>(initial);
  const [openT, setOpenT] = useState<number | null>(null);
  const input = (value: string, onChange: (v: string) => void, placeholder: string, width?: number) => (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={c.muted}
      style={{
        flex: width ? undefined : 1,
        width: width ? sc(width) : undefined,
        fontFamily: lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold',
        fontSize: sc(14),
        color: c.fg,
        paddingVertical: sc(10),
        paddingHorizontal: sc(12),
        borderRadius: sc(12),
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: c.panel2,
        textAlign: d.start,
      }}
    />
  );
  const okTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  return (
    <Screen
      footer={
        <View style={{ paddingHorizontal: sc(18), gap: sc(8) }}>
          <Btn
            icon="check"
            title={L('save')}
            onPress={() => {
              if (!it.name.trim()) return showToast(L('needName'));
              if (!it.times.every(okTime)) return showToast(L('badTime'));
              onSave({ ...it, name: it.name.trim(), dose: it.dose.trim() });
            }}
          />
          {onRemove ? <Btn ghost icon="trash" title={L('remove')} onPress={onRemove} /> : <Btn ghost title={L('cancel')} onPress={onCancel} />}
        </View>
      }
    >
      <Rise i={0}>
        <Row gap={10}>
          <IconBtn name="back" mirror onPress={onCancel} />
          <Txt v="display" size={24}>
            {L(onRemove ? 'editT' : 'add')}
          </Txt>
        </Row>
      </Rise>
      {mine?.items.length ? (
        <Rise i={1}>
          <Card>
            <Label>{L('mine')}</Label>
            {mine.items.map((x, i) => (
              <View key={x.id} style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), paddingVertical: sc(9), borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <View style={{ width: sc(8), height: sc(8), borderRadius: sc(4), backgroundColor: x.color }} />
                <Txt w={700} size={13} style={{ flex: 1 }}>
                  {lang === 'ar' ? x.ar ?? x.name : x.name}
                </Txt>
                <Press onPress={() => mine.remove(x.id)} accessibilityLabel={L('remove')}>
                  <Row gap={5}>
                    <Icon name="trash" size={sc(14)} color={c.muted} />
                    <Txt size={12} muted w={700}>
                      {L('remove')}
                    </Txt>
                  </Row>
                </Press>
              </View>
            ))}
          </Card>
        </Rise>
      ) : null}
      <Rise i={1}>
        <Label>{L('pick')}</Label>
        <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(7), marginTop: sc(8) }}>
          {PRESETS.map((p) => {
            const name = lang === 'ar' ? p.ar : p.en;
            const on = it.name === p.en;
            return (
              <Press key={p.en} onPress={() => setIt({ ...it, name: p.en, ar: p.ar, dose: p.dose, doseAr: p.doseAr, times: [p.time], withFood: p.withFood, color: p.color })}>
                <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(6), borderRadius: 999, paddingVertical: sc(7), paddingHorizontal: sc(11), backgroundColor: on ? c.lime : c.panel2 }}>
                  <View style={{ width: sc(7), height: sc(7), borderRadius: sc(4), backgroundColor: on ? c.onLime : p.color }} />
                  <Txt w={700} size={11.5} color={on ? c.onLime : c.fg}>
                    {name}
                  </Txt>
                </View>
              </Press>
            );
          })}
        </View>
      </Rise>
      <Rise i={2}>
        <Card>
          <View style={{ gap: sc(10) }}>
            <View style={{ gap: sc(5) }}>
              <Txt w={700} size={12} muted>
                {L('name')}
              </Txt>
              {input(lang === 'ar' && it.ar ? it.ar : it.name, (v) => setIt({ ...it, name: v.slice(0, 40), ar: undefined }), lang === 'ar' ? 'فيتامين د3' : 'Vitamin D3')}
            </View>
            <View style={{ gap: sc(5) }}>
              <Txt w={700} size={12} muted>
                {L('dose')}
              </Txt>
              {input(lang === 'ar' && it.doseAr ? it.doseAr : it.dose, (v) => setIt({ ...it, dose: v.slice(0, 30), doseAr: undefined }), lang === 'ar' ? 'كبسولة واحدة' : '1 capsule')}
            </View>
            <View style={{ gap: sc(5) }}>
              <Txt w={700} size={12} muted>
                {L('time')}
              </Txt>
              <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(8), alignItems: 'center' }}>
                {it.times.map((t, i) => (
                  <TimePick
                    key={i}
                    value={t}
                    open={openT === i}
                    onOpen={() => setOpenT(openT === i ? null : i)}
                    onChange={(v) => setIt({ ...it, times: it.times.map((x, j) => (j === i ? v : x)) })}
                    onRemove={it.times.length > 1 ? () => { setOpenT(null); setIt({ ...it, times: it.times.filter((_, j) => j !== i) }); } : undefined}
                  />
                ))}
                {it.times.length < 4 ? (
                  <Press onPress={() => { setOpenT(it.times.length); setIt({ ...it, times: [...it.times, '20:00'] }); }} accessibilityLabel={L('addTime')}>
                    <View style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: sc(10), borderRadius: 999, backgroundColor: c.panel2 }}>
                      <Txt w={700} size={13} lime>
                        + {L('addTime')}
                      </Txt>
                    </View>
                  </Press>
                ) : null}
              </View>
            </View>
            <Row between>
              <Txt w={700} size={13}>
                {L('food')}
              </Txt>
              <Toggle on={it.withFood} label={L('food')} onChange={(v) => setIt({ ...it, withFood: v })} />
            </Row>
          </View>
        </Card>
      </Rise>
    </Screen>
  );
}

/** One reminder time: a chip with "8:00 AM"; tap it to change hour, minutes and AM/PM with big buttons (no typing). */
function TimePick({ value, open, onOpen, onChange, onRemove }: { value: string; open: boolean; onOpen: () => void; onChange: (v: string) => void; onRemove?: () => void }) {
  const { c, lang } = useApp();
  const d = useDir();
  const ar = lang === 'ar';
  const [h24, m] = value.split(':').map(Number);
  const pm = h24 >= 12;
  const h12 = ((h24 + 11) % 12) + 1;
  const ampm = (p: boolean) => (p ? (ar ? 'م' : 'PM') : ar ? 'ص' : 'AM');
  const set = (h: number, min: number, p: boolean) => {
    const hh = (h % 12) + (p ? 12 : 0);
    onChange(`${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  };
  const label = `${h12}:${String(m).padStart(2, '0')} ${ampm(pm)}`;
  const step = (txt: string, onPress: () => void, a11y: string) => (
    <Press onPress={onPress} accessibilityLabel={a11y}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line }}>
        <Txt w={800} size={18}>
          {txt}
        </Txt>
      </View>
    </Press>
  );
  const MINS = [0, 15, 30, 45];
  return (
    <View style={{ width: open ? '100%' : undefined, gap: sc(8) }}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(4) }}>
        <Press onPress={onOpen} accessibilityLabel={label}>
          <View style={{ minHeight: 44, minWidth: sc(104), paddingHorizontal: sc(14), borderRadius: 999, borderWidth: 1.5, borderColor: open ? c.limeText : c.line, backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center', flexDirection: d.row, gap: sc(6) }}>
            <Icon name="clock" size={sc(15)} color={c.muted} />
            <Txt w={800} size={14} latin={!ar}>
              {label}
            </Txt>
          </View>
        </Press>
        {onRemove ? (
          <Press onPress={onRemove} accessibilityLabel={ar ? 'حذف' : 'remove'}>
            <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={sc(17)} color={c.muted} />
            </View>
          </Press>
        ) : null}
      </View>
      {open ? (
        <View style={{ backgroundColor: c.panel2, borderRadius: sc(16), padding: sc(12), gap: sc(12) }}>
          {/* hour */}
          <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between' }}>
            {step('−', () => set(h12 === 1 ? 12 : h12 - 1, m, pm), ar ? 'ساعة أقل' : 'hour down')}
            <View style={{ alignItems: 'center' }}>
              <Txt v="num" size={40} latin>
                {`${h12}:${String(m).padStart(2, '0')}`}
              </Txt>
            </View>
            {step('+', () => set(h12 === 12 ? 1 : h12 + 1, m, pm), ar ? 'ساعة أكثر' : 'hour up')}
          </View>
          {/* minutes */}
          <View style={{ flexDirection: d.row, gap: sc(6) }}>
            {MINS.map((x) => (
              <Press key={x} onPress={() => set(h12, x, pm)} style={{ flex: 1 }} accessibilityLabel={`:${String(x).padStart(2, '0')}`}>
                <View style={{ height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: m === x ? c.lime : c.panel }}>
                  <Txt w={800} size={13} latin color={m === x ? c.onLime : c.fg}>
                    {`:${String(x).padStart(2, '0')}`}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>
          {/* AM / PM */}
          <View style={{ flexDirection: d.row, gap: sc(6) }}>
            {[false, true].map((p) => (
              <Press key={String(p)} onPress={() => set(h12, m, p)} style={{ flex: 1 }} accessibilityLabel={ampm(p)}>
                <View style={{ height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: pm === p ? c.lime : c.panel }}>
                  <Txt w={800} size={13} color={pm === p ? c.onLime : c.fg}>
                    {ar ? (p ? 'مساءً' : 'صباحًا') : p ? 'PM' : 'AM'}
                  </Txt>
                </View>
              </Press>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
