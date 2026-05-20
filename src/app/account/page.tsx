"use client";

import { useState, useEffect, useCallback, memo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/components/AuthProvider";
import Papa from "papaparse";
import { useWishlist } from "@/app/contexts/WishlistContext";
import ProductCard from "@/app/components/ProductCard";

interface ZipData {
  [zipcode: string]: {
    district: string;
    province: string;
  };
}

function useZipcodeData() {
  const [zipData, setZipData] = useState<ZipData>({});

  useEffect(() => {
    async function load() {
      try {
        const text = await fetch("/zipcodes.csv").then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.text(); // ต้องเป็น UTF-8
        });

        // เดาว่าคั่นด้วยแท็บ; ถ้าไม่ใช่จะ fallback เป็นคอมมา
        const hasTab = text.includes("\t");
        Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          delimiter: hasTab ? "\t" : ",",
          transformHeader: (h) =>
            String(h || "")
              .trim()
              .toLowerCase(),
          complete: ({ data }: { data: any[] }) => {
            const map: ZipData = {};
            (data || []).forEach((row: any) => {
              const zip = String(row.zipcode || "").trim();
              const province = String(row.province || "").trim();
              const district = String(
                row.district || row.subdistrict || ""
              ).trim();
              if (zip && province && district && zip.length === 5) {
                map[zip] = { district, province }; // latitude/longitude ไม่ต้องใช้
              }
            });
            setZipData(map);
            console.log("zip entries:", Object.keys(map).length);
          },
          error: (err) => console.error("Papa error:", err),
        });
      } catch (e) {
        console.error("Load zipcodes.csv failed", e);
      }
    }
    load();
  }, []);

  return zipData;
}

function makeZipChangeHandler(
  which: string,
  zipData: ZipData,
  setForms: React.Dispatch<React.SetStateAction<any>>
) {
  return (e: React.ChangeEvent<HTMLInputElement>) => {
    const zip = String(e.target.value || "")
      .replace(/\D/g, "")
      .slice(0, 5);

    // อัปเดตค่า zipcode ทุกครั้ง
    setForms((prev) => ({
      ...prev,
      [which]: { ...prev[which], zipcode: zip },
    }));

    if (zip.length === 5 && zipData && zipData[zip]) {
      const { district, province } = zipData[zip];
      setForms((prev) => ({
        ...prev,
        [which]: { ...prev[which], zipcode: zip, district, province },
      }));
      console.log("Zip matched:", zip, zipData[zip]);
    } else {
      // ถ้ายังไม่ครบ 5 หลักหรือไม่พบ ให้เคลียร์ (ป้องกันค่าเดิมค้าง)
      setForms((prev) => ({
        ...prev,
        [which]: { ...prev[which], district: "", province: "" },
      }));
    }
  };
}

// Memoized Icon Component
const Icon = memo(
  ({
    name,
    size = "w-5 h-5",
    className = "",
  }: {
    name: string;
    size?: string;
    className?: string;
  }) => {
    const icons: Record<string, React.ReactNode> = {
      user: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      ),
      orders: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
          />
        </svg>
      ),
      heart: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
      ),
      key: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-3.586l6.257-6.257A6 6 0 0121 9z"
          />
        </svg>
      ),
      address: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 11a3 3 0 11-6 0 3 3 0z"
          />
        </svg>
      ),
      pets: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
      ),
      membership: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
          />
        </svg>
      ),
      edit: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      ),
      trash: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      ),
      check: (
        <svg
          className={`${size} ${className}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
      ),
      close: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      ),
      home: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
      logout: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
          />
        </svg>
      ),
      cart: (
        <svg
          className={`${size} ${className}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 3h2l.4 2M7 13h10l4-8H5.4m0 0L7 13m0 0l-2.293 2.293A1 1 0 005 16h16M7 13v6a2 2 0 002 2h6a2 2 0 002-2v-6"
          />
        </svg>
      ),
    };

    return icons[name] || <div className={`${size} ${className}`} />;
  }
);

// Memoized Loading Component
const LoadingSpinner = memo(() => (
  <div className="flex items-center justify-center p-8">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
  </div>
));

// Memoized Toast Notification
const Toast = memo(
  ({
    message,
    show,
    onClose,
  }: {
    message: string;
    show: boolean;
    onClose: () => void;
  }) => {
    useEffect(() => {
      if (show) {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
      }
    }, [show, onClose]);

    if (!show) return null;

    return (
      <div className="fixed top-4 right-4 z-50 bg-white border-l-4 border-green-500 rounded-lg shadow-lg p-4 min-w-72">
        <div className="flex items-center space-x-3">
          <Icon name="check" size="w-5 h-5" className="text-green-500" />
          <p className="text-sm font-medium text-gray-900">{message}</p>
        </div>
      </div>
    );
  }
);

const AccountDashboard = () => {
  const router = useRouter();
  const { user, loading: authLoading, supabase } = useAuth();
  const {
    items: wishlistItems,
    ready: wishlistReady,
    unlike,
    refresh,
  } = useWishlist();

  // UI States
  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "" });

  // Data States
  const [profile, setProfile] = useState<any>(null);
  const [pets, setPets] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  // Form States
  const [userProfile, setUserProfile] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    birthDate: "",
    gender: "male",
    avatar: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  // Avatar upload states
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Modal States
  const [modals, setModals] = useState({
    addAddress: false,
    addPet: false,
    editAddress: false,
  });

  const [forms, setForms] = useState({
    newAddress: {
      recipient_name: "",
      phone_number: "",
      address_line: "",
      district: "",
      province: "",
      zipcode: "",
      is_default: false,
    },
    newPet: {
      name: "",
      breed: "",
      gender: "male",
      species: "สุนัข",
      birthdate: "",
      weight_kg: "",
      sterilized: false,
      allergies: "",
      medical_conditions: "",
      behavior_tags: [],
      preferred_food_brand: "",
    },

    editAddress: {
      id: "",
      recipient_name: "",
      phone_number: "",
      address_line: "",
      district: "",
      province: "",
      zipcode: "",
      is_default: false,
    },
  });
  const zipData = useZipcodeData();

  // Toast helper
  const showToast = useCallback((message: string) => {
    setToast({ show: true, message });
  }, []);

  const hideToast = useCallback(() => {
    setToast({ show: false, message: "" });
  }, []);

  const fetchProfile = useCallback(
    async (userId: string, userEmail: string | undefined) => {
      try {
        // ดึงโปรไฟล์ ถ้าไม่มี เดี๋ยวรอบ upsert ตอน load/submit จัดการ
        const { data: existingProfile, error: selectError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .single();

        if (selectError && selectError.code !== "PGRST116") {
          // PGRST116 = Row not found -> ปกติ
          console.log("Profile select error:", selectError);
        }

        const profileData = existingProfile || null;

        // เซ็ต state จากโปรไฟล์ที่มี (หรือค่า default ถ้าไม่มี)
        const fullName =
          profileData?.full_name || (userEmail?.split("@")[0] ?? "");
        setProfile(profileData);
        setUserProfile({
          firstName: fullName.split(" ")[0] || "",
          lastName: fullName.split(" ").slice(1).join(" ") || "",
          phone: profileData?.phone_number || "",
          birthDate: profileData?.birthdate || "",
          gender: profileData?.gender || "male",
          avatar: profileData?.avatar_url || "",
        });

        return profileData;
      } catch (error) {
        console.log("Profile fetch error:", error);
        // default fallback
        setUserProfile({
          firstName: userEmail?.split("@")[0] || "",
          lastName: "",
          phone: "",
          birthDate: "",
          gender: "male",
          avatar: "",
        });
        return null;
      }
    },
    []
  );

  const fetchPets = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("pets")
        .select("*")
        .eq("owner_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.log("Error fetching pets:", error);
        return;
      }

      setPets(data || []);
    } catch (error) {
      console.log("Pets fetch error:", error);
    }
  }, []);

  const fetchAddresses = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", userId)
        .order("is_default", { ascending: false });

      if (error) {
        console.log("Error fetching addresses:", error);
        return;
      }

      setAddresses(data || []);
    } catch (error) {
      console.log("Addresses fetch error:", error);
    }
  }, []);

  const fetchOrders = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select(
          `
          id,
          created_at,
          status,
          total_amount,
          order_items (
            product_id,
            quantity,
            price,
            product_name
          )
        `
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.log("Error fetching orders:", error);
        return;
      }

      const formatted = (data || []).map((order) => ({
        id: order.id,
        date: order.created_at,
        status: order.status,
        total: order.total_amount,
        items: (order.order_items || []).map((item) => ({
          name: item.product_name || "ไม่ระบุชื่อสินค้า",
          price: item.price || 0,
          quantity: item.quantity || 0,
        })),
      }));

      setOrders(formatted);
    } catch (error) {
      console.log("Orders fetch error:", error);
    }
  }, []);

  // Load initial data
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get("tab");
    if (tab) setActiveTab(tab);

    if (authLoading) return;

    if (!user) {
      router.push("/login");
      return;
    }

    const loadUserData = async () => {
      setLoading(true);

      // Ensure profile row exists
      await supabase
        .from("profiles")
        .upsert({ id: user.id, email: user.email }, { onConflict: "id" });

      try {
        await Promise.allSettled([
          fetchProfile(user.id, user.email),
          fetchPets(user.id),
          fetchAddresses(user.id),
          fetchOrders(user.id),
        ]);
      } catch (error) {
        console.error("Error loading user data:", error);
      } finally {
        setLoading(false);
      }
    };

    loadUserData();
  }, [
    user,
    authLoading,
    router,
    fetchProfile,
    fetchPets,
    fetchAddresses,
    fetchOrders,
  ]);

  // Avatar upload handler
  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!file || !user) return null;

      try {
        const ext = file.name.split(".").pop();
        const path = `public/${user.id}-${Date.now()}.${ext || "jpg"}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, file, {
            cacheControl: "3600",
            upsert: true,
            contentType: file.type || "image/jpeg",
          });

        if (uploadError) {
          console.error("Upload error:", uploadError);
          throw uploadError;
        }

        const { data: publicData } = supabase.storage
          .from("avatars")
          .getPublicUrl(path);

        return publicData?.publicUrl || null;
      } catch (error) {
        console.error("Avatar upload error:", error);
        showToast("อัปโหลดรูปไม่สำเร็จ");
        return null;
      }
    },
    [user, showToast]
  );

  const handleProfileUpdate = useCallback(async () => {
    try {
      setLoading(true);

      const { data: ures, error: uerr } = await supabase.auth.getUser();
      if (uerr || !ures?.user) {
        showToast(
          "เซสชันหมดอายุหรือไม่พบผู้ใช้ ลองรีเฟรชหน้าแล้วกดบันทึกอีกครั้ง"
        );
        return;
      }
      const activeUser = ures.user;

      // เตรียมข้อมูลสำหรับ upsert
      const updateData = {
        id: activeUser.id, // สำคัญ: ให้ผ่าน policy with check
        email: activeUser.email, // เก็บไว้ด้วย เผื่อใช้
        full_name: `${userProfile.firstName} ${userProfile.lastName}`.trim(),
        phone_number: userProfile.phone || null,
        birthdate: userProfile.birthDate || null,
        gender: userProfile.gender,
        avatar_url: userProfile.avatar || null,
        updated_at: new Date().toISOString(),
      };

      // ใช้ upsert ครั้งเดียว (ต้องมี policy INSERT/UPDATE ครบ)
      const { data: up, error: upErr } = await supabase
        .from("profiles")
        .upsert([updateData], { onConflict: "id", ignoreDuplicates: false })
        .select()
        .single();

      if (upErr) {
        console.error("Upsert error:", upErr);
        throw new Error(`ไม่สามารถบันทึกข้อมูลได้: ${upErr.message}`);
      }

      setProfile(up);
      showToast("บันทึกข้อมูลส่วนตัวสำเร็จ!");
    } catch (error) {
      console.error("Error updating profile:", error);
      showToast(`เกิดข้อผิดพลาด: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, [userProfile, showToast, router]);

  // Password change handler
  const handlePasswordChange = useCallback(async () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast("รหัสผ่านใหม่ไม่ตรงกัน");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      showToast("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }

    try {
      setLoading(true);
      const { error } = await supabase.auth.updateUser({
        password: passwordForm.newPassword,
      });

      if (error) throw error;

      setPasswordForm({ newPassword: "", confirmPassword: "" });
      showToast("เปลี่ยนรหัสผ่านสำเร็จ!");
    } catch (error) {
      console.error("Error changing password:", error);
      showToast("เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน");
    } finally {
      setLoading(false);
    }
  }, [passwordForm, showToast]);

  // Address handlers
  const handleAddAddress = useCallback(async () => {
    if (!user) return;

    const {
      recipient_name,
      phone_number,
      address_line,
      district,
      province,
      zipcode,
    } = forms.newAddress;

    if (
      !recipient_name?.trim() ||
      !phone_number?.trim() ||
      !address_line?.trim() ||
      !district?.trim() ||
      !province?.trim() ||
      !zipcode?.trim()
    ) {
      showToast("กรุณากรอกข้อมูลที่อยู่ให้ครบทุกช่อง");
      return;
    }

    try {
      setLoading(true);

      // If setting as default, clear other defaults
      if (forms.newAddress.is_default) {
        await supabase
          .from("addresses")
          .update({ is_default: false })
          .eq("user_id", user.id);
      }

      const { data, error } = await supabase
        .from("addresses")
        .insert([
          {
            user_id: user.id,
            ...forms.newAddress,
            created_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) throw error;

      setAddresses((prev) => [data, ...prev]);
      setForms((prev) => ({
        ...prev,
        newAddress: {
          recipient_name: "",
          phone_number: "",
          address_line: "",
          district: "",
          province: "",
          zipcode: "",
          is_default: false,
        },
      }));
      setModals((prev) => ({ ...prev, addAddress: false }));
      showToast("เพิ่มที่อยู่สำเร็จ!");
    } catch (error) {
      console.error("Error adding address:", error);
      showToast("เกิดข้อผิดพลาดในการเพิ่มที่อยู่");
    } finally {
      setLoading(false);
    }
  }, [user, forms.newAddress, showToast]);

  const handleEditAddress = useCallback((address: any) => {
    setForms((prev) => ({
      ...prev,
      editAddress: {
        id: address.id,
        recipient_name: address.recipient_name || "",
        phone_number: address.phone_number || "",
        address_line: address.address_line || "",
        district: address.district || "",
        province: address.province || "",
        zipcode: address.zipcode || "",
        is_default: address.is_default || false,
      },
    }));
    setModals((prev) => ({ ...prev, editAddress: true }));
  }, []);

  const handleUpdateAddress = useCallback(async () => {
    if (!user) return;

    const {
      id,
      recipient_name,
      phone_number,
      address_line,
      district,
      province,
      zipcode,
    } = forms.editAddress;

    if (
      !recipient_name?.trim() ||
      !phone_number?.trim() ||
      !address_line?.trim() ||
      !district?.trim() ||
      !province?.trim() ||
      !zipcode?.trim()
    ) {
      showToast("กรุณากรอกข้อมูลที่อยู่ให้ครบทุกช่อง");
      return;
    }

    try {
      setLoading(true);

      // If setting as default, clear other defaults
      if (forms.editAddress.is_default) {
        await supabase
          .from("addresses")
          .update({ is_default: false })
          .eq("user_id", user.id)
          .neq("id", id);
      }

      const { data, error } = await supabase
        .from("addresses")
        .update({
          recipient_name: forms.editAddress.recipient_name,
          phone_number: forms.editAddress.phone_number,
          address_line: forms.editAddress.address_line,
          district: forms.editAddress.district,
          province: forms.editAddress.province,
          zipcode: forms.editAddress.zipcode,
          is_default: forms.editAddress.is_default,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) throw error;

      setAddresses((prev) =>
        prev.map((addr) => (addr.id === id ? data : addr))
      );
      setModals((prev) => ({ ...prev, editAddress: false }));
      showToast("อัปเดตที่อยู่สำเร็จ!");
    } catch (error) {
      console.error("Error updating address:", error);
      showToast("เกิดข้อผิดพลาดในการอัปเดตที่อยู่");
    } finally {
      setLoading(false);
    }
  }, [user, forms.editAddress, showToast]);

  const handleDeleteAddress = useCallback(
    async (address: any) => {
      if (
        !user ||
        !confirm(`คุณต้องการลบที่อยู่ของ ${address.recipient_name} หรือไม่?`)
      ) {
        return;
      }

      try {
        setLoading(true);
        const { error } = await supabase
          .from("addresses")
          .delete()
          .eq("id", address.id)
          .eq("user_id", user.id);

        if (error) throw error;

        setAddresses((prev) => prev.filter((addr) => addr.id !== address.id));
        showToast("ลบที่อยู่สำเร็จ!");
      } catch (error) {
        console.error("Error deleting address:", error);
        showToast("เกิดข้อผิดพลาดในการลบที่อยู่");
      } finally {
        setLoading(false);
      }
    },
    [user, showToast]
  );

  // Pet handlers
  const handleAddPet = useCallback(async () => {
    if (!user) return;

    if (!forms.newPet.name?.trim() || !forms.newPet.breed?.trim()) {
      showToast("กรุณากรอกชื่อและสายพันธุ์");
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("pets")
        .insert([
          {
            owner_id: user.id,
            name: forms.newPet.name,
            species: forms.newPet.species,
            breed: forms.newPet.breed,
            gender: forms.newPet.gender,
            birthdate: forms.newPet.birthdate || null,
            weight_kg: forms.newPet.weight_kg
              ? parseFloat(forms.newPet.weight_kg)
              : null,
            sterilized: forms.newPet.sterilized,
            allergies: forms.newPet.allergies
              ? forms.newPet.allergies.split(",").map((s) => s.trim())
              : [],
            medical_conditions: forms.newPet.medical_conditions
              ? forms.newPet.medical_conditions.split(",").map((s) => s.trim())
              : [],
            behavior_tags: forms.newPet.behavior_tags,
            preferred_food_brand: forms.newPet.preferred_food_brand || null,
            created_at: new Date().toISOString(),
          },
        ])

        .select()
        .single();

      if (error) throw error;

      setPets((prev) => [data, ...prev]);
      setForms((prev) => ({
        ...prev,
        newPet: {
          name: "",
          breed: "",
          gender: "male",
          species: "สุนัข",
          birthdate: "",
          weight_kg: "",
        },
      }));
      setModals((prev) => ({ ...prev, addPet: false }));
      showToast("เพิ่มสัตว์เลี้ยงสำเร็จ!");
    } catch (error) {
      console.error("Error adding pet:", error);
      showToast("เกิดข้อผิดพลาดในการเพิ่มสัตว์เลี้ยง");
    } finally {
      setLoading(false);
    }
  }, [user, forms.newPet, showToast]);

  const handleDeletePet = useCallback(
    async (petId: string, petName: string) => {
      if (!user || !confirm(`คุณต้องการลบ ${petName} ออกจากระบบหรือไม่?`)) {
        return;
      }

      try {
        setLoading(true);
        const { error } = await supabase
          .from("pets")
          .delete()
          .eq("id", petId)
          .eq("owner_id", user.id);

        if (error) throw error;

        setPets((prev) => prev.filter((pet) => pet.id !== petId));
        showToast(`ลบ ${petName} สำเร็จ!`);
      } catch (error) {
        console.error("Error deleting pet:", error);
        showToast("เกิดข้อผิดพลาดในการลบสัตว์เลี้ยง");
      } finally {
        setLoading(false);
      }
    },
    [user, showToast]
  );

  // Helper functions
  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: "bg-amber-100 text-amber-700 border-amber-200",
      paid: "bg-green-100 text-green-700 border-green-200",
      cancelled: "bg-red-100 text-red-700 border-red-200",
    };
    return colors[status] || "bg-gray-100 text-gray-700 border-gray-200";
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      pending: "รอชำระเงิน",
      paid: "ชำระแล้ว",
      cancelled: "ยกเลิกแล้ว",
    };
    return texts[status] || status;
  };

  const getPetAge = (birthDate: string | null) => {
    if (!birthDate) return "ไม่ระบุ";
    const birth = new Date(birthDate);
    const today = new Date();
    const age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birth.getDate())
    ) {
      return Math.max(0, age - 1);
    }
    return age;
  };

  const menuItems = [
    { id: "profile", label: "ข้อมูลส่วนตัว", icon: "user" },
    {
      id: "pets",
      label: "สัตว์เลี้ยงของฉัน",
      icon: "pets",
      count: pets.length,
    },
    {
      id: "orders",
      label: "ประวัติการสั่งซื้อ",
      icon: "orders",
      count: orders.length,
    },
    {
      id: "wishlist",
      label: "รายการโปรด",
      icon: "heart",
      count: wishlistItems.length,
    },
    { id: "password", label: "เปลี่ยนรหัสผ่าน", icon: "key" },
  ];
  useEffect(() => {
    if (activeTab === "wishlist") {
      refresh(); // โหลดรายการโปรดล่าสุดทุกครั้งที่เปิดแท็บ
    }
  }, [activeTab, refresh]);

  // Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  // Not authenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">
            กำลังเปลี่ยนเส้นทางไปยังหน้าล็อกอิน...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toast message={toast.message} show={toast.show} onClose={hideToast} />

      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push("/")}
              className="flex items-center space-x-3 text-2xl font-bold text-gray-900 hover:text-blue-600 transition-colors"
            >
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <div className="w-6 h-6 bg-white rounded-sm" />
              </div>
              <span>PetCom</span>
            </button>

            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push("/")}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <Icon name="home" />
                <span className="hidden sm:block">หน้าหลัก</span>
              </button>

              <button
                onClick={() => router.push("/cart")}
                className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Icon name="cart" />
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  0
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden sticky top-8">
              {/* Profile Header */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
                <div className="text-center">
                  <div className="w-20 h-20 mx-auto mb-3 rounded-full overflow-hidden bg-white/20">
                    {userProfile.avatar ? (
                      <img
                        src={userProfile.avatar}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Icon
                          name="user"
                          size="w-8 h-8"
                          className="text-white/80"
                        />
                      </div>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold">
                    {profile?.full_name ||
                      user?.email?.split("@")[0] ||
                      "ผู้ใช้"}
                  </h2>
                  <p className="text-blue-100 text-sm">{user?.email}</p>
                </div>
              </div>

              {/* Navigation */}
              <nav className="p-2">
                {menuItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-left transition-colors mb-1 ${
                      activeTab === item.id
                        ? "bg-blue-50 text-blue-700 border-r-2 border-blue-600"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon
                        name={item.icon}
                        className={
                          activeTab === item.id
                            ? "text-blue-600"
                            : "text-gray-400"
                        }
                      />
                      <span className="font-medium">{item.label}</span>
                    </div>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full">
                        {item.count}
                      </span>
                    )}
                  </button>
                ))}

                <div className="border-t my-4" />

                <button
                  onClick={async () => {
                    try {
                      await supabase.auth.signOut();
                      router.push("/");
                    } catch (error) {
                      console.error("Logout error:", error);
                      router.push("/");
                    }
                  }}
                  className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Icon name="logout" className="text-red-500" />
                  <span className="font-medium">ออกจากระบบ</span>
                </button>
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-sm border">
              {loading && (
                <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                  <LoadingSpinner />
                </div>
              )}

              {/* Profile Tab */}
              {activeTab === "profile" && (
                <div className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center space-x-3">
                      <Icon
                        name="user"
                        size="w-6 h-6"
                        className="text-blue-600"
                      />
                      <span>ข้อมูลส่วนตัว</span>
                    </h1>
                  </div>

                  <div className="grid lg:grid-cols-2 gap-8">
                    {/* Personal Information */}
                    <div className="space-y-6">
                      {/* Avatar Upload Section */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-3">
                          รูปโปรไฟล์
                        </label>

                        <div className="flex items-center space-x-4">
                          <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-100 border-2 border-gray-200 flex-shrink-0">
                            {userProfile.avatar ? (
                              <img
                                src={userProfile.avatar}
                                alt="Avatar"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Icon
                                  name="user"
                                  size="w-8 h-8"
                                  className="text-gray-400"
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex-1">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                setAvatarFile(e.target.files?.[0] || null)
                              }
                              className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer cursor-pointer"
                            />

                            {avatarFile && (
                              <button
                                disabled={avatarUploading || loading}
                                onClick={async () => {
                                  try {
                                    setAvatarUploading(true);
                                    const url = await uploadAvatar(avatarFile);
                                    if (url) {
                                      setUserProfile((prev) => ({
                                        ...prev,
                                        avatar: url,
                                      }));
                                      showToast("อัปโหลดรูปโปรไฟล์สำเร็จ!");
                                      setAvatarFile(null);
                                    }
                                  } catch (error) {
                                    console.error(
                                      "Avatar upload failed:",
                                      error
                                    );
                                    showToast("อัปโหลดรูปไม่สำเร็จ");
                                  } finally {
                                    setAvatarUploading(false);
                                  }
                                }}
                                className="mt-2 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors"
                              >
                                {avatarUploading
                                  ? "กำลังอัปโหลด..."
                                  : "อัปโหลดรูป"}
                              </button>
                            )}

                            <p className="mt-1 text-xs text-gray-500">
                              JPG, PNG หรือ GIF (ขนาดสูงสุด 2MB)
                            </p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          ชื่อ
                        </label>
                        <input
                          type="text"
                          value={userProfile.firstName}
                          onChange={(e) =>
                            setUserProfile((prev) => ({
                              ...prev,
                              firstName: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="ชื่อ"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          นามสกุล
                        </label>
                        <input
                          type="text"
                          value={userProfile.lastName}
                          onChange={(e) =>
                            setUserProfile((prev) => ({
                              ...prev,
                              lastName: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="นามสกุล"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          อีเมล
                        </label>
                        <input
                          type="email"
                          value={user?.email || ""}
                          disabled
                          className="w-full border border-gray-200 rounded-lg px-4 py-3 bg-gray-50 text-gray-500"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          อีเมลไม่สามารถแก้ไขได้
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          เบอร์โทรศัพท์
                        </label>
                        <input
                          type="tel"
                          value={userProfile.phone}
                          onChange={(e) =>
                            setUserProfile((prev) => ({
                              ...prev,
                              phone: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="08x-xxx-xxxx"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            วันเกิด
                          </label>
                          <input
                            type="date"
                            value={userProfile.birthDate}
                            onChange={(e) =>
                              setUserProfile((prev) => ({
                                ...prev,
                                birthDate: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            เพศ
                          </label>
                          <select
                            value={userProfile.gender}
                            onChange={(e) =>
                              setUserProfile((prev) => ({
                                ...prev,
                                gender: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          >
                            <option value="male">ชาย</option>
                            <option value="female">หญิง</option>
                            <option value="other">อื่นๆ</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Address Book */}
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
                          <Icon name="address" className="text-blue-600" />
                          <span>ที่อยู่ของฉัน</span>
                        </h3>
                        <button
                          onClick={() =>
                            setModals((prev) => ({ ...prev, addAddress: true }))
                          }
                          className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                        >
                          + เพิ่มที่อยู่
                        </button>
                      </div>

                      {addresses.length > 0 ? (
                        <div className="space-y-3">
                          {addresses.map((address) => (
                            <div
                              key={address.id}
                              className={`border rounded-lg p-4 ${
                                address.is_default
                                  ? "border-green-200 bg-green-50"
                                  : "border-gray-200"
                              }`}
                            >
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <div className="flex items-center space-x-2">
                                    <span className="font-medium text-gray-900">
                                      {address.recipient_name}
                                    </span>
                                    {address.is_default && (
                                      <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs">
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
                                      .join(", ")}
                                  </p>
                                  <p className="text-sm text-gray-500">
                                    {address.phone_number}
                                  </p>
                                </div>
                                <div className="flex space-x-1">
                                  <button
                                    onClick={() => handleEditAddress(address)}
                                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                  >
                                    <Icon name="edit" size="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteAddress(address)}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                  >
                                    <Icon name="trash" size="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <Icon
                            name="address"
                            size="w-16 h-16"
                            className="text-gray-300 mx-auto mb-4"
                          />
                          <p className="text-gray-500">ยังไม่มีที่อยู่</p>
                          <button
                            onClick={() =>
                              setModals((prev) => ({
                                ...prev,
                                addAddress: true,
                              }))
                            }
                            className="text-blue-600 hover:text-blue-700 font-medium mt-2"
                          >
                            เพิ่มที่อยู่แรกของคุณ
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end mt-8 pt-6 border-t">
                    <button
                      onClick={handleProfileUpdate}
                      disabled={loading}
                      className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-8 py-3 rounded-lg font-medium transition-colors"
                    >
                      {loading ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                    </button>
                  </div>
                </div>
              )}

              {/* Password Tab */}
              {activeTab === "password" && (
                <div className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center space-x-3">
                      <Icon
                        name="key"
                        size="w-6 h-6"
                        className="text-blue-600"
                      />
                      <span>เปลี่ยนรหัสผ่าน</span>
                    </h1>
                  </div>

                  <div className="max-w-md space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        รหัสผ่านใหม่
                      </label>
                      <input
                        type="password"
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            newPassword: e.target.value,
                          }))
                        }
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="ใส่รหัสผ่านใหม่"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        ยืนยันรหัสผ่านใหม่
                      </label>
                      <input
                        type="password"
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            confirmPassword: e.target.value,
                          }))
                        }
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="ยืนยันรหัสผ่านใหม่"
                      />
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-medium text-blue-900 mb-2">
                        เคล็ดลับรหัสผ่านที่ปลอดภัย:
                      </h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• ใช้อย่างน้อย 8 ตัวอักษร</li>
                        <li>• ผสมผสานตัวอักษรใหญ่-เล็ก ตัวเลข และสัญลักษณ์</li>
                        <li>• หลีกเลี่ยงข้อมูลส่วนตัว เช่น ชื่อ วันเกิด</li>
                        <li>• ไม่ใช้รหัสผ่านเดียวกันหลายเว็บไซต์</li>
                      </ul>
                    </div>

                    <button
                      onClick={handlePasswordChange}
                      disabled={
                        !passwordForm.newPassword ||
                        !passwordForm.confirmPassword ||
                        loading
                      }
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white py-3 rounded-lg font-medium transition-colors"
                    >
                      {loading ? "กำลังเปลี่ยน..." : "เปลี่ยนรหัสผ่าน"}
                    </button>
                  </div>
                </div>
              )}

              {/* Pets Tab */}
              {activeTab === "pets" && (
                <div className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center space-x-3">
                      <Icon
                        name="pets"
                        size="w-6 h-6"
                        className="text-blue-600"
                      />
                      <span>สัตว์เลี้ยงของฉัน</span>
                    </h1>
                    <button
                      onClick={() =>
                        setModals((prev) => ({ ...prev, addPet: true }))
                      }
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                    >
                      + เพิ่มสัตว์เลี้ยง
                    </button>
                  </div>

                  {pets.length > 0 ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {pets.map((pet) => (
                        <div
                          key={pet.id}
                          className="bg-white border rounded-lg p-6 hover:shadow-md transition-shadow"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">
                                {pet.name}
                              </h3>
                              <p className="text-gray-600">{pet.breed}</p>
                              <p className="text-sm text-gray-500">
                                อายุ {getPetAge(pet.birthdate)} ปี
                              </p>
                            </div>
                            <button
                              onClick={() => handleDeletePet(pet.id, pet.name)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Icon name="trash" size="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">ประเภท:</span>
                              <span className="font-medium">{pet.species}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">เพศ:</span>
                              <span className="font-medium">
                                {pet.gender === "male" ? "ผู้" : "เมีย"}
                              </span>
                            </div>
                            {pet.weight_kg && (
                              <div className="flex justify-between">
                                <span className="text-gray-600">น้ำหนัก:</span>
                                <span className="font-medium">
                                  {pet.weight_kg} กก.
                                </span>
                              </div>
                            )}

                            {/* ✅ ทำหมัน */}
                            {typeof pet.sterilized === "boolean" && (
                              <div className="flex justify-between">
                                <span className="text-gray-600">ทำหมัน:</span>
                                <span
                                  className={`font-medium ${
                                    pet.sterilized
                                      ? "text-green-600"
                                      : "text-orange-600"
                                  }`}
                                >
                                  {pet.sterilized ? "ทำแล้ว" : "ยัง"}
                                </span>
                              </div>
                            )}

                            {/* ✅ แพ้อาหาร */}
                            {pet.allergies?.length > 0 && (
                              <div>
                                <span className="text-gray-600">แพ้อาหาร:</span>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {pet.allergies.map((a: string) => (
                                    <span
                                      key={a}
                                      className="px-2 py-0.5 bg-red-50 text-red-700 rounded-full text-xs"
                                    >
                                      {a}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* ✅ โรคประจำตัว */}
                            {pet.medical_conditions?.length > 0 && (
                              <div>
                                <span className="text-gray-600">
                                  ข้อควรระวัง:
                                </span>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {pet.medical_conditions.map((c: string) => (
                                    <span
                                      key={c}
                                      className="px-2 py-0.5 bg-yellow-50 text-yellow-700 rounded-full text-xs"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* ✅ แบรนด์โปรด */}
                            {pet.preferred_food_brand && (
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  แบรนด์โปรด:
                                </span>
                                <span className="font-medium">
                                  {pet.preferred_food_brand}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-16">
                      <Icon
                        name="pets"
                        size="w-16 h-16"
                        className="text-gray-300 mx-auto mb-4"
                      />
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        ยังไม่มีสัตว์เลี้ยง
                      </h3>
                      <p className="text-gray-600 mb-6">
                        เริ่มต้นเพิ่มสัตว์เลี้ยงตัวแรกของคุณเลย!
                      </p>
                      <button
                        onClick={() =>
                          setModals((prev) => ({ ...prev, addPet: true }))
                        }
                        className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
                      >
                        + เพิ่มสัตว์เลี้ยง
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Orders Tab */}
              {activeTab === "orders" && (
                <div className="p-8">
                  <h1 className="text-2xl font-bold text-gray-900 flex items-center space-x-3 mb-8">
                    <Icon
                      name="orders"
                      size="w-6 h-6"
                      className="text-blue-600"
                    />
                    <span>ประวัติการสั่งซื้อ</span>
                  </h1>

                  {orders.length > 0 ? (
                    <div className="space-y-4">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="border rounded-lg p-6 hover:shadow-sm transition-shadow"
                        >
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <h3 className="font-semibold text-gray-900">
                                คำสั่งซื้อ #{order.id.slice(0, 8)}
                              </h3>
                              <p className="text-sm text-gray-500">
                                {new Date(order.date).toLocaleDateString(
                                  "th-TH"
                                )}
                              </p>
                            </div>
                            <div className="text-right">
                              <div
                                className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(
                                  order.status
                                )}`}
                              >
                                {getStatusText(order.status)}
                              </div>
                              <p className="text-lg font-bold text-gray-900 mt-1">
                                ฿{order.total?.toLocaleString()}
                              </p>
                            </div>
                          </div>

                          {order.items && order.items.length > 0 && (
                            <div className="space-y-2">
                              {order.items.map((item, index) => (
                                <div
                                  key={index}
                                  className="flex justify-between items-center text-sm"
                                >
                                  <span className="text-gray-600">
                                    {item.name} x{item.quantity}
                                  </span>
                                  <span className="font-medium">
                                    ฿
                                    {(
                                      item.price * item.quantity
                                    )?.toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-16">
                      <Icon
                        name="orders"
                        size="w-16 h-16"
                        className="text-gray-300 mx-auto mb-4"
                      />
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        ยังไม่มีประวัติการสั่งซื้อ
                      </h3>
                      <p className="text-gray-600">เริ่มช้อปปิ้งเลย!</p>
                    </div>
                  )}
                </div>
              )}

              {/* Wishlist Tab */}
              {activeTab === "wishlist" && (
                <div className="p-8">
                  <h1 className="text-2xl font-bold text-gray-900 flex items-center space-x-3 mb-8">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-pink-100 text-pink-600">
                      ♥
                    </span>
                    <span>รายการโปรด</span>
                  </h1>

                  {wishlistItems.length > 0 ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {wishlistItems.map((item) => (
                        <ProductCard
                          key={item.id}
                          product={{
                            id: item.id,
                            name: item.name,
                            price: item.price,
                            image_url: item.image,
                          }}
                          accent="amber"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-16">
                      <div className="text-gray-300 text-6xl mb-4">♥</div>
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        ยังไม่มีสินค้าในรายการโปรด
                      </h3>
                      <p className="text-gray-600">
                        เพิ่มสินค้าที่คุณชอบลงในรายการโปรดเลย!
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Address Modal */}
      {modals.addAddress && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  เพิ่มที่อยู่ใหม่
                </h2>
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, addAddress: false }))
                  }
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Icon name="close" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ชื่อผู้รับ *
                  </label>
                  <input
                    type="text"
                    value={forms.newAddress.recipient_name}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newAddress: {
                          ...prev.newAddress,
                          recipient_name: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="ชื่อ-นามสกุล ผู้รับ"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    เบอร์โทรศัพท์ *
                  </label>
                  <input
                    type="tel"
                    value={forms.newAddress.phone_number}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newAddress: {
                          ...prev.newAddress,
                          phone_number: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="08x-xxx-xxxx"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ที่อยู่ *
                  </label>
                  <textarea
                    value={forms.newAddress.address_line}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newAddress: {
                          ...prev.newAddress,
                          address_line: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    placeholder="บ้านเลขที่ ถนน ซอย"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      เขต/อำเภอ
                    </label>
                    <input
                      type="text"
                      value={forms.newAddress.district}
                      autoComplete="off"
                      onChange={(e) =>
                        setForms((prev) => ({
                          ...prev,
                          newAddress: {
                            ...prev.newAddress,
                            district: e.target.value,
                          },
                        }))
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      จังหวัด
                    </label>
                    <input
                      type="text"
                      value={forms.newAddress.province}
                      autoComplete="off"
                      onChange={(e) =>
                        setForms((prev) => ({
                          ...prev,
                          newAddress: {
                            ...prev.newAddress,
                            province: e.target.value,
                          },
                        }))
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    รหัสไปรษณีย์
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d*"
                    value={forms.newAddress.zipcode}
                    onChange={makeZipChangeHandler(
                      "newAddress",
                      zipData,
                      setForms
                    )}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="10110"
                  />
                </div>{" "}
                {/* <-- ปิด div ของบล็อกรหัสไปรษณีย์ให้เรียบร้อย */}
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_default"
                    checked={forms.newAddress.is_default}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newAddress: {
                          ...prev.newAddress,
                          is_default: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="is_default"
                    className="ml-2 text-sm text-gray-700"
                  >
                    ตั้งเป็นที่อยู่เริ่มต้น
                  </label>
                </div>
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, addAddress: false }))
                  }
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  onClick={handleAddAddress}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
                >
                  {loading ? "กำลังบันทึก..." : "บันทึก"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Address Modal */}
      {modals.editAddress && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  แก้ไขที่อยู่
                </h2>
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, editAddress: false }))
                  }
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Icon name="close" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ชื่อผู้รับ *
                  </label>
                  <input
                    type="text"
                    value={forms.editAddress.recipient_name}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        editAddress: {
                          ...prev.editAddress,
                          recipient_name: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="ชื่อ-นามสกุล ผู้รับ"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    เบอร์โทรศัพท์ *
                  </label>
                  <input
                    type="tel"
                    value={forms.editAddress.phone_number}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        editAddress: {
                          ...prev.editAddress,
                          phone_number: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="08x-xxx-xxxx"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ที่อยู่ *
                  </label>
                  <textarea
                    value={forms.editAddress.address_line}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        editAddress: {
                          ...prev.editAddress,
                          address_line: e.target.value,
                        },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    placeholder="บ้านเลขที่ ถนน ซอย"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      เขต/อำเภอ
                    </label>
                    <input
                      type="text"
                      value={forms.editAddress.district}
                      onChange={(e) =>
                        setForms((prev) => ({
                          ...prev,
                          editAddress: {
                            ...prev.editAddress,
                            district: e.target.value,
                          },
                        }))
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      จังหวัด
                    </label>
                    <input
                      type="text"
                      value={forms.editAddress.province}
                      onChange={(e) =>
                        setForms((prev) => ({
                          ...prev,
                          editAddress: {
                            ...prev.editAddress,
                            province: e.target.value,
                          },
                        }))
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    รหัสไปรษณีย์
                  </label>
                  <input
                    type="text"
                    value={forms.editAddress.zipcode}
                    onChange={makeZipChangeHandler(
                      "editAddress",
                      zipData,
                      setForms
                    )}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="10110"
                  />
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="edit_is_default"
                    checked={forms.editAddress.is_default}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        editAddress: {
                          ...prev.editAddress,
                          is_default: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="edit_is_default"
                    className="ml-2 text-sm text-gray-700"
                  >
                    ตั้งเป็นที่อยู่เริ่มต้น
                  </label>
                </div>
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, editAddress: false }))
                  }
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  onClick={handleUpdateAddress}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
                >
                  {loading ? "กำลังอัปเดต..." : "อัปเดต"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Pet Modal */}
      {modals.addPet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  เพิ่มสัตว์เลี้ยงใหม่
                </h2>
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, addPet: false }))
                  }
                  className="text-gray-400 hover:text-gray-600"
                >
                  <Icon name="close" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ชื่อ *
                  </label>
                  <input
                    type="text"
                    value={forms.newPet.name}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, name: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="ชื่อสัตว์เลี้ยง"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ประเภทสัตว์
                  </label>
                  <select
                    value={forms.newPet.species}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, species: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="สุนัข">สุนัข</option>
                    <option value="แมว">แมว</option>
                    <option value="ปลา">ปลา</option>
                    <option value="นก">นก</option>
                    <option value="แฮมเตอร์">แฮมเตอร์</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    สายพันธุ์ *
                  </label>
                  <input
                    type="text"
                    value={forms.newPet.breed}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, breed: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="เช่น ชิวาวา, เปอร์เซีย"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    เพศ
                  </label>
                  <select
                    value={forms.newPet.gender}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, gender: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="male">ผู้</option>
                    <option value="female">เมีย</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    วันเกิด
                  </label>
                  <input
                    type="date"
                    value={forms.newPet.birthdate}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, birthdate: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    น้ำหนัก (กก.)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={forms.newPet.weight_kg}
                    onChange={(e) =>
                      setForms((prev) => ({
                        ...prev,
                        newPet: { ...prev.newPet, weight_kg: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="2.5"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium">
                    ทำหมันแล้วหรือไม่
                  </label>
                  <select
                    value={forms.newPet.sterilized ? "yes" : "no"}
                    onChange={(e) =>
                      setForms((p) => ({
                        ...p,
                        newPet: {
                          ...p.newPet,
                          sterilized: e.target.value === "yes",
                        },
                      }))
                    }
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="no">ยังไม่ได้ทำ</option>
                    <option value="yes">ทำแล้ว</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium">
                    แพ้อาหาร (คั่นด้วย ,)
                  </label>
                  <input
                    type="text"
                    value={forms.newPet.allergies}
                    onChange={(e) =>
                      setForms((p) => ({
                        ...p,
                        newPet: { ...p.newPet, allergies: e.target.value },
                      }))
                    }
                    placeholder="เช่น ไก่, นม, ธัญพืช"
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium">
                    โรคประจำตัว / ข้อควรระวัง
                  </label>
                  <input
                    type="text"
                    value={forms.newPet.medical_conditions}
                    onChange={(e) =>
                      setForms((p) => ({
                        ...p,
                        newPet: {
                          ...p.newPet,
                          medical_conditions: e.target.value,
                        },
                      }))
                    }
                    placeholder="เช่น โรคไต, อ้วน"
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() =>
                    setModals((prev) => ({ ...prev, addPet: false }))
                  }
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  onClick={handleAddPet}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
                >
                  {loading ? "กำลังบันทึก..." : "บันทึก"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountDashboard;
