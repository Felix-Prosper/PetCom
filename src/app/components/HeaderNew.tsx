// /src/app/components/HeaderNew.tsx
"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useCart } from "@/app/contexts/CartContext";
import { useAuth } from "@/app/components/AuthProvider";

/* ---------- Utility ---------- */
const cn = (...c: Array<string | false | null | undefined>) =>
  c.filter(Boolean).join(" ");

/* ---------- Icon ---------- */
const Icon = React.memo(
  ({ name, className = "w-5 h-5" }: { name: string; className?: string }) => {
    const icons: Record<string, React.ReactNode> = {
      search: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
      cart: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4m0 0L7 13m0 0l-2.293 2.293A1 1 0 005 16h16M7 13v6a2 2 0 002 2h6a2 2 0 002-2v-6" />
        </svg>
      ),
      user: (
        <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
        </svg>
      ),
      menu: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      ),
      dashboard: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
          />
        </svg>
      ),
      pets: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
      orders: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
      heart: (
        <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z"
            clipRule="evenodd"
          />
        </svg>
      ),
      logout: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      ),
      settings: (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    };
    return (icons[name] ?? null) as JSX.Element | null;
  }
);

/* ---------- User Hover Dropdown ---------- */
const UserHoverDropdown = ({
  user,
  profile,
  onNavigate,
  onSignOut,
  children,
  onOpen,
}: any) => {
  const menuItems = [
    { id: "dashboard", label: "บัญชีของฉัน", icon: "dashboard", action: () => onNavigate("/account") },
    { id: "pets", label: "สัตว์เลี้ยงของฉัน", icon: "pets", action: () => onNavigate("/account?tab=pets") },
    { id: "orders", label: "ประวัติการสั่งซื้อ", icon: "orders", action: () => onNavigate("/account?tab=orders") },
    { id: "wishlist", label: "รายการโปรด", icon: "heart", action: () => onNavigate("/account?tab=wishlist") },
    { id: "logout", label: "ออกจากระบบ", icon: "logout", action: onSignOut },
  ];

  const displayName = profile?.full_name || user?.email || "ผู้ใช้";

  return (
    <div className="relative group" onMouseEnter={onOpen} onTouchStart={onOpen}>
      {children}
      <div
        className={cn(
          "absolute right-0 top-full mt-2 w-72 sm:w-80 max-h-[70svh] overflow-y-auto",
          "bg-white/80 backdrop-blur-xl border border-gray-200 shadow-xl z-[60]",
          "translate-y-1 opacity-0 invisible group-hover:translate-y-0 group-hover:opacity-100 group-hover:visible",
          "transition-all duration-200 ease-out"
        )}
      >
        <div className="px-4 py-3 border-b border-gray-200 bg-white/70 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center shadow-sm bg-gradient-to-r from-amber-300 to-amber-400 overflow-hidden">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              ) : (
                <Icon name="user" className="w-6 h-6 text-white" />
              )}
            </div>
            <div>
              <div className="font-semibold text-gray-900">{displayName}</div>
              <div className="text-sm text-gray-500">{user?.email}</div>
              <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-medium">ออนไลน์</span>
              </div>
            </div>
          </div>
        </div>

        <div className="py-2">
          {menuItems.map((item, i) => (
            <div key={item.id}>
              {i === menuItems.length - 1 && <hr className="my-2 border-gray-200" />}
              <button
                onClick={item.action}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 transition-colors duration-150 text-left",
                  item.id === "logout" ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:text-gray-900 hover:bg-gray-50"
                )}
              >
                <Icon
                  name={item.icon}
                  className={cn("w-5 h-5", item.id === "logout" ? "text-red-500" : "text-gray-500")}
                />
                <span className="font-medium">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------- Expanding Search ---------- */
const ExpandingSearch = React.memo(function ExpandingSearch({
  value,
  onChange,
  onSubmit,
  solid = false,
}: {
  value: string;
  onChange: (s: string) => void;
  onSubmit: () => void;
  solid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") onSubmit();
  };

  const baseBorder = solid ? "border-gray-200" : "border-white/25";
  const baseText = solid ? "text-gray-700 placeholder-gray-400" : "text-white placeholder-white/70";
  const iconColor = solid ? "text-gray-500" : "text-white/80";
  const openedStyle = solid
    ? "bg-white shadow-lg border-blue-200"
    : "bg-white/10 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,.22)] border-white/30";

  return (
    <div
      ref={wrapRef}
      className={cn(
        "group relative flex items-center rounded-full border transition-all duration-300 ease-out",
        open ? `w-56 sm:w-64 md:w-72 lg:w-80 ${openedStyle}` : `w-10 bg-transparent ${baseBorder}`
      )}
    >
      <button
        type="button"
        aria-label="ค้นหา"
        onClick={() => {
          if (open && value.trim()) onSubmit();
          else setOpen(true);
        }}
        className={cn(
          "shrink-0 grid place-items-center w-10 h-10 rounded-full transition-colors",
          open ? (solid ? "text-blue-600" : "text-white") : iconColor
        )}
      >
        <Icon name="search" className="w-5 h-5" />
      </button>

      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        placeholder="พิมพ์เพื่อค้นหา…"
        className={cn(
          "appearance-none bg-transparent outline-none pr-4",
          "transition-all duration-300 text-sm md:text-base",
          open ? "w-full opacity-100" : "w-0 opacity-0",
          baseText
        )}
      />
    </div>
  );
});

/* ---------- Logo ---------- */
const Logo = React.memo(({ onClick, solid }: { onClick: () => void; solid: boolean }) => {
  const classyOnDark =
    "bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(255,200,80,.55)] hover:from-amber-100 hover:via-yellow-200 hover:to-amber-300";
  const classyOnLight =
    "text-amber-600 hover:text-amber-700 drop-shadow-[0_1px_0_rgba(255,255,255,.6)]";
  return (
    <button
      onClick={onClick}
      aria-label="ไปหน้าแรก"
      className={
        "text-2xl md:text-3xl font-extrabold tracking-wide leading-none select-none transition-colors duration-200 " +
        (solid ? classyOnLight : classyOnDark)
      }
    >
      PETCOM
    </button>
  );
});

/* ---------- Header ---------- */
const Header = () => {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/";

  const { totalItems } = useCart();
  const { user, loading: authLoading } = useAuth();

  const [mounted, setMounted] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profile, setProfile] = useState<any>(null);

  const profileLoadedRef = useRef(false);
  const rAF = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);

    const onScroll = () => {
      if (rAF.current) return;
      rAF.current = requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 50);
        rAF.current = null;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rAF.current) cancelAnimationFrame(rAF.current);
    };
  }, []);

  // prefetch common routes when idle
  useEffect(() => {
    const ric: (cb: () => void) => void =
      (window as any).requestIdleCallback || ((cb: any) => setTimeout(cb, 1));
    ric(() => {
      router.prefetch("/login");
      router.prefetch("/cart");
      router.prefetch("/account");
      router.prefetch("/search");
    });
  }, [router]);

  const lazyLoadProfile = useCallback(async () => {
    if (!user || profileLoadedRef.current) return;
    profileLoadedRef.current = true;
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (data) setProfile(data);
  }, [user]);

  const handleLogout = useCallback(async () => {
    if (!confirm("คุณต้องการออกจากระบบหรือไม่?")) return;
    await supabase.auth.signOut();
    setProfile(null);
    router.push("/");
  }, [router]);

  const handleSearch = useCallback(() => {
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : `/search`);
  }, [searchQuery, router]);

  const solidHeader = isScrolled || !isHome;
  const headerBg = solidHeader ? "bg-white/90 backdrop-blur-md border-b border-gray-100" : "bg-transparent";
  const actionBtnStyle = solidHeader
    ? "text-gray-600 hover:text-blue-600 hover:bg-blue-50"
    : "text-white/90 hover:text-white hover:bg-white/10";

  const membershipLevel = (profile?.role as string) ?? "free";
  const membershipName = membershipLevel === "premium" ? "พรีเมี่ยม" : membershipLevel === "pro" ? "โปร" : "ฟรี";

  const displayNameShort = useMemo(
    () => (profile?.full_name || user?.email || "ผู้ใช้").slice(0, 12),
    [profile?.full_name, user?.email]
  );

  return (
    <header
      className={cn(
        "fixed top-0 w-full z-50 transition-[background-color,backdrop-filter,border-color] duration-200",
        "will-change-[background-color,backdrop-filter,border-color]",
        headerBg
      )}
    >
      <nav className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Left */}
          <div className="flex items-center gap-4">
            <Logo onClick={() => router.push("/")} solid={solidHeader} />
          </div>

          {/* Right */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Search (desktop) */}
            <div className="hidden sm:block">
              <ExpandingSearch
                value={searchQuery}
                onChange={setSearchQuery}
                onSubmit={handleSearch}
                solid={solidHeader}
              />
            </div>

            {/* Search icon (mobile) */}
            <button
              onClick={() => router.push("/search")}
              className={cn(
                "sm:hidden grid place-items-center w-10 h-10 rounded-full transition-colors",
                solidHeader ? "text-gray-600 hover:text-blue-600 hover:bg-blue-50" : "text-white/90 bg-white/10 hover:bg-white/15"
              )}
              aria-label="ไปหน้าค้นหา"
            >
              <Icon name="search" className="w-5 h-5" />
            </button>

            {/* Cart */}
            <button
              onClick={() => router.push("/cart")}
              className={cn("relative p-2.5 rounded-lg transition-colors duration-150", actionBtnStyle)}
              aria-label="ตะกร้าสินค้า"
            >
              <Icon name="cart" className="w-6 h-6" />
              {mounted && totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-semibold">
                  {totalItems}
                </span>
              )}
            </button>

            {/* User / Login */}
            {!authLoading && mounted && user ? (
              <UserHoverDropdown
                user={user}
                profile={profile}
                onNavigate={(p: string) => router.push(p)}
                onSignOut={handleLogout}
                onOpen={lazyLoadProfile}
              >
                <div
                  className={cn(
                    "flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 rounded-lg font-medium cursor-pointer border transition-colors duration-150",
                    solidHeader
                      ? "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      : "bg-white/10 text-white border-white/20 hover:bg-white/15"
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 overflow-hidden",
                      solidHeader ? "bg-gradient-to-r from-green-500 to-blue-500" : "bg-white/20"
                    )}
                  >
                    {profile?.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt={displayNameShort}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <Icon name="user" className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className="text-left min-w-0">
                    <div className={cn("text-sm font-semibold truncate", solidHeader ? "text-gray-800" : "text-white")}>
                      {displayNameShort}
                    </div>
                    <div className={cn("text-xs", solidHeader ? "text-gray-500" : "text-white/80")}>
                      สมาชิก {membershipName}
                    </div>
                  </div>
                </div>
              </UserHoverDropdown>
            ) : (
              <button
                onClick={() => (user ? handleLogout() : router.push("/login"))}
                disabled={authLoading}
                className={cn(
                  "px-4 sm:px-6 py-2.5 rounded-lg font-medium border transition-colors duration-150",
                  authLoading
                    ? "text-gray-400 border-gray-200 cursor-not-allowed"
                    : solidHeader
                    ? "text-gray-700 border-gray-200 hover:bg-gray-50"
                    : "text-white border-white/30 hover:border-white hover:bg-white/10"
                )}
              >
                {authLoading ? "กำลังโหลด..." : user ? "ออกจากระบบ" : "เข้าสู่ระบบ"}
              </button>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
