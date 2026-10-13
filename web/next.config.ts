import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The layout reads the locale cookie for SSR (dir/lang), so routes are dynamic.
  cacheComponents: false,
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
