import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Possession';
export const tagline = "Don't bet on the match. Own it.";
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

/** The live demo app. Override per deploy with NEXT_PUBLIC_APP_URL. */
export const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://possessionmarkets.vercel.app';
/** Public URL of this docs site (sitemap, OG). */
export const siteUrl =
  process.env.NEXT_PUBLIC_DOCS_URL ??
  (process.env.NODE_ENV === 'production' ? 'https://possessionmarkets.vercel.app' : 'http://localhost:3100');

export const PROGRAM_ID = '6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS';
export const explorer = (kind: 'address' | 'tx', id: string) =>
  `https://explorer.solana.com/${kind}/${id}?cluster=devnet`;

export const gitConfig = {
  user: 'OutstandingVick',
  repo: 'possesion',
  branch: 'main',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
