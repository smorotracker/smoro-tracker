// Rough tax estimate for an Australian resident (2026-27 rates, low income offset,
// Medicare levy). Display only: this never touches the hours rules.

/** Yearly tax on taxable income (resident, 2026-27). */
export function yearlyTax(income: number): number {
  const brackets: [number, number][] = [
    [18_200, 0],
    [45_000, 0.15],
    [135_000, 0.3],
    [190_000, 0.37],
    [Infinity, 0.45],
  ];
  let tax = 0;
  let low = 0;
  for (const [top, rate] of brackets) {
    if (income > low) tax += (Math.min(income, top) - low) * rate;
    low = top;
  }
  // Low income tax offset.
  let lito = 0;
  if (income <= 37_500) lito = 700;
  else if (income <= 45_000) lito = 700 - (income - 37_500) * 0.05;
  else if (income <= 66_667) lito = 325 - (income - 45_000) * 0.015;
  tax = Math.max(0, tax - lito);
  // Medicare levy 2%, phased in above the low income threshold.
  const medThreshold = 27_222;
  const medicare = income <= medThreshold ? 0 : Math.min(income * 0.02, (income - medThreshold) * 0.1);
  return Math.round(tax + medicare);
}

/** Take-home pay for a week, from gross weekly pay (as if every week were like this one). */
export function weeklyTakeHome(grossWeekly: number): number {
  const year = grossWeekly * 52;
  return Math.max(0, (year - yearlyTax(year)) / 52);
}

/** Tax-time estimate: this year's pay so far, scaled to a full year. */
export function taxTime(yearGross: number, weeksSoFar: number) {
  if (weeksSoFar < 1 || yearGross <= 0) return null;
  const fullYear = (yearGross / weeksSoFar) * 52;
  const tax = yearlyTax(fullYear);
  return { fullYear, tax, soFar: tax * (weeksSoFar / 52) };
}
