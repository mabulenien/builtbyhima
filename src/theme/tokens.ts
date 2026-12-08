// Colors from the approved design (bbh/design/app-screens.html).
// Dark is the brand look; Light is the client's alternative (Me > Theme).

export type Palette = {
  mode: 'dark' | 'light';
  bg: string;
  panel: string;
  panel2: string;
  line: string;
  fg: string;
  muted: string;
  lime: string; // fills: buttons, rings, bars
  limeText: string; // lime used as text/strokes (darker in light mode so it stays readable)
  onLime: string; // text on top of lime
  orange: string;
  red: string;
  blue: string;
  body: string; // mannequin base
  bodyHead: string;
  manStroke: string;
  cardTop: string;
  cardBottom: string;
  cardBorder: string;
  chip: string;
  chipBorder: string;
  glass: string;
  glassBorder: string;
  hlTop: string; // highlighted card gradient
  hlBottom: string;
  hlBorder: string;
  stageInner: string;
  stageOuter: string;
  limeSoft: string; // translucent lime chip background
  shadow: boolean;
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#020C0F', // brand ink
  panel: '#16181B',
  panel2: '#1E2125',
  line: '#2A2E33',
  fg: '#F2F3F0',
  muted: '#A3A8A0',
  lime: '#D4FF3F',
  limeText: '#D4FF3F',
  onLime: '#0B0C0E',
  orange: '#FC931F', // brand orange
  red: '#FF5A5A',
  blue: '#5AB8FF',
  body: '#3A3F45',
  bodyHead: '#4A5057',
  manStroke: '#0B0C0E',
  cardTop: '#1B1D21',
  cardBottom: '#15171A',
  cardBorder: 'rgba(255,255,255,0.055)',
  chip: 'rgba(255,255,255,0.08)',
  chipBorder: 'rgba(255,255,255,0.08)',
  glass: 'rgba(34,37,41,0.58)',
  glassBorder: 'rgba(255,255,255,0.10)',
  hlTop: '#1C2110',
  hlBottom: '#16181B',
  hlBorder: '#38411C',
  stageInner: '#22281A',
  stageOuter: '#121315',
  limeSoft: 'rgba(190,235,30,0.18)',
  shadow: false,
};

export const light: Palette = {
  mode: 'light',
  bg: '#F3F4EF',
  panel: '#FFFFFF',
  panel2: '#E9EBE4',
  line: '#DCDFD6',
  fg: '#0E1012',
  muted: '#62675F',
  lime: '#C9F31D',
  limeText: '#4F6E00',
  onLime: '#0B0C0E',
  orange: '#A35500', // brand orange, darkened so it reads as text on the light backgrounds (>= 4.5:1)
  red: '#E5484D',
  blue: '#2F95E0',
  body: '#C4C8BF',
  bodyHead: '#AEB3A8',
  manStroke: '#F3F4EF',
  cardTop: '#FFFFFF',
  cardBottom: '#FFFFFF',
  cardBorder: 'rgba(14,16,18,0.06)',
  chip: 'rgba(14,16,18,0.06)',
  chipBorder: 'rgba(14,16,18,0.05)',
  glass: 'rgba(255,255,255,0.72)',
  glassBorder: 'rgba(14,16,18,0.08)',
  hlTop: '#EAF7B4',
  hlBottom: '#FFFFFF',
  hlBorder: '#CFE37C',
  stageInner: '#E6F2B8',
  stageOuter: '#ECEEE7',
  limeSoft: 'rgba(190,235,30,0.28)',
  shadow: true,
};

export const radius = { card: 22, pill: 999, thumb: 14 };
