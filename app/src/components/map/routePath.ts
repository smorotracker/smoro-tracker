// Route line shape, copied exactly from codie's spec ("Draw, then sweep", 8 Dec 2026).
// The line goes through every job dot in time order. Each leg gets one small seeded
// sideways bend, then everything is smoothed into one curve. Same seed = same shape.

export type Pt = { x: number; y: number };

export function seededRandom(seedStr: string) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** bend: 0.22 default, 0.15 subtle, never above 0.35. */
export function buildRoutePath(jobs: Pt[], seed: string, bend = 0.22): string {
  if (jobs.length < 2) return '';
  const rand = seededRandom(seed);
  const pts: Pt[] = [jobs[0]];
  for (let i = 0; i < jobs.length - 1; i++) {
    const a = jobs[i],
      b = jobs[i + 1];
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    if (len > 24) {
      const nx = -dy / len,
        ny = dx / len;
      const off = (rand() * 2 - 1) * bend * len;
      const t = 0.4 + rand() * 0.2;
      pts.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
    }
    pts.push(b);
  }
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[i + 2] ?? p2;
    d += ` C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return d;
}

/**
 * Length of a path made by buildRoutePath (M then C segments), by sampling each curve.
 * React Native SVG has no reliable pathLength="1000", so the animation scales its
 * 1000-unit numbers by this length instead. The result on screen is the same.
 */
export function routeLength(d: string): number {
  const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number) ?? [];
  if (nums.length < 2) return 0;
  let x = nums[0],
    y = nums[1],
    total = 0;
  for (let i = 2; i + 5 < nums.length + 0; i += 6) {
    const [c1x, c1y, c2x, c2y, ex, ey] = nums.slice(i, i + 6);
    let px = x,
      py = y;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24,
        u = 1 - t;
      const qx = u * u * u * x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex;
      const qy = u * u * u * y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey;
      total += Math.hypot(qx - px, qy - py);
      px = qx;
      py = qy;
    }
    x = ex;
    y = ey;
  }
  return total;
}
