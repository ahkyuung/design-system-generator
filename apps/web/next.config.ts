import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@dsg/core'],
  poweredByHeader: false,
}

export default nextConfig
