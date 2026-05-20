"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { supabase } from "@/lib/supabase";
import type { Session, User, SupabaseClient } from "@supabase/supabase-js";

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  supabase: SupabaseClient;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const user = useMemo(() => session?.user ?? null, [session]);

  // ---- sync (บางเบา): ส่งเฉพาะ SIGNED_IN / SIGNED_OUT + กันซ้ำ token เดิม
  const inflight = useRef(false);
  const lastAT = useRef<string | null>(null);

  const syncServer = useCallback(async (event: string, s: Session | null) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;

    if (event === "SIGNED_IN") {
      const at = s?.access_token ?? null;
      if (!at) return;
      if (lastAT.current === at) return; // กันยิงซ้ำด้วย token เดิม
      lastAT.current = at;
    } else {
      lastAT.current = null;
    }

    if (inflight.current) return;
    inflight.current = true;
    try {
      await fetch("/api/auth/callback", {
        method: "POST",
        credentials: "include",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          event === "SIGNED_IN"
            ? {
                event,
                session: {
                  access_token: s?.access_token,
                  refresh_token: s?.refresh_token,
                },
              }
            : { event: "SIGNED_OUT", session: null }
        ),
      });
    } finally {
      inflight.current = false;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      // onAuthStateChange จะเรียก syncServer("SIGNED_OUT") ให้เอง
    } catch (error) {
      console.error("Sign out error:", error);
    }
  }, []);

  // สร้าง profile หากยังไม่มี
  const createUserProfile = useCallback(async (user: User) => {
    try {
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (!existing) {
        await supabase.from("profiles").insert({
          id: user.id,
          email: user.email,
          full_name: user.user_metadata?.full_name || "",
          avatar_url: user.user_metadata?.avatar_url || "",
          role: "user",
        });
      }
    } catch (error) {
      console.error("Error creating user profile:", error);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(data.session);
        setLoading(false);

        // initial sync ครั้งเดียวตอนโหลด
        await syncServer(
          data.session ? "SIGNED_IN" : "SIGNED_OUT",
          data.session
        );
      } catch (e) {
        console.error("init session failed:", e);
        if (mounted) setLoading(false);
      }
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!mounted) return;
      setSession(newSession);

      if (event === "SIGNED_IN" && newSession?.user) {
        createUserProfile(newSession.user);
      }

      await syncServer(event, newSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [createUserProfile, syncServer]);

  const contextValue = useMemo(
    () => ({ user, session, loading, signOut, supabase }),
    [user, session, loading, signOut]
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
