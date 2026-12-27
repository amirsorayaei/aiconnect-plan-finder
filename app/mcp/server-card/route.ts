// The MCP Server Card, which tells an app that opens the site where its MCP server is. The layout links to it.

import { siteOrigin } from '../../../lib/site.ts';

export const dynamic = 'force-dynamic';

export function GET(): Response {
  const origin = siteOrigin();
  return Response.json({
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: `${new URL(origin).hostname}/pricing`,
    title: 'Acme Webhooks pricing',
    version: '0.1.0',
    description: 'Compare the plans of a fictional webhook service, itemize a bill and find when to upgrade.',
    remotes: [{ type: 'streamable-http', url: `${origin}/api/mcp` }],
  }, { headers: { 'Content-Type': 'application/mcp-server-card+json' } });
}
