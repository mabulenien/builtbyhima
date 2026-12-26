import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { library } from '../data/library';
import { modelData, modelReady, type Model3D } from '../data/model3d';
import { VIEWER_HEAD, VIEWER_TAIL } from '../data/viewer3d';
import { Txt } from './Txt';
import { useApp } from '../state/app';

// The live 3D demo: the real character doing the exercise, not a video.
// Drag to turn it or tap a view. It runs in a small web page
// (three.js, inside the page) fed with the bundled exercise file from memory (see data/model3d.ts).

/**
 * Exercises that have a live 3D character: plan exercise id -> the viewer's file id (assets/3d/<file>.bbh).
 * The files are the ones approved in the "BBH Live 3D Exercises" viewer (new character, 6 Dec); refresh them with
 * scripts/build-3d-assets.py. Every other library exercise uses its own id as the file id (see library.ts).
 */
export const live3d: Record<string, string> = {
  'bench': 'bench',
  'incline-db': 'incdb',
  'shoulder-press': 'shoulder',
  'cable-lateral': 'lateral',
  'dips': 'dips',
  'rope-ext': 'ohext',
  'deadlift': 'deadlift',
  'pullup': 'pullup',
  'bb-row': 'row',
  'chest-row': 'chestrow',
  'face-pull': 'facepull',
  'bb-curl': 'curl',
  'incline-curl': 'inccurl',
  'squat': 'backsquat',
  'rdl': 'rdl',
  'bulgarian': 'bulgarian',
  'leg-ext': 'legext',
  'lying-curl': 'lyingcurl',
  'calf': 'standingcalf',
  'incline-bb': 'incline',
  'lat-pulldown': 'pulldown',
  'machine-press': 'chestpress',
  'cable-row': 'seatedrow',
  'arnold': 'arnold',
  'ez-curl': 'ezcurl',
  'pushdown': 'pushdown',
  'legpress': 'hacksquat',
  'hipthrust': 'hipthrust',
  'lunge': 'lunge',
  'seated-curl': 'seatedcurl',
  'adductor': 'adductor',
  'seated-calf': 'seatedcalf',
  'leg-raise': 'hlr',
  'cable-crunch': 'cablecrunch',
  'ab-wheel': 'abwheel',
  'side-plank': 'sideplank',
  ...Object.fromEntries(library.filter((e) => e.file).map((e) => [e.id, e.file!])),
};

/** `hero`: no buttons, no dragging, a slow rep on the given background (welcome screen). */
export function Live3D({ model, height, hero, bg: bgProp, pose }: { model: string; height: number; hero?: boolean; bg?: string; /** hold a pose instead of the exercise (welcome: back double biceps) */ pose?: 'backflex' }) {
  const { t, isDark, lang, sex } = useApp();
  // the file is usually in memory already (fetched when the app opened); otherwise read it now
  const [data, setData] = useState<Model3D | undefined>(() => modelReady(model, sex));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const now = modelReady(model, sex);
    setData(now);
    setFailed(false);
    if (!now)
      modelData(model, sex).then(
        (d) => live && setData(d),
        () => live && setFailed(true),
      );
    return () => {
      live = false;
    };
  }, [model, sex]);

  const bg = bgProp ?? (isDark ? '#0D0E10' : '#DEDEDE');
  const html = useMemo(() => {
    if (!data) return '';
    const setup = {
      model: data.gltf,
      id: model,
      char: data.char,
      // light room in light mode, dark room in dark mode
      look: isDark ? 'clean' : 'shaded',
      rtl: lang === 'ar',
      hero: !!hero,
      bg: bgProp,
      pose,
      loading: t('live.loading'),
      hint: t('live.hint'),
      views: [t('live.front'), t('live.angle'), t('live.side'), t('live.back')],
      offline: t('live.offline'),
      failed: t('live.failed'),
    };
    return `${VIEWER_HEAD}<script>window.__BBH=${JSON.stringify(setup).replace(/</g, '\\u003c')};</script>${VIEWER_TAIL}`;
  }, [data, t, isDark, lang, hero, bgProp, pose, model]);

  const [reloads, setReloads] = useState(0);
  if (!html) {
    return (
      <View style={{ height, width: '100%', backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        {failed ? (
          <Txt size={12} color={isDark ? '#8D9499' : '#23282C'} align="center">
            {t('live.failed')}
          </Txt>
        ) : hero ? null : (
          <ActivityIndicator color={isDark ? '#D4FF3F' : '#030A0D'} />
        )}
      </View>
    );
  }
  if (Platform.OS === 'web') {
    return <View style={{ height, width: '100%' }}>{React.createElement('iframe', { srcDoc: html, title: '3D', style: { border: 0, width: '100%', height: '100%' } })}</View>;
  }
  return (
    <WebView
      key={`${isDark ? 'clean' : 'shaded'}:${reloads}`}
      // iOS may stop the 3D page when memory runs low; draw it again instead of leaving a blank box
      onContentProcessDidTerminate={() => setReloads((n) => (n < 3 ? n + 1 : n))}
      source={{ html }}
      originWhitelist={['*']}
      style={{ height, width: '100%', backgroundColor: bg }}
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      javaScriptEnabled
      pointerEvents={hero ? 'none' : 'auto'}
    />
  );
}
