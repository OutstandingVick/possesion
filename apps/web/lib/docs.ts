/**
 * Docs site (apps/docs). In production it is served at /docs on this domain (rewrites in
 * next.config.ts); in dev it runs on its own port. Override with NEXT_PUBLIC_DOCS_URL.
 */
const origin =
  process.env.NEXT_PUBLIC_DOCS_URL ??
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3100');
export const DOCS_URL = `${origin}/docs`;
