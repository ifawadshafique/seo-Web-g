import { authorizedImageSource } from "./lib/image-url";
import { authenticatedCronRequest } from "./lib/cron-auth";
import { createHash, randomBytes } from "node:crypto";
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from "next/server";
import { cspPolicy, policyHash, stagingEvidenceValid } from "./lib/csp";
import { publicIndexingEnabled } from "./lib/public-indexing";
// Hosted Neon SQL-over-HTTPS transport, specific to the Netlify recovery branch.
// Its edge runtime cannot package Prisma/pg's Node-only external modules.
// This endpoint and credential are derived only from server configuration,
// never from request data. All user-derived values are bound SQL parameters.
async function query<T extends unknown[]>(sql: string, params: (string | null)[] = []): Promise<T[]> {
  const conn = process.env.DATABASE_URL;
  if (!conn) throw new Error("DATABASE_URL is required");
  const db = new URL(conn);
  if (!/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/i.test(db.hostname) ||
      !["postgres:", "postgresql:"].includes(db.protocol) || !db.password)
    throw new Error("Expected a configured Neon PostgreSQL URL");
  const endpoint = "https://api." + db.hostname.split(".").slice(1).join(".") + "/sql";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": conn,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "true",
    },
    body: JSON.stringify({ query: sql, params }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Database query failed (" + response.status + ")");
  const result = await response.json() as { rows?: T[] };
  if (!Array.isArray(result.rows)) throw new Error("Invalid database response");
  return result.rows;
}
function truthy(value: unknown) {
  return value === true || value === "t" || value === "true";
}
const currentPolicyHash = () => policyHash(cspPolicy("NONCE"));
async function effectiveCspMode() {
  const environment = process.env.APP_ENV ?? "local";
  if (process.env.CSP_MODE === "off" && environment === "local") return "off";
  if (process.env.CSP_MODE !== "enforce") return "report-only";
  const hash = currentPolicyHash();
  if (environment === "production")
    return stagingEvidenceValid(process.env.CSP_STAGING_EVIDENCE, hash) ? "enforce" : "report-only";
  if (environment !== "staging") return "report-only";
  const [row] = await query<[unknown]>(`
    SELECT (a."reviewedAt" IS NOT NULL
      AND a."startedAt" <= CURRENT_TIMESTAMP - INTERVAL '7 days'
      AND a."lastSeenAt" > CURRENT_TIMESTAMP - INTERVAL '10 minutes'
      AND NOT EXISTS (
        SELECT 1 FROM "CspViolation" v
        WHERE v."policyHash"=$1 AND v."reviewedAt" IS NULL
          AND v."lastSeenAt">=a."startedAt"
      ))
    FROM "CspAudit" a WHERE a.id=$2`, [hash, environment + "-" + hash]);
  return truthy(row?.[0]) ? "enforce" : "report-only";
}
async function observeCsp() {
  if (process.env.CSP_MODE === "off" && process.env.APP_ENV === "local") return;
  const environment = process.env.APP_ENV ?? "local", hash = currentPolicyHash();
  // Single atomic upsert preserves the original audit reset after an interruption.
  await query(`
    INSERT INTO "CspAudit" (id, environment, "policyHash") VALUES ($1,$2,$3)
    ON CONFLICT (id) DO UPDATE SET
      "lastSeenAt"=CURRENT_TIMESTAMP,
      "startedAt"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN CURRENT_TIMESTAMP ELSE "CspAudit"."startedAt" END,
      "reviewedAt"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewedAt" END,
      "reviewedBy"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewedBy" END,
      "reviewNote"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewNote" END
    `,[environment + "-" + hash, environment, hash]);
}
async function recordTraffic(kind: "NOT_FOUND" | "REDIRECT", value: string, status: number, target?: string) {
  let path = "/other";
  try {
    const candidate = new URL(value, "http://internal").pathname;
    if (candidate.length <= 200 && /^\/[a-zA-Z0-9_./%-]*$/.test(candidate)) path = candidate;
  } catch { /* never log unvalidated paths */ }
  if (/^\/(api|admin|login|report)(\/|$)/.test(path)) return;
  const key = createHash("sha256").update(kind + ":" + path + ":" + (target ?? "")).digest("hex");
  await query(`INSERT INTO "TrafficEvent" (key,kind,path,status,target)
    VALUES ($1,$2,$3,$4::int,$5) ON CONFLICT (key) DO UPDATE
    SET hits="TrafficEvent".hits+1, "lastSeenAt"=CURRENT_TIMESTAMP`,
    [key, kind, path, String(status), target ?? null]);
}
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const path = request.nextUrl.pathname,
    appEnv = process.env.APP_ENV ?? "local";
  const html =
    !/^\/(api|_next|sitemaps)(\/|$)/.test(path) && !/[.][a-z0-9]+$/.test(path);
  const nonce = randomBytes(18).toString("base64");
  const policy = cspPolicy(nonce);
  const mode = html ? await effectiveCspMode() : "off";
  const incoming = new Headers(request.headers);
  incoming.set("x-page-path", path);
  incoming.set("x-nonce", nonce);
  incoming.delete("content-security-policy");
  incoming.delete("content-security-policy-report-only");
  if (mode !== "off") incoming.set("Content-Security-Policy", policy);
  const finish = (response: NextResponse) => {
    if (html && mode !== "off")
      response.headers.set(
        mode === "enforce"
          ? "Content-Security-Policy"
          : "Content-Security-Policy-Report-Only",
        mode === "enforce"
          ? policy
          : policy.replace("upgrade-insecure-requests;", "").trimEnd(),
      );
    if (!publicIndexingEnabled())
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    if (
      /^\/(admin|login|account|api\/(auth|admin|member-auth|mcp(?:-admin|-demo)?))(\/|$)/.test(
        path,
      )
    ) {
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
  };
  if (html && mode === "report-only")
    event.waitUntil(observeCsp().catch(() => {}));
  if (
    appEnv === "production" ||
    (appEnv === "staging" && process.env.STAGING_PUBLIC_ACCESS === "true")
  ) {
    const canonical = new URL(process.env.SITE_URL ?? request.url);
    const protocol =
      process.env.TRUST_PROXY === "true"
        ? (request.headers.get("x-forwarded-proto")?.split(",")[0] ??
          request.nextUrl.protocol.replace(":", ""))
        : request.nextUrl.protocol.replace(":", "");
    const host = request.headers.get("host") ?? request.nextUrl.host;
    const legacyMcpEndpoint =
      protocol === "https" &&
      host === process.env.MCP_LEGACY_HOST &&
      path === "/api/mcp-admin";
    if (
      !legacyMcpEndpoint &&
      (host !== canonical.host ||
        (canonical.protocol === "https:" && protocol !== "https"))
    ) {
      const target = new URL(canonical.origin);
      target.pathname = path;
      target.search = request.nextUrl.search;
      return finish(NextResponse.redirect(target, 301));
    }
  }
  const creds = process.env.STAGING_BASIC_AUTH;
  if (
    appEnv !== "production" &&
    creds &&
    !authenticatedCronRequest(request) &&
    !authorizedImageSource(path, request.nextUrl.searchParams) &&
    request.headers.get("authorization") !==
      "Basic " + Buffer.from(creds).toString("base64")
  )
    return finish(
      new NextResponse("Authentication required", {
        status: 401,
        headers: {
          "WWW-Authenticate": 'Basic realm="staging"',
          "Cache-Control": "no-store",
        },
      }),
    );
  const missing = () => {
    event.waitUntil(recordTraffic("NOT_FOUND", path, 404).catch(() => {}));
    const response = NextResponse.rewrite(new URL("/404", request.url), {
      status: 404,
      request: { headers: incoming },
    });
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
    return finish(response);
  };
  if (
    /^\/[a-z0-9-]+\/?$/.test(path) &&
    !/^\/(admin|login|account|contact|search|404|feed)\/?$/.test(path)
  ) {
    const fromPath = path.replace(/\/$/, "");
    // One parameterized lookup covers redirects and published content.
    const [row] = await query<[string | null, unknown]>(`
      SELECT (SELECT to_path FROM "Redirect" WHERE from_path=$1),
        (EXISTS (SELECT 1 FROM "Post" WHERE slug=$2 AND status='PUBLISHED'
          AND deleted_at IS NULL AND published_at<=CURRENT_TIMESTAMP)
        OR EXISTS (SELECT 1 FROM "Page" WHERE slug=$2 AND status='PUBLISHED'))
      `, [fromPath, fromPath.slice(1)]);
    const target = row?.[0];
    if (target && target.startsWith("/") && !target.startsWith("//")) {
      event.waitUntil(recordTraffic("REDIRECT", fromPath, 301, target).catch(() => {}));
      return finish(NextResponse.redirect(new URL(target, request.url), 301));
    }
    if (!truthy(row?.[1])) return missing();
  }
  const hub = /^\/(category|tag)\/([a-z0-9-]+)\/?$/.exec(path);
  if (hub) {
    const [row] = await query<[unknown]>(hub[1] === "category"
      ? 'SELECT EXISTS (SELECT 1 FROM "Category" WHERE slug=$1)'
      : 'SELECT EXISTS (SELECT 1 FROM "Tag" WHERE slug=$1)', [hub[2]]);
    if (!truthy(row?.[0])) return missing();
  }
  const response = NextResponse.next({ request: { headers: incoming } });
  if (
    (path === "/" || path === "/about") &&
    (request.method === "GET" || request.method === "HEAD") &&
    !request.headers.has("rsc") &&
    !request.headers.has("authorization") &&
    !request.cookies.has("seo_session") &&
    !request.cookies.has("jobseeker_session")
  ) {
    response.headers.set("Cache-Control", "private, no-cache");
  }
  return finish(response);
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
