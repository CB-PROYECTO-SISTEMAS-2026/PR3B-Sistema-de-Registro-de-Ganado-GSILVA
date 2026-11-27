import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Same-origin probe so the browser never hits the API host (service worker NetworkFirst). */
export async function GET() {
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!api) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  try {
    const response = await fetch(`${api}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status > 0 && response.status < 500) {
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false }, { status: 503 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
