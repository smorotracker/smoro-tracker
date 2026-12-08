// Smoro look: dark navy with a light-blue accent, matched to codie's web app screenshots (8 Dec 2026).
// Key names are kept from the first (orange) theme so every screen picks the new look up.
export const colors = {
  orange: '#7DD3FC', // accent (light blue)
  orangeSoft: '#1F2A36', // accent pill background
  black: '#0A0F15', // darkest: Replay button, banners
  silver: '#2A3644', // dividers
  bg: '#0E141B',
  card: '#18212B',
  text: '#FFFFFF',
  sub: '#8A97A6',
  line: '#263241',
  green: '#7DD3FC',
  greenSoft: '#1F2A36',
  amber: '#FFC266',
  amberSoft: '#3A2E14',
  mapLand: '#EBEBEB',
  mapRoad: '#FFFFFF',
  mapWater: '#D6DEE4',
  route: '#3E5468', // route line on the pale map
  pill: '#1F2A36',
};

export const radius = 28;

/** "7:30 am" */
export const clock = (fmt: string) => fmt.replace(/(am|pm)$/, ' $1');

/** "7h 41m", "0h 1m" */
export function hm(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
