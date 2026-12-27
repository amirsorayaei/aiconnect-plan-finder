// The price list and all of its arithmetic. The page, the MCP tools and the tests share this file, so the number the
// chat gives is the number the page shows. Amounts are whole tenths of a cent, which keeps floats out of the bill.

export const PLAN_IDS = ['starter', 'growth', 'scale'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface Plan {
  id: PlanId;
  name: string;
  // The monthly price, in tenths of a cent.
  base: number;
  // Deliveries the monthly price covers.
  included: number;
  // The price of each delivery past `included`, in tenths of a cent. 3 is $3 per 1,000 deliveries.
  overage: number;
}

export const PLANS: readonly Plan[] = [
  { id: 'starter', name: 'Starter', base: 19_000, included: 10_000, overage: 3 },
  { id: 'growth', name: 'Growth', base: 59_000, included: 50_000, overage: 2 },
  { id: 'scale', name: 'Scale', base: 149_000, included: 150_000, overage: 1 },
];

// The most deliveries a tool or the page's field accepts. The chart stops earlier.
export const MAX_DELIVERIES = 10_000_000;

export const planById = (id: PlanId): Plan => PLANS.find((plan) => plan.id === id)!;

// A bill is rounded once, on its total, half a cent up.
const toCents = (tenths: number) => Math.floor((tenths + 5) / 10);

export const dollars = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
  .format(cents / 100);
export const count = (value: number) => value.toLocaleString('en-US');
export const overagePerThousand = (plan: Plan) => dollars(plan.overage * 100);

export interface Bill {
  plan: Plan;
  deliveries: number;
  extra: number;
  baseCents: number;
  overageCents: number;
  totalCents: number;
}

export function billFor(plan: Plan, deliveries: number): Bill {
  const extra = Math.max(0, deliveries - plan.included);
  const baseCents = toCents(plan.base);
  const totalCents = toCents(plan.base + extra * plan.overage);
  return { plan, deliveries, extra, baseCents, overageCents: totalCents - baseCents, totalCents };
}

export interface Comparison {
  bills: Bill[];
  // Every plan that shares the lowest total, so a tie is reported as one.
  cheapest: Plan[];
  // What the cheapest plan saves against the dearest one.
  savingCents: number;
}

export function comparePlans(deliveries: number): Comparison {
  const bills = PLANS.map((plan) => billFor(plan, deliveries));
  const totals = bills.map((bill) => bill.totalCents);
  const lowest = Math.min(...totals);
  return {
    bills,
    cheapest: bills.filter((bill) => bill.totalCents === lowest).map((bill) => bill.plan),
    savingCents: Math.max(...totals) - lowest,
  };
}

export interface UpgradePoint {
  from: Bill;
  to: Bill;
}

// The first delivery count at which the next plan's bill is lower, both as billed. Rounding can tie the two bills for
// a delivery or two past the exact crossing, so the search steps on from there until the rounded totals differ.
// The top plan has nothing above it, and gives null.
export function upgradePoint(id: PlanId): UpgradePoint | null {
  const plan = planById(id);
  const next = PLANS[PLANS.indexOf(plan) + 1];
  if (!next) {
    return null;
  }
  let deliveries = plan.included + Math.floor((next.base - plan.base) / plan.overage);
  while (billFor(next, deliveries).totalCents >= billFor(plan, deliveries).totalCents) {
    deliveries += 1;
  }
  return { from: billFor(plan, deliveries), to: billFor(next, deliveries) };
}
