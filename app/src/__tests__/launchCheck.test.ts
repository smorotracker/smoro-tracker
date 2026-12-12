// eslint-disable-next-line @typescript-eslint/no-require-imports
const { launchProblems } = require('../../scripts/launch-check');

const ready = {
  'src/services/purchases.ts': 'export const STORE_LIVE = true;',
  'src/config.ts': "export const PRIVACY_URL = 'https://smoro.example/privacy';",
  'src/components/map/shared.ts': "export const TILE_URL = 'https://server.arcgisonline.com/x/{z}/{y}/{x}?token=abc';",
};

test('a fully set up build passes', () => {
  expect(launchProblems(ready)).toEqual([]);
});

test('today\'s code is blocked, with one reason per missing item', () => {
  const p: string[] = launchProblems();
  expect(p.some((x) => x.includes('STORE_LIVE'))).toBe(true);
  expect(p.some((x) => x.includes('PRIVACY_URL'))).toBe(true);
  expect(p.some((x) => x.includes('ArcGIS'))).toBe(true);
  expect(p.some((x) => x.includes('permission text'))).toBe(false);
});

test('a non-https privacy link is not accepted', () => {
  expect(launchProblems({ ...ready, 'src/config.ts': "export const PRIVACY_URL = 'smoro.com';" })).toHaveLength(1);
});
