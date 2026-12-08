import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@possession/shared'],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // pnpm demo:lan — phones on the Wi-Fi load the dev server by IP.
  async redirects() {
    return [{ source: '/lobby', destination: '/pitch', permanent: true }];
  },
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*', '*.local'],
};

export default nextConfig;
