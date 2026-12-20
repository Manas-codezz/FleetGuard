const publicDemo = process.env.NEXT_PUBLIC_FLEETGUARD_DEMO === '1';
const sameOrigin = process.env.NEXT_PUBLIC_SAME_ORIGIN === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: publicDemo ? 'export' : 'standalone',
  trailingSlash: publicDemo,
  images: publicDemo ? { unoptimized: true } : {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8000',
        pathname: '/uploads/**',
      },
    ],
  },
  rewrites: publicDemo || sameOrigin ? undefined : async function () {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/:path*`,
      },
    ];
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
  },
};

module.exports = nextConfig;
