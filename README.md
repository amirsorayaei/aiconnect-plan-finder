# Plan finder: an AI Connect chat that gets the bill right

A SaaS pricing page where visitors ask their own AI which plan to take. The AI does the talking, and the site does the arithmetic through three MCP tools. Built with [AI Connect](https://github.com/tensorpass/aiconnect) and Next.js.

**[Open the live demo](https://aiconnect-plan-finder.vercel.app)**. To ask it something, sign in with a free OpenRouter account.

![The pricing page with the chat open beside it. The chat recommends the Growth plan, and lists the bills behind the answer.](docs/screenshot.png)

*Acme Webhooks is a fictional company. In this screenshot the model's words come from the test script in `e2e/`. The page, the tool calls and the bills are real output of this app.*

## Why pricing

Usage pricing is a question people already take to an AI, and one a model can get wrong: allowances, overage and rounding all have to line up. Here the model is told to take every price from a tool, and the tools run the same code that draws the page. The bills under each answer come straight from the tool results, so a visitor can check what the model wrote.

Rounding shows why that matters. Growth and Scale cross at exactly 95,000 deliveries, but both are billed $149.00 there. Scale is first billed less at 95,003.

## Run it

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000, drag across the chart, then click **Ask my AI about this volume**. To get an answer, connect [AI Wallet](https://chromewebstore.google.com/detail/ai-wallet/gkmgamdkmlidbjfmheeghkcjdofdafge) or choose Sign in with OpenRouter, which needs no credits here: the demo asks for OpenRouter's free models (`openRouterModel` in `app/PlanFinder.tsx`). Everything else works with no account, no key and no database.

For your own domain, set `NEXT_PUBLIC_TENSORPASS_SITE_KEY` to the key from `npx @tensorpass/aiconnect site-key <domain>`, and `SITE_URL` to the site's public address unless it runs on Vercel. The key goes into the bundle, so build again after you change it. `.env.example` lists both.

## The tools

The MCP server is at `/api/mcp`. All three tools only read, and every input is bounded.

| Tool | Input | Answers |
|---|---|---|
| `compare_plans` | `monthly_deliveries` | Which plan is cheapest, with the bill on each |
| `estimate_bill` | `plan`, `monthly_deliveries` | What one plan costs, line by line |
| `find_upgrade_point` | `plan` | The first volume at which the next plan is billed less |

Any MCP client can call them:

```bash
curl -s http://localhost:3000/api/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_upgrade_point","arguments":{"plan":"growth"}}}'
```

## What it uses from AI Connect

- **`AiChatPanel` with `mcp="/api/mcp"`** runs the conversation and the tool calls in the visitor's browser.
- **The panel's `ref`** lets the page's own button send a question that carries the volume set on the chart.
- **`renderToolResults`** draws the bills under each answer.
- **One guard policy** (`lib/chatPolicy.ts`) goes to the panel as `guards` and to the route's `checkToolResult`.
- **Discovery**: a Server Card at `/mcp/server-card` and a catalog at `/.well-known/ai-catalog.json` lead an MCP client to the server.

The route is stateless, caps a request at 16 KB and allows 60 requests a minute per address. It reads the address from `X-Real-IP`, so it needs a proxy that sets that header, as Vercel does. Without one, visitors share a single count. The count lives in one process's memory, so a site running several copies needs a shared store.

## Tests

```bash
npm test           # pricing rules, and the MCP route called through AI Connect's McpToolSource
npm run typecheck
npm run e2e        # the built page in your installed Chrome, after npm run build
```

The browser tests script the model's replies, so they cover the page, the SDK's tool loop and the MCP route. They do not measure how well a real model chooses between the tools.

## Where things are

| File | What it holds |
|---|---|
| `lib/pricing.ts` | The plans and all of the arithmetic, in whole tenths of a cent |
| `lib/toolResults.ts` | The JSON the tools return, and how the page reads it back |
| `app/api/mcp/route.ts` | The MCP server |
| `app/PlanFinder.tsx` | The page and the chat |
| `app/CostChart.tsx` | The chart, set by dragging or with the arrow keys |

## Licence

Apache-2.0. `lib/rateLimit.mjs` is copied from [tensorpass/aiconnect](https://github.com/tensorpass/aiconnect), and the MCP route and the scripted model follow its examples.
