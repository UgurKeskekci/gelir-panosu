import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // the page reads these JSON files at request time; ship them with the server bundle
  outputFileTracingIncludes: {
    "/": ["./veri/ozet.json", "./ornek/ozet.json"],
  },
  cacheComponents: true,
  partialPrefetching: true,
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
