// The bills behind an answer, drawn from the tool's own result under the model's words. The visitor can check the
// answer against numbers the model had no hand in.

import type { ChatTurn } from '@tensorpass/aiconnect-react';
import { count } from '../lib/pricing.ts';
import { billsIn } from '../lib/toolResults.ts';
import type { BillResult } from '../lib/toolResults.ts';

// The same bill can come back from two tools in one turn, and is drawn once.
function billsOf(turn: ChatTurn): BillResult[] {
  const bills = turn.tools.flatMap((tool) => billsIn(tool.result));
  return [...new Map(bills.map((bill) => [`${bill.plan} ${bill.deliveries}`, bill])).values()];
}

export function BillReceipt({ turn }: { turn: ChatTurn }) {
  const bills = billsOf(turn);
  if (!bills.length) {
    return null;
  }
  return (
    <ul className="receipt" aria-label="Bills worked out by this site">
      {bills.map((bill) => (
        <li key={`${bill.plan} ${bill.deliveries}`}>
          <i className={`swatch ${bill.plan.toLowerCase()}`} />
          <span>{bill.plan} at {count(bill.deliveries)}</span>
          <strong>{bill.total}</strong>
          <small>{bill.extra_deliveries
            ? `${bill.base_price} + ${bill.extra_charge} for ${count(bill.extra_deliveries)} extra`
            : `Within the ${count(bill.included_deliveries)} included`}</small>
        </li>
      ))}
    </ul>
  );
}
