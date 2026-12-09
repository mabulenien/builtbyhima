// The 20 avatar icons (faceless BBH mannequins, made by the owner in Nano Banana, Dec 2026).
// A person's choice is an id ('m01'...'f10') or 'photo:<storage path>' for their own photo.
/* eslint-disable @typescript-eslint/no-require-imports */
export const AVATARS: Record<string, number> = {
  m01: require('../../assets/avatars/m01.jpg'),
  m02: require('../../assets/avatars/m02.jpg'),
  m03: require('../../assets/avatars/m03.jpg'),
  m04: require('../../assets/avatars/m04.jpg'),
  m05: require('../../assets/avatars/m05.jpg'),
  m06: require('../../assets/avatars/m06.jpg'),
  m07: require('../../assets/avatars/m07.jpg'),
  m08: require('../../assets/avatars/m08.jpg'),
  m09: require('../../assets/avatars/m09.jpg'),
  m10: require('../../assets/avatars/m10.jpg'),
  f01: require('../../assets/avatars/f01.jpg'),
  f02: require('../../assets/avatars/f02.jpg'),
  f03: require('../../assets/avatars/f03.jpg'),
  f04: require('../../assets/avatars/f04.jpg'),
  f05: require('../../assets/avatars/f05.jpg'),
  f06: require('../../assets/avatars/f06.jpg'),
  f07: require('../../assets/avatars/f07.jpg'),
  f08: require('../../assets/avatars/f08.jpg'),
  f09: require('../../assets/avatars/f09.jpg'),
  f10: require('../../assets/avatars/f10.jpg'),
};
export const MEN = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'];
export const WOMEN = ['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10'];
/** the image for an avatar id, or undefined (photo or unknown) */
export const avatarImage = (id?: string | null) => (id && AVATARS[id]) || undefined;
