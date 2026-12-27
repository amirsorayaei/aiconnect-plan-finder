// The MCP route as the chat meets it: the published McpToolSource lists and calls the tools through the route's own
// handler, with no server running. Then the limits of the route, and the documents that lead a client to it.

import assert from 'node:assert/strict';
import test from 'node:test';
import { discoverMcpServer, McpToolSource } from '@tensorpass/aiconnect';
import { GET as catalog } from '../../.well-known/ai-catalog.json/route.ts';
import { GET as card } from '../../mcp/server-card/route.ts';
import { siteOrigin } from '../../../lib/site.ts';
import { DELETE, GET, POST } from './route.ts';

const ORIGIN = 'http://localhost:3000';
const MCP_URL = `${ORIGIN}/api/mcp`;

const source = new McpToolSource(MCP_URL, 'test', {
  fetch: async (input, init) => {
    const request = new Request(input, init);
    return request.method === 'POST' ? POST(request) : GET();
  },
});
// Every tool of this server answers with text alone, never with images.
const textOf = async (name: string, args: Record<string, unknown>) => String(await source.callTool(name, args));
const call = async (name: string, args: Record<string, unknown>) => JSON.parse(await textOf(name, args));

const ping = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' });
const postFrom = (address: string, body: string) => POST(new Request(MCP_URL, {
  method: 'POST',
  headers: {
    'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-real-ip': address,
  },
  body,
}));

test('the three tools are listed as read only, with every input bounded', async () => {
  const tools = await source.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ['compare_plans', 'estimate_bill', 'find_upgrade_point']);
  assert.ok(tools.every((tool) => tool.annotations?.readOnlyHint));
  const { properties } = tools[1].inputSchema as { properties: Record<string, Record<string, unknown>> };
  assert.equal(properties.monthly_deliveries.maximum, 10_000_000);
  assert.deepEqual(properties.plan.enum, ['starter', 'growth', 'scale']);
});

test('compare_plans names the cheapest plan with every bill', async () => {
  const result = await call('compare_plans', { monthly_deliveries: 40_000 });
  assert.deepEqual(result.cheapest, ['Growth']);
  assert.deepEqual(result.bills.map((bill: { total: string }) => bill.total), ['$109.00', '$59.00', '$149.00']);
});

test('estimate_bill itemizes the bill, and reads a number sent as text', async () => {
  const { bill } = await call('estimate_bill', { plan: 'growth', monthly_deliveries: '80,000' });
  assert.equal(bill.extra_deliveries, 30_000);
  assert.equal(bill.extra_charge, '$60.00');
  assert.equal(bill.total, '$119.00');
});

test('find_upgrade_point gives the volume with both bills, and null for the top plan', async () => {
  const result = await call('find_upgrade_point', { plan: 'starter' });
  assert.equal(result.upgrade_at, 23_335);
  assert.deepEqual(result.bills.map((bill: { total: string }) => bill.total), ['$59.01', '$59.00']);
  assert.equal((await call('find_upgrade_point', { plan: 'scale' })).upgrade_at, null);
});

test('a value outside the schema comes back as an error the model reads', async () => {
  for (const args of [
    { plan: 'enterprise', monthly_deliveries: 1 },
    { plan: 'growth', monthly_deliveries: -1 },
    { plan: 'growth', monthly_deliveries: 1.5 },
    { plan: 'growth', monthly_deliveries: 10_000_001 },
    { plan: 'growth', monthly_deliveries: '1,5' },
    { plan: 'growth', monthly_deliveries: '40,' },
    { plan: 'growth' },
  ]) {
    const text = await textOf('estimate_bill', args);
    assert.match(text, /^Tool error: /, JSON.stringify(args));
  }
});

test('the 61st request of a minute gets 429, and another address still passes', async () => {
  for (let sent = 0; sent < 60; sent += 1) {
    const response = await postFrom('198.51.100.7', ping);
    assert.equal(response.status, 200);
    await response.text();
  }
  const refused = await postFrom('198.51.100.7', ping);
  assert.equal(refused.status, 429);
  assert.ok(Number(refused.headers.get('retry-after')) >= 1);
  assert.equal((await postFrom('198.51.100.8', ping)).status, 200);
});

test('a body over 16 KB gets 413, and GET and DELETE get 405', async () => {
  assert.equal((await postFrom('198.51.100.20', ping + ' '.repeat(16_384))).status, 413);
  assert.equal(GET().status, 405);
  assert.equal(DELETE().status, 405);
});

test('the address in the documents is SITE_URL, then Vercel\'s own, then localhost', () => {
  const VERCEL_PROJECT_PRODUCTION_URL = 'plans.vercel.app';
  assert.equal(siteOrigin({ SITE_URL: 'https://plans.example/', VERCEL_PROJECT_PRODUCTION_URL }), 'https://plans.example');
  assert.equal(siteOrigin({ SITE_URL: '', VERCEL_PROJECT_PRODUCTION_URL }), 'https://plans.vercel.app');
  assert.equal(siteOrigin({}), 'http://localhost:3000');
});

test('a client finds the server from the page\'s link and from the domain\'s catalog', async () => {
  const fetch = async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    return pathname === '/mcp/server-card' ? card() : catalog();
  };
  const viaLink = await discoverMcpServer({ origin: ORIGIN, links: ['/mcp/server-card'], fetch });
  const viaCatalog = await discoverMcpServer({ origin: ORIGIN, fetch });
  assert.deepEqual([viaLink?.endpoint, viaLink?.found], [MCP_URL, 'link']);
  assert.deepEqual([viaCatalog?.endpoint, viaCatalog?.found], [MCP_URL, 'catalog']);
});
