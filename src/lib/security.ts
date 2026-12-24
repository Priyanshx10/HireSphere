import { NextRequest, NextResponse } from "next/server";

/**
 * Browser mutations authenticated by cookies must originate from the same
 * host. Also reject explicit cross-site Fetch Metadata requests.
 */
export function guardMutationOrigin(req: NextRequest): NextResponse | null {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    return NextResponse.json({ error: "Cross-site request rejected." }, { status: 403 });
  }

  const origin = req.headers.get("origin");
  if (!origin) return null; // Non-browser clients may omit Origin; Fetch Metadata still applies.

  try {
    const parsed = new URL(origin);
    const expectedHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host)
      .split(",")[0].trim().toLowerCase();
    const expectedProto = (req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", ""))
      .split(",")[0].trim().toLowerCase();

    if (parsed.host.toLowerCase() !== expectedHost ||
        (expectedProto && parsed.protocol.replace(":", "").toLowerCase() !== expectedProto)) {
      return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  return null;
}
