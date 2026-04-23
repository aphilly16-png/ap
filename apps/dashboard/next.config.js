/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@salvagehire/db", "@salvagehire/agents"],
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
};
export default nextConfig;
