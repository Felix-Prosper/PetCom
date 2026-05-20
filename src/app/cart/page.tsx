// src/app/cart/page.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Tag, Truck, Shield, CreditCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { CartProvider, useCart } from "../contexts/CartContext";
import CartItem from "./components/CartItem";
import { useAuth } from "@/app/components/AuthProvider";

export default function ShoppingCartPage() {
  // ห่อคอมโพเนนต์ด้วย CartProvider เพื่อให้ useCart ทำงานได้
  return (
    <CartProvider>
      <CartPageContent />
    </CartProvider>
  );
}

function CartPageContent() {
  const { items, isLoading } = useCart();
  const router = useRouter();
  const { user } = useAuth();

  // state สำหรับจัดการรหัสส่วนลด
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    discount: number;
    name: string;
  } | null>(null);

  // คำนวณยอดรวมและส่วนลดจากตะกร้าสินค้า
  const { savings, subtotal } = useMemo(() => {
    let s = 0;
    let sub = 0;
    for (const it of items) {
      const price = Number(it.price ?? 0);
      const qty = Number(it.quantity ?? 0);
      const origPrice = Number(it.originalPrice ?? 0);
      sub += price * qty;
      if (origPrice > price) s += (origPrice - price) * qty;
    }
    return { savings: s, subtotal: sub };
  }, [items]);

  // ส่วนลดจากรหัสโปรโมชั่น
  const promoDiscount = appliedPromo
    ? Math.floor(subtotal * appliedPromo.discount)
    : 0;

  // ค่าจัดส่ง: ฟรีถ้ายอดถึง 1,000
  const shippingFee = subtotal >= 1000 ? 0 : 50;
  // ยอดสุทธิ
  const total = subtotal - promoDiscount + shippingFee;

  // ตรวจสอบและใช้รหัสส่วนลด
  const applyPromo = () => {
    const codes: Record<string, { discount: number; name: string }> = {
      SAVE10: { discount: 0.1, name: "ลด 10%" },
      NEWBIE: { discount: 0.15, name: "สมาชิกใหม่ลด 15%" },
      PETLOVER: { discount: 0.05, name: "คนรักสัตว์ลด 5%" },
    };
    const c = promoCode.trim().toUpperCase();
    if (codes[c]) {
      setAppliedPromo(codes[c]);
      setPromoCode("");
    } else {
      alert("รหัสส่วนลดไม่ถูกต้อง");
    }
  };
  const groupedItems = useMemo(() => {
    const map = new Map<string, any>();
    for (const it of items) {
      const key = `${it.id}-${it.size ?? ""}`;
      if (map.has(key)) {
        const existing = map.get(key);
        existing.quantity += it.quantity ?? 1;
      } else {
        map.set(key, { ...it });
      }
    }
    return Array.from(map.values());
  }, [items]);
  // Layout helpers สำหรับปรับ padding ตามความสูง header
  const HEADER_H = 72;
  const PageWrapper: React.FC<{ children: React.ReactNode }> = ({
    children,
  }) => (
    <div
      className="min-h-[100dvh] bg-gray-50 overflow-y-auto pt-[var(--header-h)]"
      style={{ ["--header-h" as any]: `${HEADER_H}px` }}
    >
      {children}
    </div>
  );
  const Centered: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <div
        className="min-h-[calc(100dvh-var(--header-h))] flex items-center justify-center"
        style={{ ["--header-h" as any]: `${HEADER_H}px` }}
      >
        {children}
      </div>
    </div>
  );

  // กำลังโหลดตะกร้า
  if (isLoading) {
    return (
      <PageWrapper>
        <Centered>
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
        </Centered>
      </PageWrapper>
    );
  }

  // ผู้ใช้ยังไม่ได้เข้าสู่ระบบ
  if (!user) {
    return (
      <PageWrapper>
        <Centered>
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="mb-4">กรุณาเข้าสู่ระบบก่อนใช้งานตะกร้า</p>
            <Link
              href="/login"
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              ไปหน้าเข้าสู่ระบบ
            </Link>
          </div>
        </Centered>
      </PageWrapper>
    );
  }

  // ตะกร้าไม่มีสินค้า
  if (items.length === 0) {
    return (
      <PageWrapper>
        <Centered>
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="mb-4">ตะกร้าของคุณว่างเปล่า</p>
            <img
              src="/empty-cart.png"
              alt="Empty Cart"
              className="mx-auto mb-4 w-32 h-32"
            />
            <Link
              href="/"
              className="inline-flex items-center text-blue-600 hover:text-blue-700 font-medium pl-2 pr-2"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              เลือกซื้อสินค้าเพิ่มเติม
            </Link>
          </div>
        </Centered>
      </PageWrapper>
    );
  }

  // แสดงรายการสินค้าและสรุปคำสั่งซื้อ
  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ซ้าย: รายการสินค้าในตะกร้า */}
          <div className="lg:col-span-2 lg:pr-1">
            <div className="bg-white rounded-lg shadow-sm">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  สินค้าในตะกร้า ({items.length} รายการ)
                </h2>
              </div>
              <div className="divide-y divide-gray-200 ...">
                {groupedItems.map((item) => (
                  <CartItem key={`${item.id}-${item.size ?? ""}`} item={item} />
                ))}
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center text-blue-600 hover:text-blue-700 font-medium"
              >
                <ArrowLeft className="w-5 h-5 mr-2" />
                เลือกซื้อสินค้าเพิ่มเติม
              </Link>
            </div>
          </div>

          {/* ขวา: สรุปคำสั่งซื้อ */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm lg:sticky lg:top-4">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  สรุปคำสั่งซื้อ
                </h2>
              </div>
              <div className="p-6 space-y-4">
                {/* แสดงราคาสินค้า/ส่วนลด/ค่าจัดส่ง */}
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">ราคาสินค้า</span>
                    <span className="font-medium">
                      ฿{subtotal.toLocaleString()}
                    </span>
                  </div>
                  {savings > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>ส่วนลดสินค้า</span>
                      <span>-฿{savings.toLocaleString()}</span>
                    </div>
                  )}
                  {appliedPromo && (
                    <div className="flex justify-between text-green-600">
                      <span>ส่วนลดรหัส ({appliedPromo.name})</span>
                      <span>-฿{promoDiscount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-600">ค่าจัดส่ง</span>
                    <span
                      className={`font-medium ${
                        shippingFee === 0 ? "text-green-600" : ""
                      }`}
                    >
                      {shippingFee === 0 ? "ฟรี" : `฿${shippingFee}`}
                    </span>
                  </div>
                  {subtotal < 1000 && (
                    <div className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg">
                      ซื้อเพิ่ม ฿{(1000 - subtotal).toLocaleString()}{" "}
                      รับฟรีค่าส่ง!
                    </div>
                  )}
                </div>

                {/* รวมทั้งหมดและปุ่มดำเนินการชำระเงิน */}
                <div className="border-t border-gray-200 pt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold text-gray-900">
                      รวมทั้งหมด
                    </span>
                    <span className="text-2xl font-bold text-blue-600">
                      ฿{total.toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => router.push("/checkout")}
                  className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
                >
                  <CreditCard className="w-5 h-5" />
                  <span>ดำเนินการชำระเงิน</span>
                </button>

                <div className="grid grid-cols-3 gap-2 text-xs text-gray-600 mt-4">
                  <div className="text-center">
                    <Shield className="w-5 h-5 mx-auto mb-1" />
                    <span>ปลอดภัย 100%</span>
                  </div>
                  <div className="text-center">
                    <Truck className="w-5 h-5 mx-auto mb-1" />
                    <span>จัดส่งรวดเร็ว</span>
                  </div>
                  <div className="text-center">
                    <Tag className="w-5 h-5 mx-auto mb-1" />
                    <span>ราคาดีที่สุด</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* /สรุปคำสั่งซื้อ */}
        </div>
      </div>
    </PageWrapper>
  );
}
