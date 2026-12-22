import { router } from 'expo-router';
import { goBack } from '../data/nav';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useB } from '../i18n/build';
import { useData } from '../state/data';
import { useDir, useUI } from '../state/app';
import { sc } from '../theme/scale';
import { Icon } from './Icon';
import { useKeyboardBar } from './KeyboardBar';
import { Txt } from './Txt';
import { Btn, IconBtn, Press, Row, tap } from './ui';

// Shared pieces of the two "coach yourself" builders: the step page, the − / + stepper,
// the choice chips and the search list.

/** One step of a builder: back arrow, progress, a question, the content, and the main button pinned at the bottom. */
export function StepPage({
  title,
  step,
  total,
  question,
  hint,
  onBack,
  onNext,
  nextLabel,
  busy,
  still,
  children,
}: {
  title: string;
  step: number;
  total: number;
  question: string;
  hint?: string;
  onBack: () => void;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
  /** hold the page still (a row is being dragged) */
  still?: boolean;
  children: React.ReactNode;
}) {
  const { c } = useUI();
  const b = useB();
  const d = useDir();
  const insets = useSafeAreaInsets();
  // while typing, the main button sits in the bar on top of the keyboard
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keys = useKeyboardBar(scroll);
  const button = <Btn title={busy ? b('saving') : (nextLabel ?? b('next'))} onPress={busy ? undefined : onNext} />;
  return (
    <View ref={keys.rootRef} onFocus={keys.onFocus} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: sc(18), paddingTop: sc(6), paddingBottom: sc(6), gap: sc(10) }}>
        <Row between>
          <IconBtn name="back" mirror onPress={onBack} label={b('back')} />
          <Txt size={11} w={700} muted>
            {title} · {b('step', { a: step, b: total })}
          </Txt>
          <IconBtn name="close" onPress={() => goBack()} label="close" />
        </Row>
        {/* progress */}
        <View style={{ flexDirection: d.row, gap: sc(4) }}>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={{ flex: 1, height: sc(4), borderRadius: 2, backgroundColor: i < step ? c.lime : c.panel2 }} />
          ))}
        </View>
      </View>
      <ScrollView ref={scroll} onScroll={(e) => keys.onScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={64} contentInset={keys.inset} style={{ flex: 1 }} scrollEnabled={!still} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        <View style={{ paddingHorizontal: sc(18), paddingTop: sc(16), paddingBottom: sc(24), gap: sc(12) }}>
          <View style={{ gap: sc(4) }}>
            <Txt v="display" size={24} style={{ lineHeight: sc(24) * (d.rtl ? 1.5 : 1.2) }}>
              {question}
            </Txt>
            {hint ? (
              <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
                {hint}
              </Txt>
            ) : null}
          </View>
          {children}
        </View>
      </ScrollView>
      {keys.typing ? null : <View style={{ paddingHorizontal: sc(18), paddingTop: sc(8), paddingBottom: insets.bottom + sc(12) }}>{button}</View>}
      {keys.bar(button)}
    </View>
  );
}

/** Big choice chips in a row (number of days, number of meals, target…). */
export function Choices<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string; sub?: string }[]; value: T; onChange: (v: T) => void }) {
  const { c } = useUI();
  const d = useDir();
  return (
    <View style={{ flexDirection: d.row, gap: sc(8) }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press key={String(o.value)} style={{ flex: 1 }} onPress={() => onChange(o.value)} accessibilityLabel={o.label}>
            <View style={{ borderRadius: sc(16), paddingVertical: sc(12), paddingHorizontal: sc(4), alignItems: 'center', backgroundColor: on ? c.lime : c.panel2, borderWidth: 1, borderColor: on ? c.lime : c.line }}>
              <Txt w={800} size={15} color={on ? c.onLime : c.fg} align="center">
                {o.label}
              </Txt>
              {o.sub ? (
                <Txt size={10} color={on ? c.onLime : c.muted} align="center">
                  {o.sub}
                </Txt>
              ) : null}
            </View>
          </Press>
        );
      })}
    </View>
  );
}

/** Small on/off chip (a day, a food group…). Wraps onto more lines when there are many. */
export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useUI();
  return (
    <Press onPress={onPress} accessibilityLabel={label}>
      <View style={{ borderRadius: 999, paddingVertical: sc(7), paddingHorizontal: sc(13), backgroundColor: on ? c.lime : c.panel2, borderWidth: 1, borderColor: on ? c.lime : c.line }}>
        <Txt w={700} size={11.5} color={on ? c.onLime : c.fg}>
          {label}
        </Txt>
      </View>
    </Press>
  );
}

/** One line that slides sideways and runs to the screen edges. In Arabic it starts from the right. */
export function HScroll({ children }: { children: React.ReactNode }) {
  const d = useDir();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const flipped = d.row === 'row-reverse';
  return (
    <ScrollView
      ref={ref}
      horizontal
              scrollsToTop={false}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => (flipped ? ref.current?.scrollToEnd({ animated: false }) : null)}
      style={{ marginHorizontal: -sc(18), flexGrow: 0 }}
      contentContainerStyle={{ flexDirection: d.row, gap: sc(7), paddingHorizontal: sc(18) }}
    >
      {children}
    </ScrollView>
  );
}

export function ChipRow({ children, scroll }: { children: React.ReactNode; scroll?: boolean }) {
  const d = useDir();
  // scroll: one line that slides sideways, so many chips stay tidy
  if (scroll) return <HScroll>{children}</HScroll>;
  return <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: sc(7) }}>{children}</View>;
}

/** − value + : for sets, reps and amounts. Always left-to-right, like a number. */
export function Stepper({ text, onMinus, onPlus, label, wide, fill }: { text: string; onMinus: () => void; onPlus: () => void; label: string; wide?: boolean; fill?: boolean }) {
  const { c } = useUI();
  const btn = (sign: string, fn: () => void) => (
    <Press
      onPress={() => {
        tap();
        fn();
      }}
      accessibilityLabel={`${label} ${sign}`}
    >
      <View style={{ width: sc(30), height: sc(30), borderRadius: sc(15), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="num" latin size={15} align="center">
          {sign}
        </Txt>
      </View>
    </Press>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: sc(6), justifyContent: fill ? 'space-between' : 'flex-start' }}>
      {btn('−', onMinus)}
      <View style={{ minWidth: fill ? 0 : sc(wide ? 64 : 44), flexShrink: 1, alignItems: 'center' }}>
        <Txt w={800} size={13} align="center">
          {text}
        </Txt>
      </View>
      {btn('+', onPlus)}
    </View>
  );
}

/**
 * The search list: one box at the top, results as you type, and what the caller wants to show
 * before anything is typed (suggested, recent, groups).
 */
export function Finder<T>({
  placeholder,
  find,
  keyOf,
  row,
  before,
  empty,
  filter,
  trailing,
  joined,
  page,
  pageKey,
  initial,
}: {
  placeholder: string;
  find: (q: string) => T[];
  keyOf: (x: T) => string;
  row: (x: T) => React.ReactNode;
  /** shown above the list while the box is empty (chips, hints) */
  before?: React.ReactNode;
  /** shown when the search finds nothing */
  empty?: (q: string) => React.ReactNode;
  /** narrows the list while the box is empty (e.g. the chosen group) */
  filter?: (x: T) => boolean;
  /** a small button at the end of the search box (e.g. scan a barcode) */
  trailing?: React.ReactNode;
  /** show the results as one list with thin lines instead of separate cards */
  joined?: boolean;
  /** show this many rows at first, with a "Load more" button for the next ones */
  page?: number;
  /** changes when the caller's group changes, so the list starts from the top again */
  pageKey?: string;
  /** text already in the search box when it opens */
  initial?: string;
}) {
  const { c, lang } = useUI();
  const b = useB();
  const d = useDir();
  const [q, setQ] = useState(initial ?? '');
  const typed = q.trim().length > 0;
  const items = useMemo(() => {
    const found = find(typed ? q : '');
    return typed || !filter ? found : found.filter(filter);
  }, [q, typed, find, filter]);
  // a new search or group starts again from the first few rows
  const [shown, setShown] = useState(page ?? 0);
  useEffect(() => setShown(page ?? 0), [q, pageKey, page]);
  const rows = page ? items.slice(0, shown) : items;
  const more = page ? items.length - rows.length : 0;

  return (
    <View style={{ gap: sc(10) }}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(8), borderRadius: sc(16), borderWidth: 1, borderColor: typed ? c.limeText : c.line, backgroundColor: c.panel2, paddingHorizontal: sc(12) }}>
        <Icon name="search" size={sc(16)} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={placeholder}
          placeholderTextColor={c.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel={b('search')}
          style={{ flex: 1, minWidth: 0, color: c.fg, fontFamily: lang === 'ar' ? 'Cairo_600SemiBold' : 'Inter_600SemiBold', fontSize: sc(14), paddingVertical: sc(11), textAlign: d.start }}
        />
        {typed ? (
          <Press onPress={() => setQ('')} accessibilityLabel="clear">
            <Icon name="close" size={sc(15)} color={c.muted} />
          </Press>
        ) : (
          trailing
        )}
      </View>
      {typed ? null : before}
      {typed && items.length === 0 ? (
        <View style={{ gap: sc(10), paddingVertical: sc(8) }}>
          <Txt w={700} size={13}>
            {b('nothing', { q: q.trim() })}
          </Txt>
          <Txt size={12} muted>
            {b('tryOther')}
          </Txt>
          {empty?.(q.trim())}
        </View>
      ) : (
        <View style={joined ? { borderRadius: sc(18), backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, overflow: 'hidden' } : { gap: sc(6) }}>
          {rows.map((x, i) => (
            <View key={keyOf(x)} style={joined && i > 0 ? { borderTopWidth: 1, borderTopColor: c.line } : undefined}>
              {row(x)}
            </View>
          ))}
        </View>
      )}
      {more > 0 && page ? (
        <Press onPress={() => setShown((v) => v + page)} accessibilityLabel={b('loadMore')}>
          <View style={{ borderRadius: sc(16), borderWidth: 1, borderColor: c.line, paddingVertical: sc(11), alignItems: 'center' }}>
            <Txt w={700} size={12.5}>
              {b('loadMore')}
            </Txt>
          </View>
        </Press>
      ) : null}
    </View>
  );
}

/** A full-screen sheet over the builder (the exercise and food pickers). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { c } = useUI();
  const b = useB();
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keys = useKeyboardBar(scroll);
  return (
    <View ref={keys.rootRef} onFocus={keys.onFocus} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.bg, paddingTop: insets.top, zIndex: 20 }}>
      {/* a long title wraps or shrinks; it never pushes Done off the screen (owner, Dec 21) */}
      <Row between gap={10} style={{ paddingHorizontal: sc(18), paddingTop: sc(6), paddingBottom: sc(10) }}>
        <Txt v="display" size={20} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1 }}>
          {title}
        </Txt>
        <Btn small title={b('done')} onPress={onClose} />
      </Row>
      <ScrollView ref={scroll} onScroll={(e) => keys.onScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={64} contentInset={keys.inset} style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        <View style={{ paddingHorizontal: sc(18), paddingBottom: insets.bottom + sc(24), gap: sc(10) }}>{children}</View>
      </ScrollView>
      {keys.bar()}
    </View>
  );
}

/** A one-line way into a builder, for the top of the Train and Food tabs (people who coach themselves). */
export function BuildEntry({ kind }: { kind: 'workout' | 'meals' }) {
  const { c } = useUI();
  const b = useB();
  const d = useDir();
  const workout = kind === 'workout';
  const data = useData();
  // already built their own: the card edits it instead
  const done = workout ? !data.workoutWaiting : !data.mealsWaiting;
  const title = done ? (workout ? 'hubWorkoutEdit' : 'hubMealsEdit') : workout ? 'hubWorkout' : 'hubMeals';
  const sub = done ? (workout ? 'hubWorkoutEditD' : 'hubMealsEditD') : workout ? 'hubWorkoutD' : 'hubMealsD';
  return (
    <Press onPress={() => router.push(workout ? '/build/workout' : '/build/nutrition')} accessibilityLabel={b(title)}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), borderRadius: sc(18), borderWidth: 1, borderColor: c.limeText, backgroundColor: c.panel, paddingVertical: sc(10), paddingHorizontal: sc(12) }}>
        <View style={{ width: sc(32), height: sc(32), borderRadius: sc(16), backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={workout ? 'train' : 'food'} size={sc(15)} color={c.onLime} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={13.5}>
            {b(title)}
          </Txt>
          <Txt size={11} muted>
            {b(sub)}
          </Txt>
        </View>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(15)} color={c.muted} />
        </View>
      </View>
    </Press>
  );
}

/** "Have a plan already? Paste it": opens the paste screen for the person's own workout or meals. */
export function PasteEntry({ kind }: { kind: 'workout' | 'meals' }) {
  const { c } = useUI();
  const b = useB();
  const d = useDir();
  const title = kind === 'workout' ? b('pEntryW') : b('pEntryM');
  return (
    <Press onPress={() => router.push(`/build/paste?kind=${kind}` as never)} accessibilityLabel={title}>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: sc(10), borderRadius: sc(16), borderWidth: 1, borderStyle: 'dashed', borderColor: c.limeText, paddingVertical: sc(10), paddingHorizontal: sc(12), marginBottom: sc(4) }}>
        <View style={{ width: sc(30), height: sc(30), borderRadius: sc(15), backgroundColor: c.limeSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={sc(14)} color={c.limeText} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={800} size={13}>
            {title}
          </Txt>
          <Txt size={11} muted>
            {b('pEntryD')}
          </Txt>
        </View>
        <View style={{ transform: d.mirror }}>
          <Icon name="chev" size={sc(14)} color={c.muted} />
        </View>
      </View>
    </Press>
  );
}
