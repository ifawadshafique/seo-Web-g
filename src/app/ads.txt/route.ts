export const dynamic = "force-dynamic";
import { advertisingConfig } from "@/lib/advertising";
export async function GET(request: Request) {
  const config = await advertisingConfig();
  const hostname = new URL(request.url).hostname;
  const isWorkboard = hostname === "workboardjobs.com" || hostname === "www.workboardjobs.com";
  const publisherId = config.publisher_id || (isWorkboard ? "pub-2846308300757766" : "");
  if (!publisherId)
    return new Response("", {
      status: 404,
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  return new Response(
    `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`,
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
