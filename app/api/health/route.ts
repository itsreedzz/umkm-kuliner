import { NextRequest, NextResponse } from "next/server";
import { getRequestId } from "@/lib/logger";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseKey = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const ready = hasSupabaseUrl && hasSupabaseKey;

  return NextResponse.json(
    {
      status: ready ? "ok" : "degraded",
      service: "umkm-kuliner",
      timestamp: new Date().toISOString(),
    },
    {
      status: ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    }
  );
}