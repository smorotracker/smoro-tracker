// Every number the rules use, in one place.
// Rule numbers match CONTEXT.md. Change only with the product owner's OK.
// Pay rates, overtime and lunch length are each person's own (Profile), not here.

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

  // Rule 5: lunch (length is set in Profile › Work week)
  lunchAfterMins: 5 * 60,

  // Rule 8: wholesalers
  wholesalerRadiusM: 60,

  // Stop detection (not in the rules: tuning numbers)
  stopRadiusM: 120, // pings this close are one visit
  minStopMins: 2, // shorter than this is driving past
  placeSlackM: 30, // extra metres allowed when matching a saved place
  sameJobSiteM: 150, // back at an earlier job site = same job number
  driveKmh: 40, // leaving-time rule: drive time allowed
  estimateGapMins: 15, // bigger gap than this = "needs verifying"
  maxAccuracyM: 100, // GPS fixes fuzzier than this are ignored (Muse Spec 017 idea)
} as const;
