import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { modelData, modelReady } from '../data/model3d';
import { VIEWER_HEAD, VIEWER_TAIL } from '../data/viewer3d';
import { Txt } from './Txt';
import { useApp } from '../state/app';

// The live 3D demo: the real character doing the exercise, not a video.
// Drag to turn it or tap a view. It runs in a small web page
// (three.js, inside the page) fed with the bundled exercise file from memory (see data/model3d.ts).

/**
 * Exercises that have a live 3D character, by plan exercise id. The files are the ones approved in the
 * "BBH Live 3D Exercises" viewer, Draco-compressed (about 0.8 MB each).
 * To add or refresh one: compress the viewer's m-<file>-live.gltf.json with
 * `gltf-transform draco in.gltf assets/3d/<file>.glb --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12 --quantize-generic 12`.
 */
export const live3d: Record<string, number> = {
  'bench': require('../../assets/3d/bench.glb'),
  'incline-db': require('../../assets/3d/incdb.glb'),
  'shoulder-press': require('../../assets/3d/shoulder.glb'),
  'cable-lateral': require('../../assets/3d/lateral.glb'),
  'dips': require('../../assets/3d/dips.glb'),
  'rope-ext': require('../../assets/3d/ohext.glb'),
  'deadlift': require('../../assets/3d/deadlift.glb'),
  'pullup': require('../../assets/3d/pullup.glb'),
  'bb-row': require('../../assets/3d/row.glb'),
  'chest-row': require('../../assets/3d/chestrow.glb'),
  'face-pull': require('../../assets/3d/facepull.glb'),
  'bb-curl': require('../../assets/3d/curl.glb'),
  'incline-curl': require('../../assets/3d/inccurl.glb'),
  'squat': require('../../assets/3d/backsquat.glb'),
  'rdl': require('../../assets/3d/rdl.glb'),
  'bulgarian': require('../../assets/3d/bulgarian.glb'),
  'leg-ext': require('../../assets/3d/legext.glb'),
  'lying-curl': require('../../assets/3d/lyingcurl.glb'),
  'calf': require('../../assets/3d/standingcalf.glb'),
  'incline-bb': require('../../assets/3d/incline.glb'),
  'lat-pulldown': require('../../assets/3d/pulldown.glb'),
  'machine-press': require('../../assets/3d/chestpress.glb'),
  'cable-row': require('../../assets/3d/seatedrow.glb'),
  'arnold': require('../../assets/3d/arnold.glb'),
  'ez-curl': require('../../assets/3d/ezcurl.glb'),
  'pushdown': require('../../assets/3d/pushdown.glb'),
  'legpress': require('../../assets/3d/hacksquat.glb'),
  'hipthrust': require('../../assets/3d/hipthrust.glb'),
  'lunge': require('../../assets/3d/lunge.glb'),
  'seated-curl': require('../../assets/3d/seatedcurl.glb'),
  'adductor': require('../../assets/3d/adductor.glb'),
  'seated-calf': require('../../assets/3d/seatedcalf.glb'),
  'leg-raise': require('../../assets/3d/hlr.glb'),
  'cable-crunch': require('../../assets/3d/cablecrunch.glb'),
  'ab-wheel': require('../../assets/3d/abwheel.glb'),
  'side-plank': require('../../assets/3d/sideplank.glb'),
};

/** `hero`: no buttons, no dragging, a slow rep on the given background (welcome screen). */
export function Live3D({ model, height, hero, bg: bgProp, pose }: { model: number; height: number; hero?: boolean; bg?: string; /** hold a pose instead of the exercise (welcome: back double biceps) */ pose?: 'backflex' }) {
  const { t, isDark, lang } = useApp();
  // the file is usually in memory already (fetched when the app opened); otherwise read it now
  const [data, setData] = useState<string | undefined>(() => modelReady(model));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const now = modelReady(model);
    setData(now);
    setFailed(false);
    if (!now)
      modelData(model).then(
        (d) => live && setData(d),
        () => live && setFailed(true),
      );
    return () => {
      live = false;
    };
  }, [model]);

  const bg = bgProp ?? (isDark ? '#030A0D' : '#9A9FA8');
  const html = useMemo(() => {
    if (!data) return '';
    const setup = {
      model: data,
      // two looks only: 3D shaded in light mode, clean lines in dark mode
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
  }, [data, t, isDark, lang, hero, bgProp, pose]);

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
      key={isDark ? 'clean' : 'shaded'}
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
