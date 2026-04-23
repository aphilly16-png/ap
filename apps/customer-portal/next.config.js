/** @type {import('next').NextConfig} */
export default {
  transpilePackages: ["@salvagehire/db"],
  experimental: { serverActions: { bodySizeLimit: "16mb" } },
};
