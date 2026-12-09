// Every number the rules use, in one place.
// Rule numbers match CONTEXT.md. Do not change without Codie.

export const RULES = {
  // Rule 1: clock-on
  clockOnFromMin: 5 * 60, // 5:00am
  clockOnToMin: 12 * 60, // 12:00pm
  jobMinMins: 30, // a stay this long is a job (rule 6 too)
  joinGapMins: 20, // short visits to the same site join

  // Rule 3: home arrival
  homeCutoffMin: 15 * 60, // 3:00pm

  // Day closer
  closerMin: 21 * 60 + 42, // 9:42pm

  // Rule 5: lunch
  lunchMins: 30,
  lunchAfterMins: 5 * 60,

  // Rule 10: pay (display only)
  ordinaryRate: 17.97,
  overtimeRate: 26.955,
  overtimeAfterMins: 7.6 * 60,

  // Rule 8: wholesalers
  wholesalerRadiusM: 60,
  wholesalerSearchM: 150, // how far from the stop Apple Maps results may be (big car parks)

  // Stop detection (not in the rules: tuning numbers)
  stopRadiusM: 120, // pings this close are one visit
  minStopMins: 2, // shorter than this is driving past
  placeSlackM: 30, // extra metres allowed when matching a saved place
  sameJobSiteM: 150, // back at an earlier job site = same job number
  driveKmh: 40, // leaving-time rule: drive time allowed
  estimateGapMins: 15, // bigger gap than this = "needs verifying"

  // "Start earlier?" (from the Muse tracker, spec 030). Offers only, never moves hours.
  earlyStartMinMins: 5, // a short unnamed stop this long or longer...
  earlyStartMaxMins: 29, // ...and no longer than this
  earlyStartMax: 3, // at most this many offered per day
  overnightM: 100, // first stop this close to last night's spot = slept there, skip
  foodFuelM: 40, // a servo, cafe or shop this close = not work, skip

  // Home-gap check (Muse tracker): home more than this long after leaving site = check finish
  homeLateMins: 60,
} as const;
