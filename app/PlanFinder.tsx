'use client';

// The client boundary: the volume the visitor sets, everything drawn from it, and the chat. The chat's button hands
// that volume to the visitor's AI as a question, so nobody types it twice.

import { useRef, useState } from 'react';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiChatPanel, AiConnectProvider } from '@tensorpass/aiconnect-react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { chatPolicy, toolLabels } from '../lib/chatPolicy.ts';
import { comparePlans, count, dollars, MAX_DELIVERIES, overagePerThousand } from '../lib/pricing.ts';
import type { Bill, Comparison } from '../lib/pricing.ts';
import { BillReceipt } from './BillReceipt.tsx';
import { CostChart } from './CostChart.tsx';

const SUGGESTIONS = [
  'I send 3,000 webhooks a day. Which plan fits?',
  'When should I move up from Starter?',
  'Why would Growth cost me $119?',
];

const ROWS: { label: string; value: (bill: Bill) => string }[] = [
  { label: 'Base price', value: (bill) => dollars(bill.baseCents) },
  { label: 'Included', value: (bill) => count(bill.plan.included) },
  { label: 'Each extra 1,000', value: (bill) => overagePerThousand(bill.plan) },
  { label: 'Your extra', value: (bill) => count(bill.extra) },
  { label: 'Extra charge', value: (bill) => dollars(bill.overageCents) },
];

// The site key is public, so it may ship in the bundle. Without one the chat still runs on AI Wallet or OpenRouter.
// OpenRouter's free router keeps the demo free for a visitor with no credits. It picks among free models that can call
// tools. The SDK's default, openrouter/auto, bills the visitor's credits.
const createClient = () => new AiConnect({
  siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY,
  openRouterModel: 'openrouter/free',
});

function headline({ cheapest }: Comparison, deliveries: number): string {
  const names = cheapest.map((plan) => plan.name).join(' and ');
  return `${names} ${cheapest.length > 1 ? 'cost the same' : 'is cheapest'} at ${count(deliveries)} deliveries a month`;
}

export function PlanFinder() {
  const [client] = useState(createClient);
  const chat = useRef<AiModuleHandle>(null);
  const [deliveries, setDeliveries] = useState(40_000);
  // What the field holds while it differs from `deliveries`: an empty field, or text that is no volume. The page
  // keeps the last volume it understood, and never guesses one from the rest.
  const [draft, setDraft] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const invalid = Boolean(draft);
  const comparison = comparePlans(deliveries);

  const type = (text: string) => {
    // Commas move as the visitor types, so they are read past. Any other character makes the text invalid.
    const digits = text.replaceAll(',', '').trim();
    const understood = /^\d+$/.test(digits) && Number(digits) <= MAX_DELIVERIES;
    setDraft(understood ? null : text);
    if (understood) {
      setDeliveries(Number(digits));
    }
  };

  const drag = (value: number) => {
    setDraft(null);
    setDeliveries(value);
  };

  const ask = () => {
    if (invalid) {
      field.current?.focus();
      return;
    }
    chat.current?.ask(
      `I send ${count(deliveries)} webhook deliveries a month. Which plan should I take, and when would I outgrow it?`,
    );
  };

  return (
    <AiConnectProvider client={client} locale="en">
      <h1 aria-live="polite">{headline(comparison, deliveries)}</h1>

      <div className="controls">
        <label htmlFor="deliveries">Deliveries a month</label>
        <input ref={field} id="deliveries" inputMode="numeric" autoComplete="off" value={draft ?? count(deliveries)}
          aria-invalid={invalid} aria-describedby={invalid ? 'deliveries-error' : undefined}
          onChange={(event) => type(event.target.value)} onBlur={() => !invalid && setDraft(null)} />
        <button type="button" onClick={ask}>Ask my AI about this volume</button>
        {invalid && (
          <p id="deliveries-error" role="alert">Enter a whole number up to {count(MAX_DELIVERIES)}, such as 40,000.</p>
        )}
      </div>

      <CostChart deliveries={deliveries} comparison={comparison} onChange={drag} />

      <table>
        <caption>What {count(deliveries)} deliveries cost on each plan</caption>
        <thead>
          <tr>
            <td />
            {comparison.bills.map(({ plan }) => (
              <th key={plan.id} scope="col"><i className={`swatch ${plan.id}`} />{plan.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {comparison.bills.map((bill) => <td key={bill.plan.id}>{row.value(bill)}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {comparison.bills.map((bill) => (
              <td key={bill.plan.id}>
                {dollars(bill.totalCents)}
                {comparison.cheapest.includes(bill.plan) && <span className="cheapest">Cheapest</span>}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>

      <AiChatPanel
        ref={chat}
        mcp="/api/mcp"
        system={chatPolicy.instructions}
        guards={chatPolicy}
        title="Plan assistant"
        intro="Ask which plan fits. Your own AI answers, and this site does the math."
        launcherLabel="Open the plan assistant"
        suggestions={SUGGESTIONS}
        toolLabels={toolLabels}
        renderToolResults={(turn) => <BillReceipt turn={turn} />}
        credit
      />
    </AiConnectProvider>
  );
}
