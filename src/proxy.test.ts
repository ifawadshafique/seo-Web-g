import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, type NextFetchEvent } from "next/server";
const mockedLocalQuery = vi.hoisted(() => vi.fn());
vi.mock("@/lib/proxy-local-db", () => ({ localProxyQuery: mockedLocalQuery }));
vi.mock("./lib/prisma", () => ({ default: {} }));
vi.mock("./lib/csp-audit", () => ({
  effectiveCspMode: async () => "report-only",
  observeCsp: async () => {},
}));
import { proxy } from "./proxy";
const event = () => ({ waitUntil: vi.fn() }) as unknown as NextFetchEvent;
function request(url: string, protocol = "https") {
  return new NextRequest(url, {
    headers: { host: new URL(url).host, "x-forwarded-proto": protocol },
  });
}
afterEach(() => vi.unstubAllEnvs());
function setup() {
  vi.stubEnv("APP_ENV", "staging");
  vi.stubEnv("STAGING_PUBLIC_ACCESS", "true");
  vi.stubEnv("STAGING_BASIC_AUTH", "");
  vi.stubEnv("SITE_URL", "https://jobs.example");
  vi.stubEnv("TRUST_PROXY", "true");
}
describe("public website domain redirects", () => {
  it("allows anonymous homepage history caching and omits the ignored report-only directive", async () => {
    setup();
    const anonymous = await proxy(request("https://jobs.example/"), event());
    expect(anonymous.headers.get("cache-control")).toBe("private, no-cache");
    expect(
      anonymous.headers.get("content-security-policy-report-only"),
    ).not.toContain("upgrade-insecure-requests");

    const signedIn = request("https://jobs.example/");
    signedIn.cookies.set("jobseeker_session", "session");
    expect(
      (await proxy(signedIn, event())).headers.get("cache-control"),
    ).toBeNull();
  });

  it("redirects old addresses to the configured host while preserving path and query", async () => {
    setup();
    const response = await proxy(
      request("https://old.example/login?next=%2Fadmin"),
      event(),
    );
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(
      "https://jobs.example/login?next=%2Fadmin",
    );
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });
  it("serves the selected HTTPS host without a redirect loop and upgrades HTTP", async () => {
    setup();
    const response = await proxy(
      request("https://jobs.example/login"),
      event(),
    );
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    const insecure = await proxy(
      request("http://jobs.example/login", "http"),
      event(),
    );
    expect(insecure.status).toBe(301);
    expect(insecure.headers.get("location")).toBe("https://jobs.example/login");
  });
  it("keeps the HTTPS legacy Claude endpoint available while redirecting its public pages", async () => {
    setup();
    vi.stubEnv("MCP_LEGACY_HOST", "old.example");
    const connector = await proxy(
      request("https://old.example/api/mcp-admin"),
      event(),
    );
    expect(connector.headers.get("location")).toBeNull();
    expect(connector.headers.get("x-robots-tag")).toContain("noindex");
    const page = await proxy(request("https://old.example/contact"), event());
    expect(page.headers.get("location")).toBe("https://jobs.example/contact");
    const insecure = await proxy(
      request("http://old.example/api/mcp-admin", "http"),
      event(),
    );
    expect(insecure.headers.get("location")).toBe(
      "https://jobs.example/api/mcp-admin",
    );
  });
  it("keeps protected staging gated and preserves production canonical redirects", async () => {
    setup();
    vi.stubEnv("STAGING_PUBLIC_ACCESS", "false");
    vi.stubEnv("STAGING_BASIC_AUTH", "stage:private-test-password");
    expect(
      (await proxy(request("https://old.example/login"), event())).status,
    ).toBe(401);
    vi.stubEnv("APP_ENV", "production");
    const production = await proxy(
      request("https://old.example/login"),
      event(),
    );
    expect(production.status).toBe(301);
    expect(production.headers.get("location")).toBe(
      "https://jobs.example/login",
    );
  });
});


describe("Supabase protected edge RPC transport", () => {
  function mockSupabase(slugReply: unknown) {
    setup();
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://postgres.abcdefghijklmnopqrst:fake@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?sslmode=require");
    vi.stubEnv("SUPABASE_EDGE_KEY", "sb_secret_fake-test-only");
    vi.stubEnv("CSP_MODE", "report-only");
    const fetchMock = vi.fn(async (input: string, _init?: RequestInit) => {
      void _init;
      const name = new URL(input).pathname.split("/").pop();
      return new Response(JSON.stringify(name === "slug_lookup" ? slugReply : []), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }
  afterEach(() => vi.unstubAllGlobals());
  it("uses the fixed RPC name, scoped schema and parameterized path for published pages", async () => {
    const mock = mockSupabase([[null, true]]);
    const response = await proxy(request("https://jobs.example/published-job"), event());
    expect(response.headers.get("x-middleware-next")).toBe("1");
    const call = mock.mock.calls.find(([url]) => url.endsWith("/slug_lookup"))!;
    expect(call[0]).toBe("https://abcdefghijklmnopqrst.supabase.co/rest/v1/rpc/slug_lookup");
    const init = call[1]!;
    expect(init.headers).toMatchObject({ "Content-Profile": "workboard_edge", apikey: "sb_secret_fake-test-only" });
    expect(JSON.parse(String(init.body))).toEqual({ p_path: "/published-job", p_slug: "published-job" });
  });
  it("supports the restricted Workboard application role on the Supabase pooler", async () => {
    const mock = mockSupabase([[null, true]]);
    vi.stubEnv("DATABASE_URL", "postgresql://workboard_app_20261224.abcdefghijklmnopqrst:fake@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?sslmode=require");
    const response = await proxy(request("https://jobs.example/published-job"), event());
    expect(response.headers.get("x-middleware-next")).toBe("1");
    const call = mock.mock.calls.find(([url]) => url.endsWith("/slug_lookup"))!;
    expect(call[0]).toBe("https://abcdefghijklmnopqrst.supabase.co/rest/v1/rpc/slug_lookup");
  });
  it("retains real 404 handling and local 301 redirects", async () => {
    mockSupabase([[null, false]]);
    const missing = await proxy(request("https://jobs.example/missing-job"), event());
    expect(missing.status).toBe(404);
    expect(missing.headers.get("x-robots-tag")).toContain("noindex");
    mockSupabase([["/new-job", true]]);
    const moved = await proxy(request("https://jobs.example/old-job"), event());
    expect(moved.status).toBe(301);
    expect(moved.headers.get("location")).toBe("https://jobs.example/new-job");
  });
});

describe("local PostgreSQL proxy transport", () => {
  afterEach(() => mockedLocalQuery.mockReset());
  it("uses a loopback database only in local mode", async () => {
    setup();
    vi.stubEnv("APP_ENV", "local");
    vi.stubEnv("DATABASE_URL", "postgresql://postgres:dummy@localhost:5432/seo_phase2_test");
    vi.stubEnv("CSP_MODE", "off");
    mockedLocalQuery.mockResolvedValue([[null, false]]);
    const response = await proxy(request("https://jobs.example/missing-job"), event());
    expect(response.status).toBe(404);
    expect(mockedLocalQuery).toHaveBeenCalledWith(
      "postgresql://postgres:dummy@localhost:5432/seo_phase2_test",
      expect.stringContaining("SELECT"),
      ["/missing-job", "missing-job"],
    );
    mockedLocalQuery.mockClear();
    vi.stubEnv("APP_ENV", "production");
    await expect(proxy(request("https://jobs.example/missing-job"), event()))
      .rejects.toThrow("Unsupported PostgreSQL edge transport");
    expect(mockedLocalQuery).not.toHaveBeenCalled();
  });
});
