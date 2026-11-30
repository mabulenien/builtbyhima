// Exercise demos: two drawings of the BuiltByHima character per exercise
// (start and end position). The app glides between them in a loop.
// To add an exercise: drop four images in assets/brand/exercises
// (m-<id>-1, m-<id>-2, f-<id>-1, f-<id>-2) and add one entry here.

import type { Exercise } from './sample';

export type Demo = {
  /** width / height of the frames */
  ratio: number;
  m: [number, number];
  f: [number, number];
};

export const demos: Record<string, Demo> = {
  'shoulder-press': {
    ratio: 1,
    m: [require('../../assets/brand/exercises/m-press-1.jpg'), require('../../assets/brand/exercises/m-press-2.jpg')],
    f: [require('../../assets/brand/exercises/f-press-1.jpg'), require('../../assets/brand/exercises/f-press-2.jpg')],
  },
  'push-up': {
    ratio: 16 / 9,
    m: [require('../../assets/brand/exercises/m-pushup-1.jpg'), require('../../assets/brand/exercises/m-pushup-2.jpg')],
    f: [require('../../assets/brand/exercises/f-pushup-1.jpg'), require('../../assets/brand/exercises/f-pushup-2.jpg')],
  },
};

/** Exercises that already have a demo. They are shown in the library on the Train tab. */
export const library: Exercise[] = [
  {
    id: 'shoulder-press',
    en: 'Dumbbell shoulder press',
    ar: 'ضغط الكتف بالدمبل',
    sets: 3,
    reps: '10',
    primary: 'delts',
    secondary: 'arms',
    last: [
      { kg: 12.5, reps: 10 },
      { kg: 12.5, reps: 9 },
      { kg: 12.5, reps: 8 },
    ],
  },
  {
    id: 'push-up',
    en: 'Push-up',
    ar: 'الضغط',
    sets: 3,
    reps: '12',
    primary: 'chest',
    secondary: 'arms',
    bodyweight: true,
    last: [
      { kg: 0, reps: 12 },
      { kg: 0, reps: 10 },
      { kg: 0, reps: 9 },
    ],
  },
];
