import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = String(searchParams.get("q") ?? "").trim();
    const rawLimit = Number(searchParams.get("limit") ?? 8);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, rawLimit)) : 8;

    if (!q) {
      return NextResponse.json({ suggestions: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const supabase = await createSupabaseServerClient();

    const rpc = await supabase.rpc("product_suggestions", { q, n: limit });
    if (!rpc.error && Array.isArray(rpc.data)) {
      const suggestions = rpc.data.map((r: { label: string }) => r.label).slice(0, limit);
      return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "max-age=30, public" } });
    }

    const { data, error } = await supabase
      .from("products")
      .select("name")
      .ilike("name", `%${q}%`)
      .limit(60);

    if (error) throw error;

    const uniq = new Set<string>();
    const ranked = (data ?? [])
      .map((r) => String(r.name ?? ""))
      .filter((name) => !!name)
      .map((name) => {
        const lower = name.toLowerCase();
        const qq = q.toLowerCase();
        const starts = lower.startsWith(qq);
        const includes = !starts && lower.includes(qq);
        const score = starts ? 2 : includes ? 1 : 0;
        return { name, score, len: name.length };
      })
      .sort((a, b) => (b.score - a.score) || (a.len - b.len) || a.name.localeCompare(b.name))
      .map((x) => x.name)
      .filter((name) => (uniq.has(name) ? false : (uniq.add(name), true)))
      .slice(0, limit);

    return NextResponse.json({ suggestions: ranked }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    return NextResponse.json(
      { error: "suggest_failed", message: e?.message ?? "unknown" },
      { status: 500 }
    );
  }
}
