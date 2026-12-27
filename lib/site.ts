// The address the site is served from, which the discovery documents need in full. Set SITE_URL on your own host;
// Vercel names its production address by itself.

export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(env.SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')).origin;
}
