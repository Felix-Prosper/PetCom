// 1-2 (โค้ดใหม่ – วางทับ)
import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from "@/lib/supabase-server";

const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY!;
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL!;
const XENDIT_AUTH =
  "Basic " + Buffer.from(XENDIT_SECRET_KEY + ":").toString("base64");

// ปิด invoice เก่าบน Xendit (รองรับ path ปัจจุบัน และ fallback แบบมี !)
async function expireXenditInvoice(invId: string) {
  const headers = { Authorization: XENDIT_AUTH };
  try {
    let res = await fetch(`https://api.xendit.co/v2/invoices/${invId}/expire`, {
      method: "POST",
      headers,
    });
    if (res.ok) return true;

    // สำหรับบางบัญชีเก่าที่ใช้ /expire!
    res = await fetch(`https://api.xendit.co/v2/invoices/${invId}/expire!`, {
      method: "POST",
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orderId, method = "promptpay" } = await req.json();
    if (!orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    // 1) auth
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user)
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    // 2) อ่านออเดอร์
    const admin = createSupabaseAdminClient();
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select("id,user_id,status,total_amount,shipping_fee")
      .eq("id", orderId)
      .maybeSingle();
    if (orderErr) throw new Error(orderErr.message);
    if (!order)
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (order.user_id !== user.id)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (order.status !== "pending") {
      return NextResponse.json(
        { error: `Order status is ${order.status}` },
        { status: 400 }
      );
    }

    const amount = Number(order.total_amount ?? 0);

    // 3) ยกเลิก payment เดิมที่ยัง pending + expire invoice เดิม
    const { data: pendings } = await admin
      .from("payments")
      .select("id,payment_details")
      .eq("order_id", order.id)
      .eq("payment_method", method)
      .eq("status", "pending");

    if (pendings?.length) {
      for (const p of pendings) {
        const invId = p?.payment_details?.xendit_invoice_id;
        if (invId) await expireXenditInvoice(invId);
      }
      await admin
        .from("payments")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .in(
          "id",
          pendings.map((p: any) => p.id)
        );
    }

    // 4) สร้าง invoice ใหม่เสมอ (external_id ใหม่ + Idempotency-Key กันคลิกซ้ำ)
    const external_id = `order_${order.id}_${Date.now()}`;
    const idempotencyKey = `${external_id}_${
      crypto.randomUUID?.() || Math.random().toString(36).slice(2)
    }`;

    const payload = {
      external_id,
      payer_email: user.email ?? undefined,
      description: `PetCom Order ${order.id}`,
      amount,
      currency: "THB",
      invoice_duration: 24 * 60 * 60, // 24 ชั่วโมง
      success_redirect_url: `${BASE_URL}/pay/success?order=${order.id}`,
      failure_redirect_url: `${BASE_URL}/pay?order=${order.id}`,
      payment_methods: ["PROMPTPAY"], // ให้แสดงเฉพาะ PromptPay
      should_send_email: false,
      metadata: { order_id: order.id },
    };

    const resp = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: XENDIT_AUTH,
        "Xendit-Idempotency-Key": idempotencyKey,
      } as any,
      cache: "no-store",
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const err = await resp.text();
      return NextResponse.json(
        { error: `Xendit error: ${err}` },
        { status: 500 }
      );
    }
    const inv = await resp.json();

    // 5) บันทึก payment pending ใหม่
    const { error: insErr } = await admin.from("payments").insert({
      order_id: order.id,
      user_id: order.user_id,
      amount_paid: amount,
      payment_method: method,
      status: "pending",
      payment_details: {
        provider: "xendit",
        xendit_invoice_id: inv.id,
        invoice_url: inv.invoice_url,
        external_id,
      },
    });
    if (insErr) throw new Error(insErr.message);

    const res = NextResponse.json(
      { ok: true, invoice_id: inv.id, invoice_url: inv.invoice_url },
      { status: 201 }
    );
    // กัน cache ระหว่างทาง
    res.headers.set("Cache-Control", "no-store, no-cache, max-age=0");
    return res;
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message ?? "Internal error" },
      { status: 500 }
    );
  }
}
