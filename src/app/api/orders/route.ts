import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

// GET: list all orders
export async function GET() {
  // ✅ สร้าง Supabase client ก่อนใช้งาน
  const supabaseServer = await createSupabaseServerClient();
  const { data, error } = await supabaseServer.from("orders").select("*");
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ orders: data });
}

// PUT: update order status
export async function PUT(request: Request) {
  try {
    const { id, status } = await request.json();
    if (!id || !status) {
      return NextResponse.json(
        { error: "id และ status จำเป็น" },
        { status: 400 }
      );
    }
    const allowed = ["pending", "paid", "cancelled"];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        { error: "ค่า status ไม่ถูกต้อง" },
        { status: 400 }
      );
    }
    const supabaseServer = await createSupabaseServerClient();
    const { data, error } = await supabaseServer
      .from("orders")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!data) {
      return NextResponse.json({ error: "ไม่พบออเดอร์" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, order: data }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "server error" },
      { status: 500 }
    );
  }
}
