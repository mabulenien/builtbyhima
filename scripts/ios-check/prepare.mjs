// Turns a COPY of the project into a test app: no login, and a start page that opens the pages to check.
// Never run it on the project itself (it refuses unless the folder has a file named .test-copy).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2];
if (!root || !existsSync(join(root, '.test-copy'))) throw new Error('give it a copy of the project with a .test-copy file in it');
const sub = (f, pairs) => {
  let s = readFileSync(join(root, f), 'utf8');
  for (const [a, b] of pairs) {
    if (s.split(a).length !== 2) throw new Error(`${f}: "${a.slice(0, 60)}" found ${s.split(a).length - 1} times`);
    s = s.replace(a, () => b);
  }
  writeFileSync(join(root, f), s);
};

sub('src/app/_layout.tsx', [
  ['    if (!ready || !authReady) return;\n', '    if (ready || !ready) return;\n'],
  ['  setPreview(preview, previewTab);\n', '  setPreview(false, previewTab);\n'],
  ['      <Intro />\n', ''],
]);
sub('src/app/(tabs)/_layout.tsx', [
  ['if (authReady && !session && !preview) return', 'if (false as boolean) return'],
  ["if (!preview && (access === 'pending' || access === 'none')) return", 'if (false as boolean) return'],
]);
sub('src/app/build/nutrition.tsx', [['!coached && data.profile ? data.planMeals : null', '!coached && (globalThis as { edit?: boolean }).edit ? data.planMeals : null']]);
sub('src/app/build/paste.tsx', [["const [text, setText] = useState('');", "const [text, setText] = useState((globalThis as { seed?: string }).seed ?? '');"]]);

// no store on a simulator: the buy button answers with the message a person gets when the store can't be reached
sub('src/app/pro.tsx', [['    if (!session) return needAccount(false);\n', "    if (!session) return showToast(L('storeOff'));\n"]]);

const PLAN = `Breakfast
3 eggs
2 slices brown toast
Lunch
Grilled chicken, fish or lean beef (180 g cooked)
1.5 cups cooked rice, or a similar portion of potatoes or pasta
Salad
Dinner
200 g cottage cheese
1 apple`;
const AR = `الفطور
3 بيضات
الغداء
200 جم دجاج أو سمك
150 جم رز أو مكرونة
سلطة`;
writeFileSync(
  join(root, 'src/app/index.tsx'),
  `import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../state/app';
const g = globalThis as { seed?: string; edit?: boolean };
const PLAN = ${JSON.stringify(PLAN)};
const AR = ${JSON.stringify(AR)};
export default function Menu() {
  const { set } = useApp();
  const go = (path: string, seed = '', lang: 'en' | 'ar' = 'en') => () => {
    g.seed = seed;
    g.edit = path.includes('edit=1');
    set({ lang });
    setTimeout(() => router.push(path as never), 300);
  };
  const L: [string, () => void][] = [
    ['T-paste', go('/build/paste?kind=meals')],
    ['T-plan', go('/build/paste?kind=meals', PLAN)],
    ['T-arabic', go('/build/paste?kind=meals', AR, 'ar')],
    ['T-build', go('/build/nutrition')],
    ['T-edit', go('/build/nutrition?edit=1')],
    ['T-food', go('/(tabs)/food')],
    ['T-signin', go('/auth')],
    ['T-questions', go('/onboarding')],
    ['T-checkin', go('/checkin')],
    ['T-supplements', go('/supplements')],
    ['T-plans', go('/pro?tab=hima')],
    ['T-community', go('/community')],
  ];
  return (
    <View style={{ flex: 1, paddingTop: 70, backgroundColor: '#fff' }}>
      {L.map(([t, f]) => (
        <Pressable key={t} onPress={f} accessibilityLabel={t} style={{ padding: 13 }}>
          <Text style={{ fontSize: 18 }}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}
`,
);
console.log('test copy ready');
