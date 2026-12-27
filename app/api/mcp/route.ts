// The site's MCP server. The visitor's model calls these tools from the chat, and any other MCP client can too, since
// the prices are public. Each POST gets a new server and transport, so there is no session to keep.
// Imports are relative, with extensions, so `npm test` loads this file in plain Node.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { checkToolResult } from '@tensorpass/aiconnect/guards';
import { z } from 'zod';
import { chatPolicy } from '../../../lib/chatPolicy.ts';
import { MAX_DELIVERIES, PLAN_IDS } from '../../../lib/pricing.ts';
import { createRateLimit, tooManyRequests, visitorAddress } from '../../../lib/rateLimit.mjs';
import { compareResult, estimateResult, upgradeResult } from '../../../lib/toolResults.ts';

const MAX_BODY_BYTES = 16_384;
const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
// Counted in this process's memory. A site that runs several copies needs a shared store.
const rateLimit = createRateLimit({ limit: 60, windowMs: 60_000 });

// Models sometimes send a number as text, such as "40000" or "40,000". Any other text, such as "1,5", stays as it
// came, and the schema answers it with an error the model reads.
const numberFromText = (value: unknown) => (
  typeof value === 'string' && /^(\d+|\d{1,3}(,\d{3})+)$/.test(value.trim())
    ? Number(value.replaceAll(',', '')) : value
);

const deliveries = z.preprocess(numberFromText, z.number().int().min(0).max(MAX_DELIVERIES))
  .describe('Webhook deliveries in one month, as a whole number. Convert a daily or yearly figure to a month first.');
const plan = z.enum(PLAN_IDS)
  .describe('starter is the smallest plan, growth the middle one and scale the largest.');

function answer(result: object) {
  const text = JSON.stringify(result);
  return checkToolResult(text, chatPolicy).ok
    ? { content: [{ type: 'text' as const, text }] }
    : { content: [{ type: 'text' as const, text: 'This result is not available.' }], isError: true };
}

function pricingServer(): McpServer {
  const server = new McpServer({ name: 'acme-webhooks-pricing', version: '0.1.0' });
  server.registerTool('compare_plans', {
    title: 'Compare the plans',
    description: 'Work out the monthly bill on every plan for one volume and name the cheapest. Use it for "which '
      + 'plan should I take". cheapest holds two names when two plans cost the same.',
    inputSchema: { monthly_deliveries: deliveries },
    annotations: READ_ONLY,
  }, async ({ monthly_deliveries }) => answer(compareResult(monthly_deliveries)));

  server.registerTool('estimate_bill', {
    title: 'Estimate a bill',
    description: 'Itemize the monthly bill on one plan: base price, included deliveries, extra deliveries and total. '
      + 'Use it when the visitor names a plan or asks why a bill is what it is.',
    inputSchema: { plan, monthly_deliveries: deliveries },
    annotations: READ_ONLY,
  }, async ({ plan: id, monthly_deliveries }) => answer(estimateResult(id, monthly_deliveries)));

  server.registerTool('find_upgrade_point', {
    title: 'Find the upgrade point',
    description: 'Find the monthly volume at which the next plan up becomes cheaper than the given one, with both '
      + 'bills at that volume. upgrade_at is null for the top plan, which has no plan above it.',
    inputSchema: { plan },
    annotations: READ_ONLY,
  }, async ({ plan: id }) => answer(upgradeResult(id)));
  return server;
}

export async function POST(request: Request): Promise<Response> {
  // Vercel overwrites X-Real-IP, and nginx does when it is set to. Behind another proxy, name the header that proxy
  // sets. With no proxy a visitor can write the header, and those who send none share one count.
  const allowed = rateLimit(visitorAddress(request.headers, 'x-real-ip'));
  if (!allowed.ok) {
    return tooManyRequests(allowed.retryAfterSeconds);
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    maxRequestBodySize: MAX_BODY_BYTES,
  });
  await pricingServer().connect(transport);
  return transport.handleRequest(request);
}

function methodNotAllowed(): Response {
  return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
