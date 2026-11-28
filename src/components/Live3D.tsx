import React, { useMemo } from 'react';
import { Asset } from 'expo-asset';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { VIEWER_HEAD, VIEWER_TAIL } from '../data/viewer3d';
import { useApp } from '../state/app';

// The live 3D demo: the real character doing the exercise, not a video.
// Drag to turn it, pinch to zoom, tap a view. It runs in a small web page
// (three.js) inside the app, fed with the bundled character file.

/** Exercises that have a live 3D character so far. */
export const live3d: Record<string, number> = {
  squat: require('../../assets/3d/m-squat.glb'),
};

export function Live3D({ model, height }: { model: number; height: number }) {
  const { t } = useApp();
  const uri = useMemo(() => {
    const found = Asset.fromModule(model).uri;
    return Platform.OS === 'web' && typeof window !== 'undefined' ? new URL(found, window.location.href).href : found;
  }, [model]);
  // the page takes the same origin as the character file, so it is allowed to fetch it
  const baseUrl = /^https?:\/\//.test(uri) ? uri.replace(/^(https?:\/\/[^/]+).*$/, '$1/') : undefined;
  const html = useMemo(() => {
    const setup = {
      model: uri,
      loading: t('live.loading'),
      hint: t('live.hint'),
      views: [t('live.front'), t('live.angle'), t('live.side'), t('live.back')],
      offline: t('live.offline'),
      failed: t('live.failed'),
    };
    return `${VIEWER_HEAD}<script>window.__BBH=${JSON.stringify(setup).replace(/</g, '\\u003c')};</script>${VIEWER_TAIL}`;
  }, [uri, t]);

  if (Platform.OS === 'web') {
    return <View style={{ height, width: '100%' }}>{React.createElement('iframe', { srcDoc: html, title: '3D', style: { border: 0, width: '100%', height: '100%' } })}</View>;
  }
  return (
    <WebView
      source={{ html, baseUrl }}
      originWhitelist={['*']}
      style={{ height, width: '100%', backgroundColor: '#030A0D' }}
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      allowFileAccess
      allowFileAccessFromFileURLs
      allowUniversalAccessFromFileURLs
      mixedContentMode="always"
      javaScriptEnabled
      domStorageEnabled
    />
  );
}
