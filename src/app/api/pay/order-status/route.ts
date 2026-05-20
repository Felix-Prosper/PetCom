import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get("order");
  if (!orderId)
    return NextResponse.json({ error: "Missing order" }, { status: 400 });

  const sb = await createSupabaseServerClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const { data: order, error } = await sb
    .from("orders")
    .select(
      "id, user_id, status, total_amount, shipping_fee, created_at, updated_at"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (order.user_id !== user.id)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({ ok: true, order });
}
