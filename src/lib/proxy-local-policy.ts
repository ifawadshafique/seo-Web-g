/**
 * Loopback PostgreSQL is for local builds only. Phase 3 deliberately starts
 * staging and production simulations against a disposable local test database.
 * Hosted builds replace the Node transport with a throwing stub.
 */
export function canUseLocalProxyDatabase(url: URL) {
  if (process.env.NETLIFY === "true" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return false;
  return process.env.APP_ENV === "local" ||
    (process.env.WORKBOARD_LOCAL_TEST_DB === "phase3" &&
      url.pathname === "/seo_phase3_test" &&
      ["staging", "production"].includes(process.env.APP_ENV ?? ""));
}
