// The app pictures (Dec 22): our BBH man and woman, drawn on the brand ink background (Nano Banana,
// prompts in bbh/app-visuals). A name with a man and a woman version follows the person's sex.

export const VISUALS = {
  'before-photo': { m: require('../../assets/visuals/before-photo-m.jpg'), f: require('../../assets/visuals/before-photo-f.jpg') },
  'chat-empty': { m: require('../../assets/visuals/chat-empty-m.jpg'), f: require('../../assets/visuals/chat-empty-f.jpg') },
  'checkin': { m: require('../../assets/visuals/checkin-m.jpg'), f: require('../../assets/visuals/checkin-f.jpg') },
  'community-empty': { m: require('../../assets/visuals/community-empty.jpg'), f: require('../../assets/visuals/community-empty.jpg') },
  'day-100': { m: require('../../assets/visuals/day-100-m.jpg'), f: require('../../assets/visuals/day-100-f.jpg') },
  'error': { m: require('../../assets/visuals/error.jpg'), f: require('../../assets/visuals/error.jpg') },
  'goal-fat': { m: require('../../assets/visuals/goal-fat-m.jpg'), f: require('../../assets/visuals/goal-fat-f.jpg') },
  'goal-fit': { m: require('../../assets/visuals/goal-fit-m.jpg'), f: require('../../assets/visuals/goal-fit-f.jpg') },
  'goal-muscle': { m: require('../../assets/visuals/goal-muscle-m.jpg'), f: require('../../assets/visuals/goal-muscle-f.jpg') },
  'health': { m: require('../../assets/visuals/health-m.jpg'), f: require('../../assets/visuals/health-f.jpg') },
  'how-hima': { m: require('../../assets/visuals/how-hima-m.jpg'), f: require('../../assets/visuals/how-hima-f.jpg') },
  'how-own': { m: require('../../assets/visuals/how-own-m.jpg'), f: require('../../assets/visuals/how-own-f.jpg') },
  'meals-empty': { m: require('../../assets/visuals/meals-empty.jpg'), f: require('../../assets/visuals/meals-empty.jpg') },
  'notifications': { m: require('../../assets/visuals/notifications-m.jpg'), f: require('../../assets/visuals/notifications-f.jpg') },
  'offline': { m: require('../../assets/visuals/offline.jpg'), f: require('../../assets/visuals/offline.jpg') },
  'plans-hima': { m: require('../../assets/visuals/plans-hima-m.jpg'), f: require('../../assets/visuals/plans-hima-f.jpg') },
  'plans-self': { m: require('../../assets/visuals/plans-self-m.jpg'), f: require('../../assets/visuals/plans-self-f.jpg') },
  'rest-day': { m: require('../../assets/visuals/rest-day-m.jpg'), f: require('../../assets/visuals/rest-day-f.jpg') },
  'water-empty': { m: require('../../assets/visuals/water-empty.jpg'), f: require('../../assets/visuals/water-empty.jpg') },
  'workout-done': { m: require('../../assets/visuals/workout-done-m.jpg'), f: require('../../assets/visuals/workout-done-f.jpg') },
} as const;

export type VisualName = keyof typeof VISUALS;
