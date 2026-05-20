"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type CompareContextType = {
  ids: string[];
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  setMany: (ids: string[]) => void;
};

const STORAGE_KEY = "compare_ids";
const MAX = 4;

const CompareContext = createContext<CompareContextType | undefined>(undefined);

export function CompareProvider({ children }: { children: ReactNode }) {
  // ให้ SSR/CSR ตรงกันก่อน = []
  const [ids, setIds] = useState<string[]>([]);

  // mount แล้วค่อยอ่านจาก localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) {
        setIds(Array.from(new Set(parsed)).slice(0, MAX));
      }
    } catch {}
  }, []);

  // persist ทุกครั้งที่ ids เปลี่ยน
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {}
  }, [ids]);

  // sync ข้ามแท็บ/หน้า
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        const parsed = e.newValue ? (JSON.parse(e.newValue) as string[]) : [];
        setIds(
          Array.isArray(parsed) ? Array.from(new Set(parsed)).slice(0, MAX) : []
        );
      } catch {
        setIds([]);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((id: string) => {
    setIds((prev) => {
      if (prev.includes(id)) return prev;
      return [...prev, id].slice(0, MAX);
    });
  }, []);

  const remove = useCallback((id: string) => {
    setIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const clear = useCallback(() => {
    setIds([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  const setMany = useCallback((list: string[]) => {
    const arr = Array.isArray(list) ? list : [];
    setIds(Array.from(new Set(arr)).slice(0, MAX));
  }, []);

  const api = useMemo<CompareContextType>(
    () => ({ ids, add, remove, clear, setMany }),
    [ids, add, remove, clear, setMany]
  );

  return (
    <CompareContext.Provider value={api}>{children}</CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("useCompare must be used within CompareProvider");
  return ctx;
}
