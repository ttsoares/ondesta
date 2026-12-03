import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
