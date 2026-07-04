import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const ALLOWED_BUCKETS = new Set([
  "festival-memories",
  "team-photos",
  "merch-images",
  "sponsor-logos",
  "site-images",
]);

export async function POST(req: NextRequest) {
  try {
    const { bucket, limit } = await req.json();
    if (!bucket || !ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ files: [], error: "Bucket not accessible" }, { status: 403 });
    }

    // Try listing with empty prefix first
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        limit: Math.min(limit || 200, 200),
        offset: 0,
        sortBy: { column: "created_at", order: "desc" },
        prefix: "",
      }),
      cache: "no-store",
    });

    const rawText = await res.text();
    console.log(`[storage-list] ${bucket} status:`, res.status, "body:", rawText.slice(0, 300));

    if (!res.ok) {
      return NextResponse.json({ files: [], error: `Storage error ${res.status}: ${rawText.slice(0, 100)}` });
    }

    let data: any[] = [];
    try { data = JSON.parse(rawText); } catch { data = []; }

    const files = (Array.isArray(data) ? data : [])
      .filter((f: any) => f.name && f.name !== ".emptyFolderPlaceholder" && !f.id?.includes("placeholder"))
      .map((f: any) => ({
        name: f.name,
        url: `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodeURIComponent(f.name)}`,
      }));

    console.log(`[storage-list] ${bucket} found ${files.length} files`);
    return NextResponse.json({ files, debug: { total: data.length, status: res.status } });
  } catch (e: any) {
    console.error("[storage-list] error:", e.message);
    return NextResponse.json({ files: [], error: e.message });
  }
}
