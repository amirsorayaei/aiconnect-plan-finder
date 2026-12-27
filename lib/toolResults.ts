// The JSON the tools return, and how the page reads it back to draw a receipt under an answer. Amounts are formatted
// here, so the model copies a price and never formats or adds one.

import { billFor, comparePlans, dollars, overagePerThousand, planById, upgradePoint } from './pricing.ts';
import type { Bill, PlanId } from './pricing.ts';

const billJson = (bill: Bill) => ({
  plan: bill.plan.name,
  deliveries: bill.deliveries,
  base_price: dollars(bill.baseCents),
  included_deliveries: bill.plan.included,
  extra_deliveries: bill.extra,
  extra_price_per_1000: overagePerThousand(bill.plan),
  extra_charge: dollars(bill.overageCents),
  total: dollars(bill.totalCents),
});

export type BillResult = ReturnType<typeof billJson>;

export const estimateResult = (plan: PlanId, deliveries: number) => ({ bill: billJson(billFor(planById(plan), deliveries)) });

export function compareResult(deliveries: number) {
  const { bills, cheapest, savingCents } = comparePlans(deliveries);
  return {
    deliveries,
    cheapest: cheapest.map((plan) => plan.name),
    saving_against_dearest: dollars(savingCents),
    bills: bills.map(billJson),
  };
}

export function upgradeResult(plan: PlanId) {
  const point = upgradePoint(plan);
  return point
    ? { upgrade_at: point.to.deliveries, bills: [billJson(point.from), billJson(point.to)] }
    : { upgrade_at: null, note: `${planById(plan).name} is the top plan, so there is no plan to move up to.` };
}

// The bills a tool result holds, or none for an error, a refusal or anything this page did not write.
export function billsIn(result: string | null): BillResult[] {
  try {
    const parsed = JSON.parse(result ?? '') as { bill?: BillResult; bills?: BillResult[] } | null;
    return parsed?.bills ?? (parsed?.bill ? [parsed.bill] : []);
  } catch {
    return [];
  }
}
