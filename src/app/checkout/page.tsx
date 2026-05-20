"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ShoppingCart,
  ArrowLeft,
  CreditCard,
  Truck,
  MapPin,
  User,
  CheckCircle,
  Package,
  Clock,
  Shield,
  Edit,
  Plus,
  AlertCircle,
  RefreshCw,
  X,
  Lock,
} from "lucide-react";
import dynamic from "next/dynamic";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/components/AuthProvider";
import { useCart } from "@/app/contexts/CartContext";

// ---------------- Utils ----------------
const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

const normalizePaymentMethod = (m: string) => {
  const s = String(m || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (s === "credit_card") return "credit_card";
  if (s === "promptpay") return "promptpay";
  if (s === "cash_on_delivery") return "cash_on_delivery";
  if (s === "credit-card") return "credit_card";
  if (s === "cash-on-delivery") return "cash_on_delivery";
  return "promptpay";
};

async function resolveProductIds(items: any[]) {
  const need = items.filter((i) => !isUuid(i.id));
  if (need.length === 0) {
    const m = new Map();
    items.forEach((i) => m.set(i.id, i.id));
    return m;
  }
  const names = [...new Set(need.map((i) => i.name).filter(Boolean))];
  if (names.length === 0) return new Map();
  const { data, error } = await supabase
    .from("products")
    .select("id,name")
    .in("name", names);
  if (error) throw error;
  const map = new Map();
  data?.forEach((p: any) => map.set(p.name, p.id));
  items.forEach((i) => {
    if (isUuid(i.id)) map.set(i.id, i.id);
  });
  return map;
}

// debounce helper
const debounce = (fn: any, ms = 350) => {
  let t: any;
  return (...args: any[]) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

// parse address from Nominatim
function parseNominatimAddress(
  address: any,
  top?: { name?: string; display_name?: string }
) {
  const a = address || {};
  const firstFromDisplay = (top?.display_name || "").split(",")[0]?.trim();

  const pick = (...keys: string[]) => {
    for (const k of keys) if (a[k]) return a[k];
    return "";
  };
  const line =
    [
      pick("house_number", "house_name"),
      pick(
        "road",
        "residential",
        "neighbourhood",
        "quarter",
        "hamlet",
        "village",
        "pedestrian",
        "path",
        "footway"
      ),
    ]
      .filter(Boolean)
      .join(" ") ||
    pick("building", "amenity", "shop") ||
    a.name ||
    firstFromDisplay ||
    "";

  // หาเขต/อำเภอให้ได้มากสุด
  const district =
    pick(
      "suburb",
      "city_district",
      "state_district",
      "district",
      "county",
      "municipality",
      "town",
      "city"
    ) || "";

  // จังหวัด
  const province = pick("state", "province", "region") || "";

  // รหัสไปรษณีย์
  const postalCode = pick("postcode") || "";

  return { address: line, district, province, postalCode };
}
// Leaflet map (no SSR)
const MapPicker = dynamic(() => import("@/app/components/MapPickerLeaflet"), {
  ssr: false,
});

// ---------------- Component ----------------
export default function CheckoutPage() {
  const router = useRouter();
  const {
    items: cartItems = [],
    subtotal: cartSubtotal = 0,
    clearCart,
  } = useCart();

  const { user: authUser, loading: authLoading } = useAuth();
  const [user, setUser] = useState<any>(null);

  // UI / data states
  const [mounted, setMounted] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [loadingError, setLoadingError] = useState<string | null>(null);

  const [customerInfo, setCustomerInfo] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });

  const [shippingAddress, setShippingAddress] = useState<any>({
    address: "",
    district: "",
    province: "",
    postalCode: "",
    note: "",
    lat: null as null | number,
    lng: null as null | number,
    placeId: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("promptpay");
  const [paymentInfo, setPaymentInfo] = useState({
    cardNumber: "",
    cardName: "",
    expiryDate: "",
    cvv: "",
  });

  const [shippingMethod, setShippingMethod] = useState("standard");
  const [isProcessing, setIsProcessing] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Address management
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null
  );
  const [showAddressOptions, setShowAddressOptions] = useState(false);
  const [loadedFromProfile, setLoadedFromProfile] = useState(false);
  const [dataSource, setDataSource] = useState("");

  // Map & autocomplete
  const [showMap, setShowMap] = useState(false);
  const [addrQuery, setAddrQuery] = useState("");
  const [addrSuggestions, setAddrSuggestions] = useState<any[]>([]);
  const [showAddrSuggest, setShowAddrSuggest] = useState(false);

  const debouncedSearch = useMemo(
    () =>
      debounce(async (q: string) => {
        if (!q || q.length < 3) {
          setAddrSuggestions([]);
          setShowAddrSuggest(false);
          return;
        }
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
          q
        )}&countrycodes=th&addressdetails=1&limit=5`;
        const res = await fetch(url, { headers: { "Accept-Language": "th" } });
        const data = await res.json();
        setAddrSuggestions(data || []);
        setShowAddrSuggest(true);
      }, 400),
    []
  );

  useEffect(() => {
    debouncedSearch(addrQuery);
  }, [addrQuery, debouncedSearch]);

  // Price calculations
  const subtotal = cartSubtotal || 0;
  const savings = cartItems.reduce((sum: number, item: any) => {
    if (item.originalPrice)
      return sum + (item.originalPrice - item.price) * item.quantity;
    return sum;
  }, 0);
  const shippingFee =
    shippingMethod === "express" ? 100 : subtotal >= 1000 ? 0 : 50;
  const total = subtotal + shippingFee;

  const shippingMethods = [
    {
      id: "standard",
      name: "จัดส่งปกติ",
      description: "3-5 วันทำการ",
      price: subtotal >= 1000 ? 0 : 50,
      icon: <Package className="w-5 h-5" />,
    },
    {
      id: "express",
      name: "จัดส่งด่วน",
      description: "1-2 วันทำการ",
      price: 100,
      icon: <Clock className="w-5 h-5" />,
    },
  ];

  const paymentMethods = [
    {
      id: "promptpay",
      name: "PromptPay / QR",
      description: "สแกนจ่ายได้ทันที",
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      id: "credit-card",
      name: "บัตรเครดิต/เดบิต",
      description: "Visa, Mastercard, JCB",
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      id: "cash-on-delivery",
      name: "เก็บเงินปลายทาง",
      description: "ชำระเมื่อรับสินค้า",
      icon: <CreditCard className="w-5 h-5" />,
    },
  ];

  // ---------- helpers ----------
  const selectAddress = (address: any) => {
    setShippingAddress({
      address: address.address_line || "",
      district: address.district || "",
      province: address.province || "",
      postalCode: address.zipcode || "",
      note: "",
      lat: null,
      lng: null,
      placeId: "",
    });
    setSelectedAddressId(address.id);
    setShowAddressOptions(false);
  };

  const loadUserFromDatabase = async (userId: string, userEmail?: string) => {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (profileError && profileError.code !== "PGRST116") {
      console.log("Profile error:", profileError);
    }

    setCustomerInfo({
      firstName:
        profile?.full_name?.split(" ")[0] || userEmail?.split("@")[0] || "",
      lastName: profile?.full_name?.split(" ").slice(1).join(" ") || "",
      email: userEmail || "",
      phone: profile?.phone_number || "",
    });

    const { data: addresses, error: addressError } = await supabase
      .from("addresses")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false });

    if (addressError) {
      console.log("Address error:", addressError);
      setSavedAddresses([]);
    } else {
      setSavedAddresses(addresses || []);
      const defaultAddr = addresses?.find((a: any) => a.is_default);
      if (defaultAddr) selectAddress(defaultAddr);
    }

    setDataSource("database");
    setLoadedFromProfile(true);
  };

  const loadFromLocalStorage = () => {
    try {
      const savedData = localStorage.getItem("petcom_checkout_data");
      if (!savedData) return false;

      const checkoutData = JSON.parse(savedData);
      const oneHour = 60 * 60 * 1000;
      if (Date.now() - checkoutData.timestamp > oneHour) {
        localStorage.removeItem("petcom_checkout_data");
        return false;
      }

      if (checkoutData.customerInfo) setCustomerInfo(checkoutData.customerInfo);
      if (checkoutData.allAddresses?.length > 0) {
        setSavedAddresses(checkoutData.allAddresses);
        if (checkoutData.defaultAddress)
          selectAddress(checkoutData.defaultAddress);
      }

      setDataSource("localStorage");
      setLoadedFromProfile(true);
      return true;
    } catch (e) {
      console.log("LocalStorage loading error:", e);
      localStorage.removeItem("petcom_checkout_data");
      return false;
    }
  };

  const loadUserDataAndProfile = async () => {
    try {
      setIsLoadingProfile(true);
      setLoadingError(null);

      if (!authUser) {
        setDataSource("manual");
        return;
      }
      setUser(authUser);

      const loadedFromStorage = loadFromLocalStorage();
      if (!loadedFromStorage) {
        await loadUserFromDatabase(authUser.id, authUser.email);
      }
    } catch (err: any) {
      console.error("loadUserDataAndProfile error:", err);
      setLoadingError(err.message || "โหลดข้อมูลล้มเหลว");
      if (authUser) {
        setUser(authUser);
        setCustomerInfo((prev) => ({
          ...prev,
          email: authUser.email || prev.email,
          firstName: prev.firstName || authUser.email?.split("@")[0] || "",
        }));
        setDataSource("session");
      } else {
        setDataSource("manual");
      }
    } finally {
      setIsLoadingProfile(false);
    }
  };

  // ---------- effects ----------
  useEffect(() => setMounted(true), []);
  useEffect(() => setUser(authUser ?? null), [authUser]);
  useEffect(() => {
    if (!authLoading) loadUserDataAndProfile(); // eslint-disable-line
  }, [authLoading, authUser]);

  // ---------- submit / order-only flow ----------
  const createOrderAndItems = async () => {
    if (!user) throw new Error("กรุณาเข้าสู่ระบบก่อนสั่งซื้อ");

    const idMap = await resolveProductIds(cartItems);

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: user.id,
        status: "pending",
        total_amount: Number(total),
        shipping_method: shippingMethod,
        shipping_fee: Number(shippingFee),
        shipping_address: {
          recipient_name:
            `${customerInfo.firstName} ${customerInfo.lastName}`.trim(),
          phone: customerInfo.phone || "",
          address: shippingAddress.address || "",
          district: shippingAddress.district || "",
          province: shippingAddress.province || "",
          postal_code: shippingAddress.postalCode || "",
          note: shippingAddress.note || "",
          coordinates:
            shippingAddress.lat && shippingAddress.lng
              ? { lat: shippingAddress.lat, lng: shippingAddress.lng }
              : null,
          place_id: shippingAddress.placeId || null,
        },
        created_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (orderError) {
      console.log("sb-error(order)", JSON.parse(JSON.stringify(orderError)));
      throw new Error(orderError.message);
    }
    const orderId = order.id;

    const orderItems = cartItems.map((item: any) => {
      const prodId = isUuid(item.id) ? item.id : idMap.get(item.name);
      if (!prodId) throw new Error(`ไม่พบสินค้าในระบบ: ${item.name}`);
      return {
        order_id: orderId,
        product_id: prodId,
        quantity: item.quantity,
        price_at_purchase: Number(item.price),
        price: Number(item.price),
        product_name: item.name,
        created_at: new Date().toISOString(),
      };
    });

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItems);
    if (itemsError) {
      console.log("order_items error:", itemsError);
      throw new Error(itemsError.message);
    }

    return {
      success: true,
      orderId,
      order,
      totalAmount: total,
      paymentUiMethod: normalizePaymentMethod(paymentMethod),
      orderNumber: `PET-${String(orderId).slice(-8).toUpperCase()}`,
    };
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    if (authLoading) {
      alert("กำลังตรวจสอบสถานะเข้าสู่ระบบ โปรดลองอีกครั้ง");
      return;
    }
    if (!user) {
      alert("กรุณาเข้าสู่ระบบก่อนชำระเงิน");
      router.push("/login?redirect=/checkout");
      return;
    }
    if (!agreedToTerms) {
      alert("กรุณายอมรับเงื่อนไขการใช้งาน");
      return;
    }
    if (
      !customerInfo.firstName ||
      !customerInfo.lastName ||
      !customerInfo.email ||
      !customerInfo.phone
    ) {
      alert("กรุณากรอกข้อมูลผู้ซื้อให้ครบถ้วน");
      return;
    }
    if (
      !shippingAddress.address ||
      !shippingAddress.district ||
      !shippingAddress.province ||
      !shippingAddress.postalCode
    ) {
      alert("กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน");
      return;
    }
    if (paymentMethod === "credit-card") {
      if (
        !paymentInfo.cardNumber ||
        !paymentInfo.cardName ||
        !paymentInfo.expiryDate ||
        !paymentInfo.cvv
      ) {
        alert("กรุณากรอกข้อมูลบัตรเครดิตให้ครบถ้วน");
        return;
      }
    }

    setIsProcessing(true);
    try {
      const result = await createOrderAndItems();

      // ✅ เก็บข้อมูลบัตรไว้ให้ /pay
      if (normalizePaymentMethod(paymentMethod) === "credit_card") {
        const { cardName, cardNumber, expiryDate, cvv } = paymentInfo;
        sessionStorage.setItem(
          "petcom_checkout_card",
          JSON.stringify({ cardName, cardNumber, expiryDate, cvv })
        );
      }

      setOrderData(result);
      setShowSuccessModal(true);
      clearCart?.();
      localStorage.removeItem("petcom_checkout_data");

      router.replace(
        `/pay?order=${encodeURIComponent(
          result.orderId
        )}&method=${normalizePaymentMethod(paymentMethod)}`
      );
    } catch (err: any) {
      console.error("Create order failed:", err);
      alert(`เกิดข้อผิดพลาด: ${err.message || "ไม่ทราบสาเหตุ"}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const useManualAddress = () => {
    setShippingAddress({
      address: "",
      district: "",
      province: "",
      postalCode: "",
      note: "",
      lat: null,
      lng: null,
      placeId: "",
    });
    setSelectedAddressId(null);
    setShowAddressOptions(false);
  };

  // ---------- UI helpers ----------
  const updateCustomerInfo = (field: string, value: string) =>
    setCustomerInfo((p) => ({ ...p, [field]: value }));
  const updateShippingAddress = (field: string, value: string) => {
    setShippingAddress((p: any) => ({ ...p, [field]: value }));
    if (selectedAddressId) setSelectedAddressId(null);
  };
  const updatePaymentInfo = (field: string, value: string) =>
    setPaymentInfo((p) => ({ ...p, [field]: value }));

  const retryLoading = () => loadUserDataAndProfile();
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  // Order result
  const [orderData, setOrderData] = useState<any>(null);

  // ---------- Success Modal ----------
  const SuccessModal = () => {
    if (!showSuccessModal || !orderData) return null;
    const goHome = () => {
      setShowSuccessModal(false);
      router.push("/");
    };

    const proceedToPay = () => {
      setShowSuccessModal(false);
      const m = orderData.paymentUiMethod;
      router.push(`/pay?order=${orderData.orderId}&method=${m}`);
    };
    const closeModal = () => {
      setShowSuccessModal(false);
      router.push("/");
    };

    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center relative">
          <button
            onClick={closeModal}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-12 h-12 text-blue-600" />
          </div>

          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            สร้างคำสั่งซื้อเรียบร้อย
          </h2>
          <p className="text-gray-600 mb-6">
            สถานะ:{" "}
            <span className="font-medium text-yellow-700">รอการชำระเงิน</span>
          </p>

          <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">เลขที่คำสั่งซื้อ:</span>
                <span className="font-semibold text-blue-600">
                  {orderData.orderNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">ยอดรวม:</span>
                <span className="font-semibold">
                  ฿{orderData.totalAmount?.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">วิธีที่เลือก:</span>
                <span className="font-medium">
                  {paymentMethod === "credit-card"
                    ? "บัตรเครดิต/เดบิต"
                    : paymentMethod === "cash-on-delivery"
                    ? "เก็บเงินปลายทาง"
                    : "PromptPay / QR"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={proceedToPay}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors"
            >
              ดำเนินการชำระเงิน
            </button>

            <button
              onClick={goHome}
              className="w-full border border-gray-300 hover:bg-gray-50 text-gray-700 py-3 px-4 rounded-lg font-semibold transition-colors"
            >
              กลับหน้าหลัก
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ---------- Rendering guards ----------
  if (!mounted || isLoadingProfile || authLoading) {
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

  if (loadingError && !user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            เกิดข้อผิดพลาด
          </h2>
          <p className="text-gray-600 mb-4">{loadingError}</p>
          <div className="space-y-3">
            <button
              onClick={retryLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              ลองใหม่
            </button>
            <button
              onClick={() => router.push("/login")}
              className="w-full border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors"
            >
              เข้าสู่ระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!cartItems || cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <ShoppingCart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            ตะกร้าสินค้าว่าง
          </h2>
          <p className="text-gray-600 mb-4">
            กรุณาเพิ่มสินค้าลงในตะกร้าก่อนดำเนินการชำระเงิน
          </p>
          <Link
            href="/"
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors inline-block"
          >
            เลือกซื้อสินค้า
          </Link>
        </div>
      </div>
    );
  }

  // --------- Status badge ----------
  const StatusBadge = () => {
    const statusConfig: any = {
      localStorage: {
        color: "green",
        icon: <CheckCircle className="w-5 h-5" />,
        title: "ข้อมูลจากโปรไฟล์",
        desc: "โหลดจากการเข้าชมล่าสุด",
      },
      database: {
        color: "blue",
        icon: <CheckCircle className="w-5 h-5" />,
        title: "ข้อมูลล่าสุด",
        desc: "โหลดจากฐานข้อมูล",
      },
      session: {
        color: "yellow",
        icon: <AlertCircle className="w-5 h-5" />,
        title: "ข้อมูลพื้นฐาน",
        desc: "จากการเข้าสู่ระบบ",
      },
      manual: {
        color: "gray",
        icon: <Edit className="w-5 h-5" />,
        title: "กรอกข้อมูลด้วยตนเอง",
        desc: "ยังไม่มีข้อมูลในระบบ",
      },
    };
    const config = statusConfig[dataSource] || statusConfig.manual;
    const colorClass: any = {
      green: "bg-green-50 border-green-200 text-green-800",
      blue: "bg-blue-50 border-blue-200 text-blue-800",
      yellow: "bg-yellow-50 border-yellow-200 text-yellow-800",
      gray: "bg-gray-50 border-gray-200 text-gray-800",
    };
    return (
      <div className={`mb-6 p-4 rounded-lg border ${colorClass[config.color]}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {config.icon}
            <div>
              <h3 className="font-medium">{config.title}</h3>
              <p className="text-sm opacity-80">{config.desc}</p>
              {savedAddresses.length > 0 && (
                <p className="text-xs opacity-70 mt-1">
                  มีที่อยู่ {savedAddresses.length} รายการ
                </p>
              )}
            </div>
          </div>
          {user && (
            <Link
              href="/account"
              className="text-sm font-medium opacity-80 hover:opacity-100 flex items-center gap-1"
            >
              <Edit className="w-4 h-4" />
              จัดการโปรไฟล์
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center">
              <div className="w-8 h-8 bg-blue-600 rounded-lg mr-3 flex items-center justify-center">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              <span className="font-bold text-xl text-gray-900">PetCom</span>
            </Link>
            <div className="flex items-center space-x-4">
              <Link
                href="/cart"
                className="text-gray-600 hover:text-blue-600 flex items-center"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                กลับไปตะกร้า
              </Link>
              <div className="relative p-2">
                <ShoppingCart className="w-6 h-6 text-blue-600" />
                <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {cartItems?.reduce(
                    (sum: number, item: any) => sum + item.quantity,
                    0
                  ) || 0}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
          <Link href="/" className="hover:text-blue-600">
            หน้าแรก
          </Link>
          <span>/</span>
          <Link href="/cart" className="hover:text-blue-600">
            ตะกร้าสินค้า
          </Link>
          <span>/</span>
          <span className="text-gray-900">ชำระเงิน</span>
        </div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex items-center">
            <div className="flex items-center text-blue-600">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-white" />
              </div>
              <span className="ml-2 font-medium">ตะกร้าสินค้า</span>
            </div>
            <div className="flex-1 h-0.5 bg-blue-600 mx-4"></div>
            <div className="flex items-center text-blue-600">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-sm">2</span>
              </div>
              <span className="ml-2 font-medium">ชำระเงิน</span>
            </div>
            <div className="flex-1 h-0.5 bg-gray-300 mx-4"></div>
            <div className="flex items-center text-gray-400">
              <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                <span className="text-gray-600 font-bold text-sm">3</span>
              </div>
              <span className="ml-2 font-medium">ยืนยันคำสั่งซื้อ</span>
            </div>
          </div>
        </div>

        {/* Status */}
        <StatusBadge />

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-2 space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Customer */}
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-4 flex items-center">
                  <User className="w-5 h-5 mr-2 text-blue-600" />
                  ข้อมูลผู้ซื้อ
                  {loadedFromProfile && dataSource !== "manual" && (
                    <span className="ml-3 text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                      ✓ โหลดอัตโนมัติ
                    </span>
                  )}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      ชื่อ *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerInfo.firstName}
                      onChange={(e) =>
                        updateCustomerInfo("firstName", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="กรอกชื่อ"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      นามสกุล *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerInfo.lastName}
                      onChange={(e) =>
                        updateCustomerInfo("lastName", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="กรอกนามสกุล"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      อีเมล *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerInfo.email}
                      onChange={(e) =>
                        updateCustomerInfo("email", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="example@email.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      เบอร์โทรศัพท์ *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerInfo.phone}
                      onChange={(e) =>
                        updateCustomerInfo("phone", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="08X-XXX-XXXX"
                    />
                  </div>
                </div>
              </div>

              {/* Address */}
              <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold flex items-center">
                    <MapPin className="w-5 h-5 mr-2 text-blue-600" />
                    ที่อยู่จัดส่ง
                    {selectedAddressId && (
                      <span className="ml-3 text-sm bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                        ✓ เลือกจากที่บันทึกไว้
                      </span>
                    )}
                  </h2>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowMap(true)}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
                    >
                      <MapPin className="w-4 h-4" />
                      ปักหมุดบนแผนที่
                    </button>

                    {savedAddresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setShowAddressOptions(!showAddressOptions)
                        }
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
                      >
                        <Edit className="w-4 h-4" />
                        {showAddressOptions ? "ซ่อนตัวเลือก" : "เลือกที่อยู่"}
                      </button>
                    )}
                  </div>
                </div>

                {showAddressOptions && savedAddresses.length > 0 && (
                  <div className="mb-4 p-4 bg-gray-50 rounded-lg border">
                    <h3 className="text-sm font-medium text-gray-700 mb-3">
                      เลือกที่อยู่ที่บันทึกไว้:
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {savedAddresses.map((address) => (
                        <button
                          key={address.id}
                          type="button"
                          onClick={() => selectAddress(address)}
                          className={`w-full text-left p-3 rounded-lg border transition-colors ${
                            selectedAddressId === address.id
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-gray-800">
                                  {address.recipient_name}
                                </span>
                                {address.is_default && (
                                  <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-medium">
                                    ค่าเริ่มต้น
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mt-1">
                                {[
                                  address.address_line,
                                  address.district,
                                  address.province,
                                ]
                                  .filter(Boolean)
                                  .join(" ")}
                              </p>
                              <p className="text-xs text-gray-500">
                                โทร: {address.phone_number}
                              </p>
                            </div>
                            {selectedAddressId === address.id && (
                              <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <button
                        type="button"
                        onClick={useManualAddress}
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" />
                        ใส่ที่อยู่ใหม่
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      ที่อยู่ *
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress.address}
                      onChange={(e) => {
                        updateShippingAddress("address", e.target.value);
                        setAddrQuery(e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="บ้านเลขที่ ซอย ถนน"
                    />
                    {showAddrSuggest && addrSuggestions.length > 0 && (
                      <div className="mt-1 border rounded-md bg-white shadow max-h-64 overflow-auto">
                        {addrSuggestions.map((s: any) => (
                          <button
                            key={s.place_id}
                            type="button"
                            onClick={() => {
                              const parsed = parseNominatimAddress(s.address);
                              setShippingAddress((prev: any) => ({
                                ...prev,
                                ...parsed,
                                lat: parseFloat(s.lat),
                                lng: parseFloat(s.lon),
                                placeId: `nominatim:${s.place_id}`,
                              }));
                              setShowAddrSuggest(false);
                              setAddrSuggestions([]);
                            }}
                            className="block w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
                          >
                            {s.display_name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        เขต/อำเภอ *
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingAddress.district}
                        onChange={(e) =>
                          updateShippingAddress("district", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="เขต/อำเภอ"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        จังหวัด *
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingAddress.province}
                        onChange={(e) =>
                          updateShippingAddress("province", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="จังหวัด"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        รหัสไปรษณีย์ *
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingAddress.postalCode}
                        onChange={(e) =>
                          updateShippingAddress("postalCode", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="12345"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      หมายเหตุ (ไม่บังคับ)
                    </label>
                    <textarea
                      value={shippingAddress.note}
                      onChange={(e) =>
                        updateShippingAddress("note", e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                      placeholder="เช่น จุดสำคัญใกล้บ้าน หรือคำแนะนำการจัดส่ง"
                    />
                  </div>
                </div>
              </div>

              {/* Shipping method */}
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-4 flex items-center">
                  <Truck className="w-5 h-5 mr-2 text-blue-600" />
                  วิธีการจัดส่ง
                </h2>
                <div className="space-y-3">
                  {shippingMethods.map((method) => (
                    <label
                      key={method.id}
                      className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      <input
                        type="radio"
                        name="shippingMethod"
                        value={method.id}
                        checked={shippingMethod === method.id}
                        onChange={(e) => setShippingMethod(e.target.value)}
                        className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                      />
                      <div className="ml-3 flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            {method.icon}
                            <span className="ml-2 font-medium">
                              {method.name}
                            </span>
                          </div>
                          <span className="font-medium text-blue-600">
                            {method.price === 0 ? "ฟรี" : `฿${method.price}`}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {method.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Payment method */}
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-4 flex items-center">
                  <CreditCard className="w-5 h-5 mr-2 text-blue-600" />
                  วิธีการชำระเงิน
                </h2>
                <div className="space-y-3 mb-4">
                  {paymentMethods.map((method) => (
                    <label
                      key={method.id}
                      className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.id}
                        checked={paymentMethod === method.id}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                      />
                      <div className="ml-3 flex-1">
                        <div className="flex items-center">
                          {method.icon}
                          <span className="ml-2 font-medium">
                            {method.name}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {method.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                {paymentMethod === "credit-card" && (
                  <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        หมายเลขบัตร *
                      </label>
                      <input
                        type="text"
                        required
                        value={paymentInfo.cardNumber}
                        onChange={(e) =>
                          updatePaymentInfo("cardNumber", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="1234 5678 9012 3456"
                        maxLength={19}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        ชื่อบนบัตร *
                      </label>
                      <input
                        type="text"
                        required
                        value={paymentInfo.cardName}
                        onChange={(e) =>
                          updatePaymentInfo("cardName", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="ชื่อผู้ถือบัตร"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          วันหมดอายุ *
                        </label>
                        <input
                          type="text"
                          required
                          value={paymentInfo.expiryDate}
                          onChange={(e) =>
                            updatePaymentInfo("expiryDate", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="MM/YY"
                          maxLength={5}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          CVV *
                        </label>
                        <input
                          type="text"
                          required
                          value={paymentInfo.cvv}
                          onChange={(e) =>
                            updatePaymentInfo("cvv", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="123"
                          maxLength={4}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Terms & Submit */}
              <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex items-start mb-4">
                  <input
                    type="checkbox"
                    id="terms"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 mt-1"
                  />
                  <label htmlFor="terms" className="ml-2 text-sm text-gray-600">
                    ฉันยอมรับ{" "}
                    <Link
                      href="/terms"
                      className="text-blue-600 hover:underline"
                    >
                      เงื่อนไขการใช้งาน
                    </Link>{" "}
                    และ{" "}
                    <Link
                      href="/privacy"
                      className="text-blue-600 hover:underline"
                    >
                      นโยบายความเป็นส่วนตัว
                    </Link>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isProcessing || !agreedToTerms || authLoading}
                  className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  {isProcessing ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      กำลังประมวลผล...
                    </>
                  ) : (
                    <>
                      <Lock className="w-5 h-5 mr-2" />
                      สร้างคำสั่งซื้อ ฿{total.toLocaleString()}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Summary */}
          <aside className="bg-white p-6 rounded-lg shadow h-fit">
            <h2 className="text-lg font-semibold mb-4">สรุปรายการสั่งซื้อ</h2>
            <div className="space-y-4 mb-4">
              {cartItems.map((item: any, i: number) => (
                <div
                  key={item.cartId ?? `${item.id}-${item.size ?? ""}-${i}`}
                  className="flex items-center space-x-3"
                >
                  <div className="w-16 h-16 bg-gray-200 rounded-lg flex-shrink-0 overflow-hidden">
                    {item.image || item.image_url ? (
                      <Image
                        src={item.image || item.image_url}
                        alt={item.name}
                        width={64}
                        height={64}
                        className="w-full h-full object-cover rounded-lg"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-8 h-8 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-medium text-gray-900 truncate">
                      {item.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      จำนวน {item.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      ฿{(item.price * item.quantity).toLocaleString()}
                    </p>
                    {item.originalPrice && (
                      <p className="text-xs text-gray-500 line-through">
                        ฿{(item.originalPrice * item.quantity).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <hr className="my-4" />

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">ยอดรวมสินค้า</span>
                <span>฿{subtotal.toLocaleString()}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>ส่วนลด</span>
                  <span>-฿{savings.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">ค่าจัดส่ง</span>
                <span>{shippingFee === 0 ? "ฟรี" : `฿${shippingFee}`}</span>
              </div>
              <hr className="my-2" />
              <div className="flex justify-between text-lg font-semibold">
                <span>ยอดรวมทั้งสิ้น</span>
                <span className="text-blue-600">฿{total.toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-4 p-3 bg-gray-50 rounded-lg flex items-center">
              <Shield className="w-5 h-5 text-green-600 mr-2" />
              <div>
                <p className="text-xs font-medium text-gray-900">
                  การชำระเงินปลอดภัย
                </p>
                <p className="text-xs text-gray-600">
                  ข้อมูลได้รับการเข้ารหัส SSL
                </p>
              </div>
            </div>

            {savedAddresses.length > 0 && (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-800">
                    ที่อยู่ที่บันทึกไว้
                  </span>
                </div>
                <p className="text-xs text-blue-600">
                  มีที่อยู่ {savedAddresses.length} รายการ
                  {selectedAddressId && " • ใช้ที่อยู่ที่เลือก"}
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Map modal */}
      {showMap && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl p-4 relative">
            <button
              type="button"
              onClick={() => setShowMap(false)}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-semibold mb-3">เลือกตำแหน่งบนแผนที่</h3>
            <MapPicker
              initial={
                shippingAddress.lat && shippingAddress.lng
                  ? { lat: shippingAddress.lat, lng: shippingAddress.lng }
                  : undefined
              }
              onPick={(picked: any) => {
                setShippingAddress((prev: any) => ({ ...prev, ...picked }));
                setShowMap(false);
              }}
            />
            <p className="text-xs text-gray-500 mt-3">
              * คลิกบนแผนที่เพื่อเลือกจุด ระบบจะเติมที่อยู่ให้อัตโนมัติ
            </p>
          </div>
        </div>
      )}

      <SuccessModal />
    </div>
  );
}
