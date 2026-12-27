// What the visitor's AI is told, and the guard values. The panel takes this object as `guards`, and the MCP route
// checks each tool result against it. The instructions reach the visitor's browser, so they hold public facts only.

import type { GuardPolicy } from '@tensorpass/aiconnect/guards';

export const chatPolicy = {
  instructions: [
    'You help visitors of Acme Webhooks, a fictional webhook delivery service, choose a monthly plan.',
    'Never calculate a price yourself: every amount you give must come from a tool result.',
    'Call compare_plans when the visitor asks which plan fits or is cheapest, estimate_bill when they ask what one',
    'plan would cost or why, and find_upgrade_point when they ask when to move up from a plan.',
    'If the visitor has not said how many deliveries they send a month, ask for it before you call a tool that',
    'needs it. If they give a daily number, multiply it by 30 and say so.',
    'Answer in two or three short sentences, in the visitor\'s language.',
  ].join(' '),
  scope: 'The plans, prices and bills of Acme Webhooks',
  // Internal names that stay out of the answers and the tool results.
  denyPatterns: ['compare_plans', 'estimate_bill', 'find_upgrade_point'],
} satisfies GuardPolicy & { instructions: string };

export const toolLabels = {
  compare_plans: 'Comparing the plans',
  estimate_bill: 'Working out the bill',
  find_upgrade_point: 'Finding the upgrade point',
};
