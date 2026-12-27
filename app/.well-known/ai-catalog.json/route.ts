// The domain's AI Catalog, for a client that looks for the MCP server without reading the page.

import { siteOrigin } from '../../../lib/site.ts';

export const dynamic = 'force-dynamic';

export function GET(): Response {
  return Response.json({
    specVersion: '1.0',
    entries: [{
      identifier: `urn:air:${new URL(siteOrigin()).hostname}:mcp:pricing`,
      type: 'application/mcp-server-card+json',
      url: '/mcp/server-card',
    }],
  }, { headers: { 'Content-Type': 'application/ai-catalog+json' } });
}
