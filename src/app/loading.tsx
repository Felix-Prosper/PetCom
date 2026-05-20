import GlobalLoading from "@/components/GlobalLoading";

/**
 * Global Loading UI สำหรับ Next.js
 * แสดงอotอมัติเมื่อมีการเปลี่ยน route
 */
export default function Loading() {
  return <GlobalLoading message="กำลังโหลดหน้า..." />;
}
