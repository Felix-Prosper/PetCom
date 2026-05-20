"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/components/AuthProvider";

import DashboardLayout from "./components/DashboardLayout";
import DashboardTab from "./components/DashboardTab";
import ProductsTab from "./components/ProductsTab";
import UserTab from "./components/UserTab";
import Catagories from "./components/CategoriesTab";
import BrandTab from "./components/BrandTab";
import OrderTab from "./components/OrderTab";

export default function DashboardPage() {
  const router = useRouter();
  const { user, session, loading, supabase } = useAuth(); // ✅ ใช้ client/สถานะจาก AuthProvider

  const [activeTab, setActiveTab] = useState("dashboard");
  const [error, setError] = useState<string | null>(null);
  const [selectedDateRange, setSelectedDateRange] = useState("7d");
  const [pageLoading, setPageLoading] = useState(true); // loading สำหรับเพจนี้
  const [isAdmin, setIsAdmin] = useState(false);

  const [dashboardData, setDashboardData] = useState({
    products: [] as any[],
    orders: [] as any[],
    customers: [] as any[],
    stats: {
      revenue: { total: 0, change: 0, trend: "up" as const },
      orders: { total: 0, change: 0, trend: "up" as const },
      customers: { total: 0, change: 0, trend: "up" as const },
      products: { total: 0, change: 0, trend: "up" as const },
    },
  });

  // เช็คสิทธิ์ admin
  useEffect(() => {
    if (loading) return; // รอสถานะ auth จาก AuthProvider

    const guard = async () => {
      if (!session || !user) {
        router.replace("/");
        return;
      }

      // ดึง role จากโปรไฟล์ของ user ปัจจุบัน
      const { data: profile, error: roleErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (roleErr) {
        console.error(roleErr);
        setPageLoading(false);
        return;
      }

      if (!profile || profile.role !== "admin") {
        setIsAdmin(false);
        setPageLoading(false);
        return;
      }

      // ผ่านสิทธิ์ → โหลดข้อมูลแดชบอร์ด
      setIsAdmin(true);
      await fetchDashboardData();
      setPageLoading(false);
    };

    guard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, session, user]);

  const fetchDashboardData = useCallback(async () => {
    try {
      const [productsResponse, ordersResponse, customersResponse] =
        await Promise.all([
          fetch("/api/products"),
          fetch("/api/orders"),
          fetch("/api/customers"),
        ]);

      const productsData = await productsResponse.json();
      const ordersData = await ordersResponse.json();
      const customersData = await customersResponse.json();

      const products = productsData.products || [];
      const orders = ordersData.orders || [];
      const customers = customersData.customers || [];

      const revenueTotal = orders.reduce(
        (sum: number, o: any) => sum + (o.total || 0),
        0
      );

      setDashboardData({
        products,
        orders,
        customers,
        stats: {
          revenue: { total: revenueTotal, change: 0, trend: "up" },
          orders: { total: orders.length, change: 0, trend: "up" },
          customers: { total: customers.length, change: 0, trend: "up" },
          products: { total: products.length, change: 0, trend: "up" },
        },
      });
      setError(null);
    } catch (e) {
      console.error(e);
      setError("เกิดข้อผิดพลาดในการโหลดข้อมูล");
    }
  }, []);

  const renderTabContent = () => {
    switch (activeTab) {
      case "dashboard":
        return (
          <DashboardTab
            stats={dashboardData.stats}
            products={dashboardData.products}
            orders={dashboardData.orders}
            setActiveTab={setActiveTab}
            selectedDateRange={selectedDateRange}
            setSelectedDateRange={setSelectedDateRange}
          />
        );
      case "products":
        return <ProductsTab />;
      case "orders":
        return (
          <div className="p-6">
            <OrderTab />
          </div>
        );
      case "customers":
        return (
          <div className="p-6">
            <UserTab />
          </div>
        );
      case "brands":
        return (
          <div className="p-6">
            <BrandTab />
          </div>
        );
      case "categories":
        return (
          <div className="p-6">
            <Catagories />
          </div>
        );
      default:
        return (
          <DashboardTab
            stats={dashboardData.stats}
            products={dashboardData.products}
            orders={dashboardData.orders}
            setActiveTab={setActiveTab}
            selectedDateRange={selectedDateRange}
            setSelectedDateRange={setSelectedDateRange}
          />
        );
    }
  };

  if (pageLoading) {
    // ใช้ pageLoading แทน loading จาก AuthProvider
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

  // แสดงข้อความเมื่อไม่ใช่ admin
  if (!pageLoading && !isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-lg shadow-md max-w-md">
          <div className="text-red-500 text-6xl mb-4">🚫</div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            คุณไม่ใช่ Admin
          </h2>
          <p className="text-gray-600 mb-4">
            ขออภัย คุณไม่มีสิทธิ์เข้าถึงหน้านี้
            เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถเข้าถึงได้
          </p>
          <button
            onClick={() => router.push("/")}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-lg shadow-md max-w-md">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            เกิดข้อผิดพลาด
          </h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={fetchDashboardData}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            ลองใหม่
          </button>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderTabContent()}
    </DashboardLayout>
  );
}
