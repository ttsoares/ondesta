import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No cacheComponents/partialPrefetching: a local single-user admin tool always reads live MongoDB data.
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
