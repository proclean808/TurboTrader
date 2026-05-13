/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@turbotrader/event-mesh", "@turbotrader/cache"],
  experimental: {
    // server actions stay opt-in; route handlers carry all server logic.
  },
  eslint: {
    ignoreDuringBuilds: true
  }
};

export default nextConfig;
