import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase-server";

const Id = z.string().uuid();

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const parse = Id.safeParse(params.id);
  if (!parse.success) {
    return NextResponse.json({ error: "Invalid brand id" }, { status: 400 });
  }
  const id = parse.data;

  const t0 = performance.now();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("brands")
    .select("id,name,logo_url,website,active,created_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  const t1 = performance.now();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Brand not found" }, { status: 404 });
  }
  const res = NextResponse.json({ brand: data });
  res.headers.set(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=3600"
  );
  res.headers.set("Server-Timing", `db;dur=${(t1 - t0).toFixed(1)}`);
  return res;
}
