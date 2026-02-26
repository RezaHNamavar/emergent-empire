import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@emergent-empire/shared-types', '@emergent-empire/game-logic'],
};

export default nextConfig;
