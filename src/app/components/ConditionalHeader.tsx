// components/ConditionalHeader.tsx
"use client";
import { usePathname } from "next/navigation";
import Header from "./HeaderNew";

export default function ConditionalHeader() {
  const pathname = usePathname();

  if (pathname?.toLowerCase().startsWith("/dashboard")) {
    return null;
  }
  return <Header />;
}
