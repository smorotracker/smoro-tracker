import { buildRoutePath, routeLength } from '../routePath';

const jobs = [
  { x: 20, y: 200 },
  { x: 120, y: 60 },
  { x: 260, y: 150 },
  { x: 300, y: 40 },
];

test('same seed gives the same shape', () => {
  expect(buildRoutePath(jobs, 'a|b|c|d')).toBe(buildRoutePath(jobs, 'a|b|c|d'));
  expect(buildRoutePath(jobs, 'a|b|c|d')).not.toBe(buildRoutePath(jobs, 'x|y|z|w'));
});

test('goes through every job dot in order', () => {
  const d = buildRoutePath(jobs, 's');
  expect(d.startsWith('M20 200')).toBe(true);
  let from = 0;
  for (const j of jobs.slice(1)) {
    const at = d.indexOf(` ${j.x} ${j.y}`, from);
    expect(at).toBeGreaterThan(from);
    from = at;
  }
});

test('fewer than two jobs draws nothing', () => {
  expect(buildRoutePath([{ x: 1, y: 1 }], 's')).toBe('');
});

test('length is at least the straight-line distance through the dots', () => {
  const straight = jobs.slice(1).reduce((s, j, i) => s + Math.hypot(j.x - jobs[i].x, j.y - jobs[i].y), 0);
  const len = routeLength(buildRoutePath(jobs, 's'));
  expect(len).toBeGreaterThanOrEqual(straight - 1);
  expect(len).toBeLessThan(straight * 1.6);
});
