import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // experiment/infinite-grid: /infinito loads catalog photos through /_next/image (same origin, for WebGL)
  images: { remotePatterns: process.env.CATALOG_URL ? [new URL(`${process.env.CATALOG_URL.replace(/\/+$/, "")}/**`)] : [] },
  // Classic caching: catalog fetches use next.revalidate (Req 7.9), no cacheComponents
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
