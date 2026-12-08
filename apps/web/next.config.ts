import path from 'node:path';
import type { NextConfig } from 'next';

// On Vercel, a build without the backend URLs ships an app that can never connect: fail it instead.
if (process.env.VERCEL) {
  const missing = ['NEXT_PUBLIC_HOUSE_BOT_URL', 'NEXT_PUBLIC_HOUSE_WS_URL'].filter(
    (k) => !process.env[k],
  );
  if (missing.length)
    throw new Error(`Backend not configured: set ${missing.join(', ')} in Vercel project env`);
}

const nextConfig: NextConfig = {
  transpilePackages: ['@possession/shared'],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // pnpm demo:lan — phones on the Wi-Fi load the dev server by IP.
  // /docs is the docs site (apps/docs, its own Vercel project) served under this domain.
  async rewrites() {
    const docs = process.env.DOCS_ORIGIN ?? 'https://possession-docs.vercel.app';
    return [
      { source: '/docs', destination: `${docs}/docs` },
      { source: '/docs/:path*', destination: `${docs}/docs/:path*` },
      { source: '/docs-static/:path*', destination: `${docs}/docs-static/:path*` },
      { source: '/api/search', destination: `${docs}/api/search` },
      { source: '/og/docs/:path*', destination: `${docs}/og/docs/:path*` },
      { source: '/llms.txt', destination: `${docs}/llms.txt` },
      { source: '/llms-full.txt', destination: `${docs}/llms-full.txt` },
      { source: '/llms.mdx/:path*', destination: `${docs}/llms.mdx/:path*` },
    ];
  },
  async redirects() {
    return [{ source: '/lobby', destination: '/pitch', permanent: true }];
  },
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*', '*.local'],
};

export default nextConfig;
