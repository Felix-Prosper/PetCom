"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function PaySuccessPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const orderId = sp.get("order") || "";

  useEffect(() => {
    // เคลียร์ local/session ที่เกี่ยวกับ checkout ถ้ามี
    sessionStorage.removeItem("petcom_checkout_card");

    // รอ 1–2 วิ ให้ webhook/supabase sync แล้วพากลับไปหน้าแสดงรายละเอียดคำสั่งซื้อ
    const t = setTimeout(() => {
      router.replace(`/pay?order=${orderId}&method=promptpay`);
    }, 1500);
    return () => clearTimeout(t);
  }, [orderId, router]);
// C1 (เพิ่ม useEffect นี้เข้าไป)
useEffect(() => {
  const sp = new URLSearchParams(window.location.search);
  const order = sp.get("order");
  if (!order) return;

  (async () => {
    try {
      await fetch(`/api/pay/reconcile?order=${encodeURIComponent(order)}`, {
        method: "GET",
        cache: "no-store",
      });
      // แล้วค่อย redirect กลับไปหน้า order หรือรีเฟรช
    } catch {}
  })();
}, []);

  return (
    <main className="min-h-[70vh] flex items-center justify-center">
      <div className="text-center">
        <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-7 h-7 text-green-600">
            <path
              fill="currentColor"
              d="M9 16.2l-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5z"
            />
          </svg>
        </div>
        <h1 className="text-xl font-semibold">ชำระเงินสำเร็จ</h1>
        <p className="text-gray-600 mt-1">กำลังพากลับไปหน้าคำสั่งซื้อ…</p>
      </div>
    </main>
  );
}
