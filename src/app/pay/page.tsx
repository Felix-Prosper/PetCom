"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Package2,
  QrCode,
  ShieldCheck,
  X,
  Clock,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/components/AuthProvider";

type OrderRow = {
  id: string;
  user_id: string;
  status: "pending" | "paid" | "cancelled";
  total_amount: number | null;
  shipping_fee: number | null;
  shipping_method: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type ItemRow = {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string | null;
  quantity: number;
  price: number;
  price_at_purchase: number;
  created_at?: string | null;
};

type ProductRow = {
  id: string;
  name: string;
  image_url: string | null;
  price: number | null;
  stock: number | null;
};

const THB = (n?: number | null) =>
  Number(n ?? 0).toLocaleString("th-TH", { minimumFractionDigits: 0 });

const normalizeMethod = (m: string | null) => {
  const s = String(m || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (s === "credit_card") return "credit_card";
  if (s === "cash_on_delivery") return "cash_on_delivery";
  return "promptpay";
};

// mask helper
const maskCardNumber = (v: string) =>
  v.replace(/\s+/g, "").replace(/^(\d{4})\d{8,10}(\d{4})$/, "$1 **** **** $2");
const maskCvv = (_v: string) => "***";
const mmYY = (v: string) => v?.slice(0, 5) || "";

function StatusPill({ status }: { status: OrderRow["status"] }) {
  const base =
    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium";
  if (status === "paid")
    return (
      <span
        className={`${base} bg-green-50 text-green-700 border border-green-200`}
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        ชำระแล้ว
      </span>
    );
  if (status === "cancelled")
    return (
      <span
        className={`${base} bg-gray-50 text-gray-700 border border-gray-200`}
      >
        <X className="w-3.5 h-3.5" />
        ยกเลิกแล้ว
      </span>
    );
  return (
    <span
      className={`${base} bg-amber-50 text-amber-700 border border-amber-200`}
    >
      <Clock className="w-3.5 h-3.5" />
      รอดำเนินการ
    </span>
  );
}

function StatusInline({ status }: { status: OrderRow["status"] }) {
  if (status === "paid")
    return (
      <span className="inline-flex items-center gap-1.5 text-green-700 font-medium">
        <CheckCircle2 className="w-4 h-4" />
        ชำระแล้ว
      </span>
    );
  if (status === "cancelled")
    return (
      <span className="inline-flex items-center gap-1.5 text-gray-700 font-medium">
        <X className="w-4 h-4" />
        ยกเลิกแล้ว
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-yellow-700 font-medium">
      <Clock className="w-4 h-4" />
      รอดำเนินการ
    </span>
  );
}

export default function PayPage() {
  const sp = useSearchParams();
  const orderId = sp.get("order") || "";
  const method = normalizeMethod(sp.get("method"));

  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [order, setOrder] = useState<OrderRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [productMap, setProductMap] = useState<Record<string, ProductRow>>({});
  const [myOrders, setMyOrders] = useState<OrderRow[]>([]);

  const [reserved, setReserved] = useState(false);
  const [autoCancelled, setAutoCancelled] = useState(false);

  // credit card preview (optional)
  const [cardPreview, setCardPreview] = useState<{
    cardName?: string;
    cardNumber?: string;
    expiryDate?: string;
    cvv?: string;
  } | null>(null);

  // --- countdown (PATCH A)
  const countdownReadyRef = useRef(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // xendit invoice
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);

  const isPending = order?.status === "pending";
  const isPaid = order?.status === "paid";
  const canCancel = isPending;

  // ✅ สรุปใหม่จาก items เสมอ (เชื่อถือได้กว่า total_amount ใน DB)
  const subTotal = useMemo(
    () =>
      items.reduce(
        (sum, it) =>
          sum + (it.price_at_purchase ?? it.price ?? 0) * (it.quantity ?? 0),
        0
      ),
    [items]
  );

  const grandTotal = subTotal + (order?.shipping_fee ?? 0);

  const orderIndex = useMemo(() => {
    if (!order?.id) return null;
    const idx = myOrders.findIndex((o) => o.id === order.id);
    return idx >= 0 ? idx + 1 : null;
  }, [myOrders, order?.id]);

  // helpers
  const fmtTime = (sec: number | null) => {
    if (sec == null) return "--:--:--";
    const h = Math.floor(sec / 3600)
      .toString()
      .padStart(2, "0");
    const m = Math.floor((sec % 3600) / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  // ---------- data loaders ----------
  const loadOrder = async (id: string) => {
    const { data: o, error: e1 } = await supabase
      .from("orders")
      .select(
        "id,user_id,status,total_amount,shipping_fee,shipping_method,created_at,updated_at"
      )
      .eq("id", id)
      .maybeSingle();
    if (e1) throw new Error(e1.message);
    if (!o) throw new Error("ไม่พบคำสั่งซื้อที่ระบุ");
    if (!user || o.user_id !== user.id)
      throw new Error("คำสั่งซื้อไม่เป็นของบัญชีนี้");
    setOrder(o as OrderRow);

    const { data: its, error: e2 } = await supabase
      .from("order_items")
      .select(
        "id,order_id,product_id,product_name,quantity,price,price_at_purchase,created_at"
      )
      .eq("order_id", id)
      .order("created_at", { ascending: true });
    if (e2) throw new Error(e2.message);
    setItems((its || []) as ItemRow[]);

    const pids = Array.from(
      new Set((its || []).map((r) => r.product_id).filter(Boolean))
    );
    if (pids.length) {
      const { data: ps, error: e3 } = await supabase
        .from("products")
        .select("id,name,image_url,price,stock")
        .in("id", pids);
      if (e3) throw new Error(e3.message);
      const m: Record<string, ProductRow> = {};
      (ps || []).forEach((p) => (m[p.id] = p as ProductRow));
      setProductMap(m);
    } else {
      setProductMap({});
    }

    // เคยสำรอง stock หรือยัง (optional)
    const { data: mv } = await supabase
      .from("stock_movements")
      .select("id")
      .eq("ref_id", id)
      .eq("reason", "order_reserved")
      .limit(1);
    setReserved(!!(mv && mv.length > 0));
  };

  const loadMyOrders = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("orders")
      .select(
        "id,user_id,status,total_amount,shipping_fee,shipping_method,created_at,updated_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    setMyOrders(((data || []) as OrderRow[]) || []);
  };

  // reserve stock (optional, ของเดิมคุณ)
  const reserveStock = async () => {
    if (!order || reserved || items.length === 0) return;
    for (const it of items) {
      const { data: prod } = await supabase
        .from("products")
        .select("stock")
        .eq("id", it.product_id)
        .maybeSingle();
      const current = Number(prod?.stock ?? 0);
      if (current < it.quantity) {
        throw new Error(
          `สต็อกไม่พอสำหรับสินค้า: ${
            productMap[it.product_id]?.name || it.product_name || it.product_id
          }`
        );
      }
      const { error: eUpd } = await supabase
        .from("products")
        .update({ stock: current - it.quantity })
        .eq("id", it.product_id);
      if (eUpd) throw new Error(eUpd.message);
      await supabase.from("stock_movements").insert({
        product_id: it.product_id,
        qty: -Math.abs(it.quantity),
        reason: "order_reserved",
        ref_id: order.id,
      });
    }
    setReserved(true);
  };

  const returnStockOnCancel = async () => {
    if (!order) return;
    const { data: mv } = await supabase
      .from("stock_movements")
      .select("id")
      .eq("ref_id", order.id)
      .eq("reason", "order_reserved")
      .limit(1);
    if (!(mv && mv.length > 0)) return;

    for (const it of items) {
      const { data: prod } = await supabase
        .from("products")
        .select("stock")
        .eq("id", it.product_id)
        .maybeSingle();
      const current = Number(prod?.stock ?? 0);
      await supabase
        .from("products")
        .update({ stock: current + it.quantity })
        .eq("id", it.product_id);
      await supabase.from("stock_movements").insert({
        product_id: it.product_id,
        qty: Math.abs(it.quantity),
        reason: "order_cancelled",
        ref_id: order.id,
      });
    }
  };

  const handleCancel = async () => {
    if (!order || !canCancel) return;
    setBusy(true);
    setError(null);
    try {
      await returnStockOnCancel();
      const { error: eUpd } = await supabase
        .from("orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", order.id);
      if (eUpd) throw new Error(eUpd.message);
      setOrder((o) => (o ? { ...o, status: "cancelled" } : o));
    } catch (e: any) {
      setError(e.message || "ยกเลิกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!order || order.status !== "pending") return;
    setBusy(true);
    setError(null);
    try {
      const { error: e1 } = await supabase
        .from("orders")
        .update({ status: "paid", updated_at: new Date().toISOString() })
        .eq("id", order.id);
      if (e1) throw new Error(e1.message);

      await supabase.from("payments").insert({
        order_id: order.id,
        user_id: user?.id,
        amount_paid: Number(order.total_amount ?? 0),
        payment_method: method,
        status: "paid",
        paid_at: new Date().toISOString(),
        payment_details:
          method === "credit_card"
            ? {
                preview: {
                  cardName: cardPreview?.cardName || "",
                  cardNumber: maskCardNumber(cardPreview?.cardNumber || ""),
                  expiryDate: mmYY(cardPreview?.expiryDate || ""),
                },
              }
            : { provider: "thai_qr_payment" },
      });

      setOrder((o) => (o ? { ...o, status: "paid" } : o));
    } catch (e: any) {
      setError(e.message || "บันทึกการชำระเงินล้มเหลว");
    } finally {
      setBusy(false);
    }
  };

  // --- PATCH B: setupCountdown
  const setupCountdown = (createdAt?: string | null) => {
    countdownReadyRef.current = false;
    if (!createdAt) {
      setRemaining(null);
      return;
    }
    const created = new Date(createdAt).getTime();
    const expireAt = created + 24 * 60 * 60 * 1000;
    const calc = () => Math.max(0, Math.floor((expireAt - Date.now()) / 1000));

    if (tickRef.current) clearInterval(tickRef.current);
    setRemaining(calc());
    countdownReadyRef.current = true;

    tickRef.current = setInterval(() => setRemaining(calc()), 1000);
  };

  // --- PATCH C: auto-cancel
  useEffect(() => {
    if (!order || !isPending) return;
    if (!countdownReadyRef.current) return;
    if (remaining === 0 && !autoCancelled) {
      setAutoCancelled(true);
      handleCancel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, isPending, order?.id]);

  // ---------- effects ----------
  useEffect(() => {
    if (authLoading) return;
    const boot = async () => {
      try {
        setLoading(true);
        setError(null);
        await loadMyOrders();

        if (!orderId) {
          setOrder(null);
          setItems([]);
          setProductMap({});
          return;
        }
        await loadOrder(orderId);

        try {
          await reserveStock();
        } catch (e: any) {
          setError(e.message);
        }

        if (method === "credit_card") {
          try {
            const raw = sessionStorage.getItem("petcom_checkout_card");
            if (raw) setCardPreview(JSON.parse(raw));
          } catch {}
        }
      } catch (e: any) {
        setError(e.message || "เกิดข้อผิดพลาดในการโหลดคำสั่งซื้อ");
      } finally {
        setLoading(false);
      }
    };
    boot(); // eslint-disable-line
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id, orderId, method]);

  // countdown on order change
  useEffect(() => {
    setupCountdown(order?.created_at || null);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [order?.created_at]);

  // สร้าง invoice (ครั้งแรก) และ set QR
  useEffect(() => {
    if (!order || order.status !== "pending") return;
    if (method !== "promptpay") return;

    (async () => {
      try {
        setInvoiceUrl(null); // เคลียร์ QR เดิม
        const res = await fetch("/api/pay/create-invoice", {
          method: "POST",
          cache: "no-store", // ป้องกัน cache ฝั่ง client
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: order.id,
            method,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "create invoice error");
        setInvoiceUrl(data.invoice_url);
      } catch (e: any) {
        setError(e.message);
      }
    })();
    // เพิ่ม grandTotal เพื่อยิงใหม่ถ้ายอดเปลี่ยน
  }, [order?.id, order?.status, method, grandTotal]);

  // Poll สถานะ order ทุก 4 วิ จนกว่าจะจ่าย/ยกเลิก
  useEffect(() => {
    if (!orderId) return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/pay/order-status?order=${orderId}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (data?.order) {
          setOrder((o) => ({ ...(o || ({} as any)), ...data.order }));
        }
      } catch {}
    }, 4000);
    return () => clearInterval(t);
  }, [orderId]);

  // ---------- UI ----------
  if (authLoading || loading) {
    return (
         <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="text-center">
        <div className="relative w-16 h-16 mx-auto mb-4">
          <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
          <div className="absolute inset-2 bg-blue-100 rounded-full animate-pulse"></div>
        </div>

        <p className="text-gray-700 font-medium text-lg">กำลังโหลดหน้า</p>

        <div className="flex items-center justify-center gap-1 mt-2">
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></span>
        </div>
      </div>
    </div>
    );
  }

  if (!orderId) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow-sm">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center">
              <div className="w-8 h-8 bg-blue-600 rounded-lg mr-3 flex items-center justify-center">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              <span className="font-bold text-xl text-gray-900">PETCOM</span>
            </Link>
            <Link
              href="/cart"
              className="text-gray-600 hover:text-blue-600 flex items-center"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> กลับไปตะกร้า
            </Link>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-xl shadow p-6">
            <h1 className="text-lg font-semibold mb-4">
              เลือกคำสั่งซื้อเพื่อชำระเงิน
            </h1>
            {error && (
              <div className="mb-4 text-sm text-red-600 flex items-center">
                <AlertCircle className="w-4 h-4 mr-2" />
                {error}
              </div>
            )}
            {myOrders.length === 0 ? (
              <div className="text-center text-gray-600 py-10">
                ยังไม่มีคำสั่งซื้อ
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((o, i) => (
                  <div
                    key={o.id}
                    className="p-4 border rounded-lg flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold">
                        คำสั่งซื้อรายการที่ {i + 1}
                      </div>
                      <div className="text-sm text-gray-600 flex items-center gap-2 mt-0.5">
                        <StatusPill status={o.status} />
                        <span className="opacity-70">•</span>ยอดรวม ฿
                        {THB(o.total_amount)}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/pay?order=${o.id}`}
                        className={`px-3 py-2 rounded-lg ${
                          o.status === "pending"
                            ? "bg-blue-600 text-white hover:bg-blue-700"
                            : "border hover:bg-gray-50"
                        } text-sm`}
                      >
                        {o.status === "pending" ? "ไปชำระเงิน" : "เปิดดู"}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <div className="w-8 h-8 bg-blue-600 rounded-lg mr-3 flex items-center justify-center">
              <span className="text-white font-bold text-sm">P</span>
            </div>
            <span className="font-bold text-xl text-gray-900">PETCOM</span>
          </Link>
          <Link
            href="/profile?tab=orders"
            className="text-gray-600 hover:text-blue-600"
          >
            ประวัติการสั่งซื้อ
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ซ้าย: รายการสินค้า */}
        <section className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-lg font-semibold">
                {orderIndex
                  ? `คำสั่งซื้อรายการที่ ${orderIndex}`
                  : "คำสั่งซื้อ"}
              </h1>
              <div className="text-sm">
                สถานะ: <StatusInline status={order?.status as any} />
              </div>
            </div>

            {isPending && (
              <div className="mb-4 flex items-center text-sm text-gray-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <Clock className="w-4 h-4 mr-2 text-amber-600" />
                ชำระเงินภายใน <b className="mx-1">{fmtTime(remaining)}</b>{" "}
                มิฉะนั้นระบบจะยกเลิกคำสั่งซื้ออัตโนมัติ
              </div>
            )}

            <div className="divide-y">
              {items.map((it) => {
                const p = productMap[it.product_id];
                return (
                  <div
                    key={it.id}
                    className="py-3 flex items-center gap-3 text-sm"
                  >
                    <div className="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden">
                      {p?.image_url ? (
                        <Image
                          src={p.image_url}
                          alt={p?.name || it.product_name || ""}
                          width={56}
                          height={56}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <Package2 className="w-6 h-6 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {p?.name || it.product_name || it.product_id}
                      </div>
                      <div className="text-gray-600">จำนวน {it.quantity}</div>
                    </div>
                    <div className="font-semibold">
                      ฿
                      {THB(
                        (it.price_at_purchase ?? it.price ?? 0) * it.quantity
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ขวา: กล่องจ่ายเงิน */}
        <aside className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow p-6 sticky top-6">
            {error && (
              <div className="mb-4 text-sm text-red-600 flex items-center">
                <AlertCircle className="w-4 h-4 mr-2" />
                {error}
              </div>
            )}

            {method === "credit_card" ? (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-2 flex items-center">
                  <CreditCard className="w-4 h-4 mr-2" />
                  ชำระด้วยบัตรเครดิต/เดบิต
                </h3>
                {cardPreview ? (
                  <div className="rounded-lg border p-3 bg-gray-50 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">ชื่อบนบัตร</span>
                      <span className="font-medium">
                        {cardPreview.cardName || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">หมายเลขบัตร</span>
                      <span className="font-medium">
                        {maskCardNumber(cardPreview.cardNumber || "")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">วันหมดอายุ</span>
                      <span className="font-medium">
                        {mmYY(cardPreview.expiryDate || "")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">CVV</span>
                      <span className="font-medium">{maskCvv("")}</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border p-3 bg-gray-50 text-xs text-gray-600">
                    * ไม่พบบันทึกบัตรจากหน้า Checkout
                  </div>
                )}
              </div>
            ) : (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-2 flex items-center">
                  <QrCode className="w-4 h-4 mr-2" />
                  ชำระด้วย Thai QR Payment
                </h3>
                <div className="rounded-xl border p-4 text-center">
                  <div className="text-xs text-gray-600 mb-2">
                    ยอดที่จะชำระทั้งหมด
                  </div>
                  <div className="text-2xl font-bold mb-3">
                    ฿{THB(grandTotal)}
                  </div>

                  {/* แสดง QR จาก invoice_url (ใช้บริการสร้าง QR ชั่วคราว) */}
                  <div className="mx-auto w-56 h-56 rounded-lg bg-gray-100 flex items-center justify-center mb-2 overflow-hidden">
                    {invoiceUrl ? (
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                          invoiceUrl
                        )}`}
                        alt="QR"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-24 h-24 text-gray-400" />
                    )}
                  </div>

                  <div className="text-xs text-gray-600">
                    โปรดชำระภายใน <b>{fmtTime(remaining)}</b>
                  </div>
                </div>
                {/* ปุ่มรีเฟรช QR (optional) */}
                <button
                  onClick={() => {
                    // บังคับเรียก effect ใหม่ (เปลี่ยน grandTotal เล็กน้อยหรือใช้ state toggle ก็ได้)
                    setInvoiceUrl(null);
                    // trigger สร้างใหม่ด้วยการ setState dummy
                    // หรือจะยิงซ้ำตรงๆ ก็ได้:
                    fetch("/api/pay/create-invoice", {
                      method: "POST",
                      cache: "no-store",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ orderId: order!.id, method }),
                    })
                      .then(async (r) => {
                        const d = await r.json();
                        if (!r.ok)
                          throw new Error(d.error || "create invoice error");
                        setInvoiceUrl(d.invoice_url);
                      })
                      .catch((err) => setError(String(err.message || err)));
                  }}
                  className="mt-2 text-xs underline text-gray-600 hover:text-gray-900"
                >
                  รีเฟรช QR
                </button>
              </div>
            )}

            <h2 className="text-base font-semibold mb-3">สรุปการชำระเงิน</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">ยอดรวม</span>
                <span>฿{THB(subTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">ค่าจัดส่ง</span>
                <span>฿{THB(order?.shipping_fee)}</span>
              </div>
              <hr className="my-2" />
              <div className="flex justify-between text-lg font-semibold">
                <span>ยอดสุทธิ</span>
                <span className="text-blue-600">฿{THB(grandTotal)}</span>
              </div>
            </div>

            <div className="mt-6 p-3 rounded-lg bg-gray-50 flex items-center">
              <ShieldCheck className="w-5 h-5 text-green-600 mr-2" />
              <div className="text-xs">
                ระบบปกป้องผู้ซื้อ — ข้อมูลถูกเข้ารหัส
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {isPending ? (
                <>
                  <button
                    onClick={handleMarkPaid}
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center py-3 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <CreditCard className="w-5 h-5 mr-2" />
                    )}{" "}
                    ชำระเงินแล้ว
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center py-3 rounded-lg border hover:bg-gray-50 disabled:opacity-60"
                  >
                    <X className="w-5 h-5 mr-2" /> ยกเลิกคำสั่งซื้อ
                  </button>
                </>
              ) : isPaid ? (
                <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm flex items-center">
                  <CheckCircle2 className="w-5 h-5 mr-2" />{" "}
                  ชำระเงินเรียบร้อยแล้ว
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-gray-50 text-gray-700 text-sm">
                  คำสั่งซื้อถูกยกเลิก
                </div>
              )}
              <Link
                href="/account?tab=orders"
                className="block text-center w-full py-3 rounded-lg border hover:bg-gray-50"
              >
                ดูประวัติการสั่งซื้อ
              </Link>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
