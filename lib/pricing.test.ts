// Bills at each allowance's edge, ties, and the upgrade points against a brute force search.

import assert from 'node:assert/strict';
import test from 'node:test';
import { billFor, comparePlans, PLANS, planById, upgradePoint } from './pricing.ts';

const total = (id: 'starter' | 'growth' | 'scale', deliveries: number) => billFor(planById(id), deliveries).totalCents;

test('a plan costs its base price up to and including its allowance', () => {
  for (const plan of PLANS) {
    assert.equal(billFor(plan, 0).totalCents, plan.base / 10);
    assert.equal(billFor(plan, plan.included).totalCents, plan.base / 10);
    assert.equal(billFor(plan, plan.included).extra, 0);
  }
});

test('extra deliveries are billed one by one, and the total is rounded to the cent', () => {
  assert.equal(total('starter', 40_000), 10_900);
  assert.equal(total('growth', 80_000), 11_900);
  assert.equal(total('scale', 1_000_000), 99_900);
  assert.equal(total('starter', 10_001), 1_900, '0.3 cents round down');
  assert.equal(total('starter', 10_002), 1_901, '0.6 cents round up');
});

test('the lines of a bill add up to its total', () => {
  for (const plan of PLANS) {
    for (let deliveries = 0; deliveries < 200_000; deliveries += 331) {
      const bill = billFor(plan, deliveries);
      assert.equal(bill.baseCents + bill.overageCents, bill.totalCents);
    }
  }
});

test('the comparison names the cheapest plan, and both plans of a tie', () => {
  const names = (deliveries: number) => comparePlans(deliveries).cheapest.map((plan) => plan.id);
  assert.deepEqual(names(5_000), ['starter']);
  assert.deepEqual(names(40_000), ['growth']);
  assert.deepEqual(names(95_000), ['growth', 'scale']);
  assert.deepEqual(names(120_000), ['scale']);
  assert.equal(comparePlans(40_000).savingCents, 14_900 - 5_900);
});

test('the upgrade point is the first volume at which the next plan is billed less', () => {
  for (const [from, to] of [['starter', 'growth'], ['growth', 'scale']] as const) {
    let first = 0;
    while (total(to, first) >= total(from, first)) {
      first += 1;
    }
    assert.equal(upgradePoint(from)?.to.deliveries, first);
  }
  assert.equal(upgradePoint('starter')?.to.deliveries, 23_335);
  assert.equal(upgradePoint('growth')?.to.deliveries, 95_003);
  assert.equal(upgradePoint('scale'), null);
});
