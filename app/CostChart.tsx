// The three plans as cost lines, with the cheapest stretch of each drawn heavy. A range input lies over the whole
// plot, so the volume is set by dragging anywhere on it or with the arrow keys. The lines stretch with the page, and
// the labels are HTML placed in percentages, so text keeps its size on a phone.

import type { CSSProperties } from 'react';
import { count, dollars, PLANS } from '../lib/pricing.ts';
import type { Comparison, Plan } from '../lib/pricing.ts';

const MAX_X = 200_000;
const MAX_Y = 240;
const X_TICKS = [0, 50_000, 100_000, 150_000, 200_000];
// How far one arrow key moves the volume.
const STEP = 500;
const Y_TICKS = [0, 50, 100, 150, 200];

const costAt = (plan: Plan, x: number) => (plan.base + Math.max(0, x - plan.included) * plan.overage) / 1000;
// Where a plan's line leaves the plot: through its top, or at its right edge.
const endOf = (plan: Plan) => Math.min(MAX_X, plan.included + (MAX_Y * 1000 - plan.base) / plan.overage);
// The exact crossing of a plan with the next one up, whose price is still flat there.
const crossing = (plan: Plan, next: Plan) => plan.included + (next.base - plan.base) / plan.overage;

const left = (x: number) => `${(x / MAX_X) * 100}%`;
const top = (y: number) => `${(1 - y / MAX_Y) * 100}%`;
const at = (x: number, y: number): CSSProperties => ({ left: left(x), top: top(y) });

function line(plan: Plan, from: number, to: number): string {
  const xs = [from, ...(plan.included > from && plan.included < to ? [plan.included] : []), to];
  return xs.map((x) => `${x / 1000},${MAX_Y - costAt(plan, x)}`).join(' ');
}

// The stretch over which each plan is the cheapest.
const CHEAPEST = PLANS.map((plan, index) => ({
  plan,
  from: index ? crossing(PLANS[index - 1], plan) : 0,
  to: PLANS[index + 1] ? crossing(plan, PLANS[index + 1]) : MAX_X,
}));

interface CostChartProps {
  deliveries: number;
  comparison: Comparison;
  onChange: (deliveries: number) => void;
}

export function CostChart({ deliveries, comparison, onChange }: CostChartProps) {
  const onPlot = deliveries <= MAX_X;
  // The input holds only multiples of STEP on the chart, so it says the value it holds. The heading says the exact one.
  const held = Math.min(Math.round(deliveries / STEP) * STEP, MAX_X);
  const [best] = comparison.cheapest;
  const bestCost = costAt(best, deliveries);
  return (
    <figure className="chart">
      <div className="plot">
        {Y_TICKS.map((y) => <span key={y} className="tick-y" style={{ top: top(y) }}>${y}</span>)}
        <svg viewBox={`0 0 ${MAX_X / 1000} ${MAX_Y}`} preserveAspectRatio="none" aria-hidden="true">
          {Y_TICKS.map((y) => <line key={y} className="grid" x1="0" x2={MAX_X / 1000} y1={MAX_Y - y} y2={MAX_Y - y} />)}
          {PLANS.map((plan) => (
            <polyline key={plan.id} className={`cost ${plan.id}`} points={line(plan, 0, endOf(plan))} />
          ))}
          {CHEAPEST.map(({ plan, from, to }) => (
            <polyline key={plan.id} className={`cost best ${plan.id}`} points={line(plan, from, to)} />
          ))}
        </svg>
        {PLANS.map((plan) => (
          <span key={plan.id} className={`line-name ${endOf(plan) < MAX_X ? 'at-top' : 'at-right'}`}
            style={at(endOf(plan), costAt(plan, endOf(plan)))}>
            <i className={`swatch ${plan.id}`} />{plan.name}
          </span>
        ))}
        {onPlot && (
          <>
            <span className="cursor" style={{ left: left(deliveries) }} />
            {comparison.bills.filter((bill) => costAt(bill.plan, deliveries) <= MAX_Y).map(({ plan }) => (
              <span key={plan.id} className={`dot ${plan.id}`} style={at(deliveries, costAt(plan, deliveries))} />
            ))}
            <output className={deliveries > MAX_X * 0.8 ? 'price flipped' : 'price'} style={at(deliveries, bestCost)}>
              {dollars(comparison.bills.find((bill) => bill.plan === best)!.totalCents)}
            </output>
          </>
        )}
        <input type="range" min={0} max={MAX_X} step={STEP} value={held}
          aria-label="Deliveries a month, on the chart" aria-valuetext={`${count(held)} deliveries${onPlot ? '' : ', the end of the chart'}`}
          onChange={(event) => onChange(Number(event.target.value))} />
      </div>
      <div className="ticks-x" aria-hidden="true">
        {X_TICKS.map((x) => <span key={x} style={{ left: left(x) }}>{x ? `${x / 1000}k` : '0'}</span>)}
      </div>
      <figcaption>
        {onPlot
          ? 'Monthly cost by deliveries. The heavy line is the cheapest plan. Drag across the chart to change the volume.'
          : `The chart stops at ${count(MAX_X)} deliveries. The table below covers your volume.`}
      </figcaption>
    </figure>
  );
}
