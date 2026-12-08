import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // The playground imports the house bot's pricing code straight from source.
  transpilePackages: ['@possession/house-bot'],
  // Served inside the app at possessionmarkets.vercel.app/docs (Vercel multi-zone). Our assets get
  // their own prefix so they never collide with the app's /_next; the rewrite below maps them back.
  assetPrefix: '/docs-static',
  async rewrites() {
    return [
      { source: '/docs-static/:path*', destination: '/:path*' },
      {
        source: '/docs/:path*.md',
        destination: '/llms.mdx/docs/:path*.md',
      },
      {
        source: '/docs/:path*.txt',
        destination: '/llms.mdx/docs/:path*.txt',
      },
    ];
  },
};

export default withMDX(config);
