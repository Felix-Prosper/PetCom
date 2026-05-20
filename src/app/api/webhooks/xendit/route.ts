// A2 (ใหม่ – วางทับ)
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase-server";

const XENDIT_CALLBACK_TOKEN = process.env.XENDIT_CALLBACK_TOKEN!;
if (!XENDIT_CALLBACK_TOKEN) {
  console.warn("[xendit-webhook] XENDIT_CALLBACK_TOKEN is not set");
}

export async function POST(req: NextRequest) {
  try {
    // --- verify simple token (ตั้งใน Dashboard → Webhook token) ---
    const token = req.headers.get("x-callback-token");
    if (!token || token !== XENDIT_CALLBACK_TOKEN) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    // ตัวอย่าง payload สำคัญ ๆ :
    // body.event = "invoice.paid" | "invoice.expired"
    // body.data.id = xendit_invoice_id
    // body.data.status = "PAID" | "EXPIRED" | "PENDING"
    // body.data.external_id = "order_{orderId}_{timestamp}"

    const event = String(body?.event || "").toLowerCase();
    const data = body?.data || {};
    const invoiceId = data?.id as string | undefined;
    const invoiceStatus = String(data?.status || "").toUpperCase();
    const externalId = String(data?.external_id || "");

    if (!invoiceId || !externalId) {
      return NextResponse.json({ error: "invalid payload" }, { status: 400 });
    }

    // ดึง orderId จาก external_id: "order_<orderId>_<ts>"
    const parts = externalId.split("_");
    const orderId = parts.length >= 2 ? parts[1] : null;
    if (!orderId) {
      return NextResponse.json(
        { error: "invalid external_id" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    // หา payment pending ล่าสุดของออเดอร์นี้ + invoiceId ตรงกัน
    const { data: payments } = await admin
      .from("payments")
      .select("id,status,order_id,payment_method,payment_details")
      .eq("order_id", orderId)
      .eq("status", "pending");

    const target = (payments || []).find(
      (p: any) => p?.payment_details?.xendit_invoice_id === invoiceId
    );

    // helper: อัปเดตสถานะ order + payment
    const markPaid = async () => {
      // idempotent: กันอัปเดตซ้ำ
      if (target?.status === "paid") return;

      // 1) อัปเดต payments
      if (target?.id) {
        await admin
          .from("payments")
          .update({
            status: "paid",
            paid_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", target.id);
      }

      // 2) อัปเดต orders
      await admin
        .from("orders")
        .update({ status: "paid", updated_at: new Date().toISOString() })
        .eq("id", orderId);
    };

    const markExpired = async () => {
      // คืนสต็อกถ้าเคย reserve (ทำแบบเดียวกับฟังก์ชัน returnStockOnCancel ที่ฝั่ง client ทำ)
      // ที่นี่ทำแบบง่าย: แค่ปิดออเดอร์เป็น cancelled; ถ้าต้องคืนสต็อกด้วย ให้ย้าย logic คืนสต็อกมาไว้ใน edge function/ที่นี่
      if (target?.id) {
        await admin
          .from("payments")
          .update({
            status: "cancelled",
            updated_at: new Date().toISOString(),
          })
          .eq("id", target.id);
      }
      await admin
        .from("orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", orderId);
    };

    // จัดการตามเหตุการณ์
    if (event === "invoice.paid" || invoiceStatus === "PAID") {
      await markPaid();
    } else if (event === "invoice.expired" || invoiceStatus === "EXPIRED") {
      await markExpired();
    } else {
      // event อื่น ๆ ข้ามไป
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[xendit-webhook] error:", e);
    return NextResponse.json(
      { error: e?.message || "internal" },
      { status: 500 }
    );
  }
}
