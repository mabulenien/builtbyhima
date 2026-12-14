import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

// Line icons from the approved design (Lucide style). No emojis anywhere in the UI.

export type IconName =
  | 'home'
  | 'train'
  | 'food'
  | 'coach'
  | 'me'
  | 'bell'
  | 'back'
  | 'check'
  | 'play'
  | 'pause'
  | 'cam'
  | 'fire'
  | 'mic'
  | 'swap'
  | 'heart'
  | 'moon'
  | 'steps'
  | 'chev'
  | 'plus'
  | 'drop'
  | 'watch'
  | 'globe'
  | 'gift'
  | 'sleep'
  | 'video'
  | 'cart'
  | 'trophy'
  | 'close'
  | 'send'
  | 'share'
  | 'scale'
  | 'sun'
  | 'chart'
  | 'refresh'
  | 'dial'
  | 'eye'
  | 'eyeOff'
  | 'lock'
  | 'logout'
  | 'trash'
  | 'search'
  | 'scan'
  | 'pill'
  | 'users'
  | 'file'
  | 'flag'
  | 'medal'
  | 'spark'
  | 'clock'
  | 'ban'
  | 'image'
  | 'wallet'
  | 'grid'
  | 'trend'
  | 'calendar'
  | 'list';

type Props = { name: IconName; size?: number; color: string; strokeWidth?: number };

export function Icon({ name, size = 22, color, strokeWidth = 1.8 }: Props) {
  const s = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const f = { fill: color };
  let body: React.ReactNode;
  switch (name) {
    case 'home':
      body = (
        <>
          <Path {...s} d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <Path {...s} d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </>
      );
      break;
    case 'train':
      body = (
        <>
          <Path {...s} d="M14.4 14.4 9.6 9.6" />
          <Path {...s} d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" />
          <Path {...s} d="m21.5 21.5-1.4-1.4" />
          <Path {...s} d="M3.9 3.9 2.5 2.5" />
          <Path {...s} d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" />
        </>
      );
      break;
    case 'food':
      body = (
        <>
          <Path {...s} d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <Path {...s} d="M7 2v20" />
          <Path {...s} d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </>
      );
      break;
    case 'coach':
      body = <Path {...s} d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />;
      break;
    case 'me':
      body = (
        <>
          <Circle {...s} cx="12" cy="8" r="5" />
          <Path {...s} d="M20 21a8 8 0 0 0-16 0" />
        </>
      );
      break;
    case 'bell':
      body = (
        <>
          <Path {...s} d="M10.268 21a2 2 0 0 0 3.464 0" />
          <Path {...s} d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
        </>
      );
      break;
    case 'back':
      body = <Path {...s} strokeWidth={2.2} d="M15 5 8 12l7 7" />;
      break;
    case 'chev':
      body = <Path {...s} strokeWidth={2.2} d="m9 5 7 7-7 7" />;
      break;
    case 'check':
      body = <Path {...s} strokeWidth={2.6} d="m5 12 5 5 9-10" />;
      break;
    case 'close':
      body = <Path {...s} strokeWidth={2.2} d="M6 6l12 12M18 6 6 18" />;
      break;
    case 'play':
      body = <Path {...f} d="M8 5v14l11-7z" />;
      break;
    case 'pause':
      body = (
        <>
          <Rect {...f} x="6" y="5" width="4" height="14" rx="1" />
          <Rect {...f} x="14" y="5" width="4" height="14" rx="1" />
        </>
      );
      break;
    case 'cam':
      body = (
        <>
          <Path {...s} strokeWidth={2} d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <Circle {...s} strokeWidth={2} cx="12" cy="13" r="3.5" />
        </>
      );
      break;
    case 'fire':
      body = <Path {...f} d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z" />;
      break;
    case 'mic':
      body = (
        <>
          <Rect {...s} strokeWidth={2} x="9" y="3" width="6" height="11" rx="3" />
          <Path {...s} strokeWidth={2} d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </>
      );
      break;
    case 'send':
      body = (
        <>
          <Path {...s} strokeWidth={2} d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
          <Path {...s} strokeWidth={2} d="m21.854 2.147-10.94 10.939" />
        </>
      );
      break;
    case 'swap':
      body = <Path {...s} strokeWidth={2} d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />;
      break;
    case 'heart':
      body = <Path {...f} d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" />;
      break;
    case 'moon':
      body = <Path {...f} d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z" />;
      break;
    case 'steps':
      body = (
        <>
          <Ellipse {...f} cx="8" cy="8" rx="3" ry="4.5" />
          <Ellipse {...f} cx="16" cy="14" rx="3" ry="4.5" />
        </>
      );
      break;
    case 'plus':
      body = <Path {...s} strokeWidth={2.4} d="M5 12h14M12 5v14" />;
      break;
    case 'drop':
      body = <Path {...s} d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />;
      break;
    case 'watch':
      body = (
        <>
          <Circle {...s} cx="12" cy="12" r="6" />
          <Path {...s} d="M12 10v2.2l1.6 1" />
          <Path {...s} d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05" />
          <Path {...s} d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05" />
        </>
      );
      break;
    case 'globe':
      body = (
        <>
          <Circle {...s} cx="12" cy="12" r="10" />
          <Path {...s} d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <Path {...s} d="M2 12h20" />
        </>
      );
      break;
    case 'gift':
      body = (
        <>
          <Rect {...s} x="3" y="8" width="18" height="4" rx="1" />
          <Path {...s} d="M12 8v13" />
          <Path {...s} d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <Path {...s} d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
        </>
      );
      break;
    case 'sleep':
      body = <Path {...s} d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />;
      break;
    case 'sun':
      body = (
        <>
          <Circle {...s} cx="12" cy="12" r="4" />
          <Path {...s} d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </>
      );
      break;
    case 'video':
      body = (
        <>
          <Path {...s} d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
          <Rect {...s} x="2" y="6" width="14" height="12" rx="2" />
        </>
      );
      break;
    case 'cart':
      body = (
        <>
          <Circle {...s} cx="8" cy="21" r="1" />
          <Circle {...s} cx="19" cy="21" r="1" />
          <Path {...s} d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </>
      );
      break;
    case 'trophy':
      body = (
        <>
          <Path {...s} d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <Path {...s} d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <Path {...s} d="M4 22h16" />
          <Path {...s} d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <Path {...s} d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <Path {...s} d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </>
      );
      break;
    case 'share':
      body = (
        <>
          <Path {...s} d="M12 2v13" />
          <Path {...s} d="m16 6-4-4-4 4" />
          <Path {...s} d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        </>
      );
      break;
    case 'scale':
      body = (
        <>
          <Rect {...s} x="3" y="3" width="18" height="18" rx="4" />
          <Path {...s} d="M8 9a5 5 0 0 1 8 0l-3 3" />
        </>
      );
      break;
    case 'list':
      body = (
        <>
          <Path {...s} d="M8 6h13M8 12h13M8 18h13" />
          <Path {...s} d="M3 6h.01M3 12h.01M3 18h.01" />
        </>
      );
      break;
    case 'chart':
      body = (
        <>
          <Path {...s} d="M3 3v16a2 2 0 0 0 2 2h16" />
          <Path {...s} d="m19 9-5 5-4-4-3 3" />
        </>
      );
      break;
    case 'wallet':
      body = (
        <>
          <Path {...s} d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
          <Path {...s} d="M21 8h-5a3 3 0 0 0 0 6h5z" />
          <Circle {...f} cx="16.5" cy="11" r="1" />
        </>
      );
      break;
    case 'users':
      body = (
        <>
          <Circle {...s} cx="9" cy="8" r="3.5" />
          <Path {...s} d="M2.5 20a6.5 6.5 0 0 1 13 0" />
          <Path {...s} d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5A6.5 6.5 0 0 1 21.5 20" />
        </>
      );
      break;
    case 'grid':
      body = (
        <>
          <Rect {...s} x="3" y="3" width="7.5" height="7.5" rx="2" />
          <Rect {...s} x="13.5" y="3" width="7.5" height="7.5" rx="2" />
          <Rect {...s} x="3" y="13.5" width="7.5" height="7.5" rx="2" />
          <Rect {...s} x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
        </>
      );
      break;
    case 'trend':
      body = (
        <>
          <Path {...s} d="m3 17 6-6 4 4 8-8" />
          <Path {...s} d="M15 7h6v6" />
        </>
      );
      break;
    case 'calendar':
      body = (
        <>
          <Rect {...s} x="3" y="4.5" width="18" height="16.5" rx="3" />
          <Path {...s} d="M3 9.5h18M8 2.5v4M16 2.5v4" />
        </>
      );
      break;
    case 'scan':
      body = (
        <>
          <Path {...s} d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
          <Path {...s} d="M8 9v6M11 9v6M14 9v6M16.5 9v6" />
        </>
      );
      break;
    case 'search':
      body = (
        <>
          <Circle {...s} cx="11" cy="11" r="7" />
          <Path {...s} d="m20 20-3.9-3.9" />
        </>
      );
      break;
    case 'eye':
      body = (
        <>
          <Path {...s} d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <Circle {...s} cx="12" cy="12" r="3" />
        </>
      );
      break;
    case 'eyeOff':
      body = (
        <>
          <Path {...s} d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5" />
          <Path {...s} d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
        </>
      );
      break;
    case 'lock':
      body = (
        <>
          <Path {...s} d="M5 11h14v10H5z" />
          <Path {...s} d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      );
      break;
    case 'logout':
      body = (
        <>
          <Path {...s} d="M9 21H5V3h4" />
          <Path {...s} d="M16 17l5-5-5-5M21 12H9" />
        </>
      );
      break;
    case 'trash':
      body = (
        <>
          <Path {...s} d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />
        </>
      );
      break;
    case 'pill':
      body = (
        <>
          <Path {...s} d="M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z" />
          <Path {...s} d="M7.5 10.5l6 6" />
        </>
      );
      break;
    case 'file':
      body = (
        <>
          <Path {...s} d="M14 3H6v18h12V7z" />
          <Path {...s} d="M14 3v4h4M9 12h6M9 16h6" />
        </>
      );
      break;
    case 'flag':
      body = (
        <>
          <Path {...s} d="M5 21V4M5 4h11l-2 4 2 4H5" />
        </>
      );
      break;
    case 'medal':
      body = (
        <>
          <Circle {...s} cx="12" cy="15" r="5" />
          <Path {...s} d="M8.5 11.5L6 3h4l2 5 2-5h4l-2.5 8.5" />
        </>
      );
      break;
    case 'spark':
      body = (
        <>
          <Path {...s} d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
          <Path {...s} d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" />
        </>
      );
      break;
    case 'clock':
      body = (
        <>
          <Circle {...s} cx="12" cy="12" r="9" />
          <Path {...s} d="M12 7v5l3 2" />
        </>
      );
      break;
    case 'image':
      body = (
        <>
          <Rect {...s} x="3" y="4" width="18" height="16" rx="3" />
          <Circle {...s} cx="9" cy="10" r="2" />
          <Path {...s} d="M21 16l-5-5-9 9" />
        </>
      );
      break;
    case 'ban':
      body = (
        <>
          <Circle {...s} cx="12" cy="12" r="9" />
          <Path {...s} d="M5.6 5.6l12.8 12.8" />
        </>
      );
      break;
    case 'dial':
      // Make it up: a wheel under a pointer (the slip dial)
      body = (
        <>
          <Circle {...s} cx="12" cy="13.5" r="8" />
          <Path {...s} d="M12 13.5V5.5M12 13.5l6.9 4M12 13.5l-6.9 4" />
          <Path d="M9.6 1.6h4.8L12 5z" fill={color} stroke={color} strokeWidth={1} strokeLinejoin="round" />
        </>
      );
      break;
    case 'refresh':
      body = (
        <>
          <Path {...s} d="M3 12a9 9 0 0 1 15-6.7L21 8" />
          <Path {...s} d="M21 3v5h-5" />
          <Path {...s} d="M21 12a9 9 0 0 1-15 6.7L3 16" />
          <Path {...s} d="M8 16H3v5" />
        </>
      );
      break;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}
