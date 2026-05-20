"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const code = sp.get("code");
  const [phase, setPhase] = useState<"verifying" | "ready" | "done">(
    code ? "verifying" : "ready"
  );
  const [err, setErr] = useState<string | null>(null);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [loading, setLoading] = useState(false);

  // 1) แลก code → session (จำเป็นสำหรับ password recovery)
  useEffect(() => {
    const run = async () => {
      if (!code) return;
      try {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
        setPhase("ready");
      } catch (e: any) {
        setErr(e.message || "ลิงก์ไม่ถูกต้องหรือหมดอายุ");
        setPhase("ready");
      }
    };
    run();
  }, [code]);

  // 2) อัปเดตรหัสผ่านใหม่
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (pwd.length < 8) {
      setErr("รหัสผ่านต้องอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (pwd !== pwd2) {
      setErr("รหัสผ่านทั้งสองไม่ตรงกัน");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) throw error;
      setPhase("done");
      setTimeout(() => router.push("/login"), 1200);
    } catch (e: any) {
      setErr(e.message || "อัปเดตรหัสผ่านไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
      <div className="w-full max-w-md bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-bold">ตั้งรหัสผ่านใหม่</h1>

        {phase === "verifying" && (
          <p className="mt-3 text-gray-600">กำลังตรวจสอบลิงก์...</p>
        )}

        {phase !== "verifying" && (
          <>
            {err && (
              <div className="mt-3 p-3 rounded-lg bg-red-50 text-red-700">
                {err}
              </div>
            )}
            {phase !== "done" ? (
              <form onSubmit={onSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    รหัสผ่านใหม่
                  </label>
                  <input
                    type="password"
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                    required
                    className="w-full rounded-lg border px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="อย่างน้อย 8 ตัวอักษร"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    ยืนยันรหัสผ่าน
                  </label>
                  <input
                    type="password"
                    value={pwd2}
                    onChange={(e) => setPwd2(e.target.value)}
                    required
                    className="w-full rounded-lg border px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="พิมพ์ซ้ำอีกครั้ง"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-blue-600 text-white py-2 font-semibold disabled:opacity-50"
                >
                  {loading ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
                </button>
              </form>
            ) : (
              <div className="mt-4 p-3 rounded-lg bg-green-50 text-green-700">
                ตั้งรหัสผ่านใหม่สำเร็จ กำลังพาไปหน้าเข้าสู่ระบบ...
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
