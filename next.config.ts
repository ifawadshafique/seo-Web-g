import type { NextConfig } from "next";
import path from "node:path";

// Hosted edge bundles must never include the Node PostgreSQL driver.
const hostedProxy = process.env.NETLIFY === "true" ||
  (process.env.APP_ENV !== undefined && process.env.APP_ENV !== "local");

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: hostedProxy ? { "@/lib/proxy-local-db": "./src/lib/proxy-local-db-disabled.ts" } : {},
  },
  webpack(config) {
    if (hostedProxy) config.resolve.alias["@/lib/proxy-local-db$"] = path.resolve(process.cwd(), "src/lib/proxy-local-db-disabled.ts");
    return config;
  },
  images: {
    localPatterns: [
      { pathname: "/api/media/**" },
      { pathname: "/workboard-about.webp", search: "" },
      { pathname: "/workboard-logo-transparent.webp", search: "" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  // Render publishing and public content at request time.
  cacheComponents: false,
  // Keep normal route navigation for the authenticated editor.
  partialPrefetching: false,
};

export default nextConfig;
