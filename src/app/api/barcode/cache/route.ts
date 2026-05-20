import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function POST(req: Request) {
  const body = await req.json(); // { found, product }
  if (!body?.found || !body?.product?.gtin) {
    return NextResponse.json(
      { ok: false, reason: "invalid payload" },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const p = body.product;

  const { error } = await supabase
    .from("external_barcodes")
    .upsert({
      gtin: p.gtin,
      source: p.source,
      payload: p.raw ?? {},
      normalized: p,
      last_checked: new Date().toISOString(),
    })
    .select("gtin")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
