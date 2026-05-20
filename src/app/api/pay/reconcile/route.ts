// B2 (ใหม่ – วางทับ)
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase-server";

const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY!;
const XENDIT_AUTH = "Basic " + Buffer.from(XENDIT_SECRET_KEY + ":").toString("base64");

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const orderId = url.searchParams.get("order");
    if (!orderId) return NextResponse.json({ error: "missing order" }, { status: 400 });

    // auth (กันคนอื่นมาไล่ยิง)
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

    const admin = createSupabaseAdminClient();

    // หา payment pending ล่าสุดของ order
    const { data: pay } = await admin
      .from("payments")
      .select("id, status, payment_details, order_id, user_id")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!pay) return NextResponse.json({ error: "payment not found" }, { status: 404 });

    const invId = pay?.payment_details?.xendit_invoice_id as string | undefined;
    if (!invId) return NextResponse.json({ error: "missing invoice id" }, { status: 400 });

    // เช็คกับ Xendit
    const res = await fetch(`https://api.xendit.co/v2/invoices/${invId}`, {
      method: "GET",
      headers: { Authorization: XENDIT_AUTH },
      cache: "no-store",
    });
    if (!res.ok) {
      const t = await res.text();
      return NextResponse.json({ error: `xendit: ${t}` }, { status: 502 });
    }
    const inv = await res.json();
    const status = String(inv?.status || "").toUpperCase(); // PAID | PENDING | EXPIRED

    if (status === "PAID" && pay.status !== "paid") {
      // sync → mark paid
      await admin
        .from("payments")
        .update({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", pay.id);

      await admin
        .from("orders")
        .update({ status: "paid", updated_at: new Date().toISOString() })
        .eq("id", orderId);
    } else if (status === "EXPIRED" && pay.status === "pending") {
      await admin
        .from("payments")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", pay.id);
      await admin
        .from("orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", orderId);
    }

    return NextResponse.json({ ok: true, invoice_status: status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "internal" }, { status: 500 });
  }
}
