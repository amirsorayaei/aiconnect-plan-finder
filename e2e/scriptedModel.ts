// A stand in for the visitor's AI account. It plays OpenRouter in the browser's network layer and answers from a
// script, so a test covers the page, the SDK's tool loop and the real MCP route with no account. It proves nothing
// about how a real model chooses the tools. Modelled on apps/demo/e2e/openRouterReads.e2e.ts in tensorpass/aiconnect.

import type { Page } from '@playwright/test';

export interface ModelRequest {
  model: string;
  messages: { role: string; content: unknown }[];
}

export type ModelAnswer = string | { tool: string; args: Record<string, unknown> }[];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title',
  'access-control-allow-methods': 'GET, POST',
};

function streamed(answer: ModelAnswer): string {
  const [delta, finish_reason] = typeof answer === 'string'
    ? [{ content: answer }, 'stop']
    : [{
      tool_calls: answer.map(({ tool, args }, index) => ({
        index, id: `call-${index}`, type: 'function', function: { name: tool, arguments: JSON.stringify(args) },
      })),
    }, 'tool_calls'];
  return `data: ${JSON.stringify({ choices: [{ delta, finish_reason }] })}\n\ndata: [DONE]\n\n`;
}

export async function useScriptedModel(page: Page, script: (request: ModelRequest) => ModelAnswer) {
  await page.addInitScript(() => localStorage.setItem('aiconnect:web-account', JSON.stringify({
    account: 'openrouter', key: 'scripted',
  })));
  await page.route('https://openrouter.ai/api/v1/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (request.url().endsWith('/chat/completions')) {
      return route.fulfill({
        headers: { ...CORS, 'content-type': 'text/event-stream' },
        body: streamed(script(request.postDataJSON() as ModelRequest)),
      });
    }
    return route.fulfill({ headers: CORS, json: {
      data: { id: 'openrouter/auto', architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
    } });
  });
}
