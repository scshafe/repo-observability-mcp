import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Transpile workspace packages
  transpilePackages: ['@code-insight/core', '@code-insight/shared'],
};

export default nextConfig;
