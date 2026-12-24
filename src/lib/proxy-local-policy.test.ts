import { afterEach, describe, expect, it, vi } from "vitest";
import { canUseLocalProxyDatabase } from "./proxy-local-policy";

afterEach(() => vi.unstubAllEnvs());
const phase3 = new URL("postgresql://postgres:dummy@localhost:5432/seo_phase3_test");

describe("local proxy database policy", () => {
  it("allows loopback in local development only", () => {
    vi.stubEnv("APP_ENV", "local");
    expect(canUseLocalProxyDatabase(phase3)).toBe(true);
    expect(canUseLocalProxyDatabase(new URL("postgresql://postgres:dummy@remote.example/seo_phase3_test"))).toBe(false);
  });

  it("requires the explicitly marked disposable database for phase three simulations", () => {
    for (const environment of ["staging", "production"]) {
      vi.stubEnv("APP_ENV", environment);
      vi.stubEnv("WORKBOARD_LOCAL_TEST_DB", "");
      expect(canUseLocalProxyDatabase(phase3)).toBe(false);
      vi.stubEnv("WORKBOARD_LOCAL_TEST_DB", "phase3");
      expect(canUseLocalProxyDatabase(phase3)).toBe(true);
      expect(canUseLocalProxyDatabase(new URL("postgresql://postgres:dummy@localhost:5432/other"))).toBe(false);
      expect(canUseLocalProxyDatabase(new URL("postgresql://postgres:dummy@remote.example/seo_phase3_test"))).toBe(false);
    }
    vi.stubEnv("NETLIFY", "true");
    expect(canUseLocalProxyDatabase(phase3)).toBe(false);
  });
});
