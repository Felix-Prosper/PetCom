import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { z } from "zod";

const ParamsSchema = z.object({
  id: z.string().uuid("Invalid category id"),
});

export async function GET(_req: Request, context: { params: unknown }) {
  const parsed = ParamsSchema.safeParse(context.params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid params" },
      { status: 400 }
    );
  }
  const { id } = parsed.data;

  const t0 = performance.now();
  // ✅ ใช้ await เพื่อดึง client ก่อน
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id,name,description,active,created_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  const t1 = performance.now();

  if (error) {
    console.error("Error fetching category data:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const res = NextResponse.json({ category: data });
  res.headers.set(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=3600"
  );
  res.headers.set("Server-Timing", `db;dur=${(t1 - t0).toFixed(1)}`);
  return res;
}
