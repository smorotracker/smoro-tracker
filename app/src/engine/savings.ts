import { addDays, daysBetween } from './time';

// Savings: a goal (what you want), turned into a plan using your real hours and pay.
// Tax is a rough estimate for an Australian resident (2026-27 rates, low income offset,
// Medicare levy). Display only: this never touches the hours rules.

export type Goal = {
  id: string;
  name: string; // "Car", "Ute deposit"
  target: number; // dollars
  saved: number; // dollars put away so far
  by?: string; // optional date to reach it, "2027-06-30"
  plan?: PlanKind; // the plan they picked
  made: string; // day the goal was made
};

export type PlanKind = 'steady' | 'overtime' | 'percent';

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

export type Income = {
  grossWeekly: number; // average gross pay a week, from tracked hours
  overtimeWeekly: number; // part of that from overtime
  weeksTracked: number; // how many weeks the average is from
};

export type Plan = {
  kind: PlanKind;
  title: string;
  weekly: number; // dollars a week to put away
  share: number; // part of take-home pay (0.2 = 20%)
  weeks: number; // weeks to reach the goal (Infinity if it never will)
  doneBy: string | null; // day it's reached
  meetsDate: boolean | null; // null when there's no date
};

const STARTER_PERCENT = 0.2;

export function plans(goal: Goal, inc: Income, today: string): Plan[] {
  const left = Math.max(0, goal.target - goal.saved);
  const take = weeklyTakeHome(inc.grossWeekly);
  const weeksToDate = goal.by ? Math.max(1, daysBetween(today, goal.by) / 7) : null;

  const make = (kind: PlanKind, title: string, weekly: number): Plan => {
    const weeks = left === 0 ? 0 : weekly > 0 ? Math.ceil(left / weekly) : Infinity;
    return {
      kind,
      title,
      weekly,
      share: take > 0 ? weekly / take : 0,
      weeks,
      doneBy: isFinite(weeks) ? addDays(today, weeks * 7) : null,
      meetsDate: weeksToDate === null ? null : weeks <= Math.ceil(weeksToDate),
    };
  };

  // Overtime pay after tax, at the same average rate as the rest.
  const otTake = inc.grossWeekly > 0 ? inc.overtimeWeekly * (take / inc.grossWeekly) : 0;

  return [
    weeksToDate !== null
      ? make('steady', 'Same amount each week', Math.ceil(left / weeksToDate))
      : make('steady', 'Same amount each week', Math.ceil(take * STARTER_PERCENT)),
    make('percent', `${Math.round(STARTER_PERCENT * 100)}% of each pay`, take * STARTER_PERCENT),
    make('overtime', 'Save all your overtime', otTake),
  ];
}

/**
 * The plan to suggest: with a date, the one that gets there in time and asks the least each week;
 * without one, the steady plan. Never suggests a plan that takes over half your pay.
 */
export function bestPlan(list: Plan[]): Plan {
  const ok = list.filter((p) => p.weekly > 0 && isFinite(p.weeks) && p.share <= 0.5);
  const inTime = ok.filter((p) => p.meetsDate !== false).sort((a, b) => a.weekly - b.weekly);
  if (inTime.length && list[0].meetsDate !== null) return inTime[0];
  return ok.find((p) => p.kind === 'steady') ?? ok[0] ?? list[0];
}

/** Hours of work a dollar amount is worth, after tax. */
export function hoursOfWork(amount: number, inc: Income, paidMinsWeekly: number): number {
  const take = weeklyTakeHome(inc.grossWeekly);
  if (take <= 0 || paidMinsWeekly <= 0) return 0;
  return amount / (take / (paidMinsWeekly / 60));
}
