# 📖 วิธีใช้งาน Global Loading System

## 🎯 ภาพรวม
ระบบ Global Loading ที่สร้างขึ้นมาจะทำให้ทุกหน้าในเว็บใช้ Loading Component แบบเดียวกัน ดูสวยงามและ professional

---

## ✅ สิ่งที่ได้ติดตั้งแล้ว

1. **GlobalLoading Component** - Loading UI ที่สวยงาม
2. **LoadingContext** - ระบบจัดการ loading state
3. **loading.tsx** - Loading สำหรับ route transitions
4. **LoadingProvider** - ถูกเพิ่มใน layout แล้ว

---

## 🚀 วิธีใช้งาน

### 1️⃣ Loading อัตโนมัติเมื่อเปลี่ยนหน้า
**ไม่ต้องทำอะไร!** Next.js จะแสดง loading โดยอัตโนมัติเมื่อมีการเปลี่ยน route

```jsx
// เมื่อผู้ใช้คลิก Link หรือ router.push()
// Loading จะแสดงขึ้นมาอัตโนมัติ
<Link href="/products">ดูสินค้า</Link>
```

---

### 2️⃣ ใช้ Loading ภายในหน้า (แบบ Manual)

#### ตัวอย่างการใช้งาน:

```jsx
"use client";

import { useLoading } from "@/contexts/LoadingContext";

export default function MyPage() {
  const { startLoading, stopLoading } = useLoading();

  async function handleSubmit() {
    startLoading("กำลังบันทึกข้อมูล...");

    try {
      await fetch("/api/data", { method: "POST" });
      // ทำงานสำเร็จ
    } catch (error) {
      alert("เกิดข้อผิดพลาด");
    } finally {
      stopLoading();
    }
  }

  return <button onClick={handleSubmit}>บันทึก</button>;
}
```

---

### 3️⃣ API ของ useLoading Hook

```jsx
const {
  isLoading,          // Boolean: สถานะ loading ปัจจุบัน
  loadingMessage,     // String: ข้อความที่แสดง
  startLoading,       // Function: เริ่ม loading
  stopLoading,        // Function: หยุด loading
  setLoadingMessage   // Function: เปลี่ยนข้อความ
} = useLoading();

// ตัวอย่างการใช้
startLoading();                        // ข้อความเริ่มต้น "กำลังโหลด..."
startLoading("กำลังลบข้อมูล...");      // ข้อความกำหนดเอง
stopLoading();                          // หยุด loading
```

---

## 📚 ตัวอย่างการใช้งานในสถานการณ์ต่างๆ

### 📝 ตัวอย่างที่ 1: บันทึกข้อมูลฟอร์ม
```jsx
"use client";
import { useLoading } from "@/contexts/LoadingContext";

export default function ProductForm() {
  const { startLoading, stopLoading } = useLoading();

  async function handleSave(e) {
    e.preventDefault();
    startLoading("กำลังบันทึกสินค้า...");

    try {
      const res = await fetch("/api/products", {
        method: "POST",
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        alert("บันทึกสำเร็จ!");
      }
    } finally {
      stopLoading();
    }
  }

  return <form onSubmit={handleSave}>...</form>;
}
```

---

### 🗑️ ตัวอย่างที่ 2: ลบข้อมูล
```jsx
async function handleDelete(id) {
  if (!confirm("ต้องการลบ?")) return;

  startLoading("กำลังลบข้อมูล...");

  try {
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    // Refresh data
  } finally {
    stopLoading();
  }
}
```

---

### 📥 ตัวอย่างที่ 3: ดึงข้อมูล
```jsx
useEffect(() => {
  async function fetchData() {
    startLoading("กำลังโหลดข้อมูล...");

    try {
      const res = await fetch("/api/data");
      const data = await res.json();
      setData(data);
    } finally {
      stopLoading();
    }
  }

  fetchData();
}, []);
```

---

### 🔄 ตัวอย่างที่ 4: Upload ไฟล์
```jsx
async function handleUpload(file) {
  startLoading("กำลังอัปโหลดรูปภาพ...");

  const formData = new FormData();
  formData.append("file", file);

  try {
    await fetch("/api/upload", {
      method: "POST",
      body: formData
    });
  } finally {
    stopLoading();
  }
}
```

---

## 🎨 การปรับแต่ง Loading Component

หากต้องการเปลี่ยนสไตล์ Loading ให้แก้ไขไฟล์:
```
src/components/GlobalLoading.js
```

### ตัวอย่างการปรับแต่งสี:
```jsx
// เปลี่ยนสีจาก blue เป็น green
<div className="border-t-green-600 ...">  // เปลี่ยนตรงนี้
<div className="bg-green-100 ...">        // และตรงนี้
```

---

## ⚠️ ข้อควรระวัง

1. **ห้ามลืม stopLoading()** - ใช้ `finally` เพื่อให้แน่ใจว่า loading จะหยุดเสมอ
2. **ใช้เฉพาะใน Client Components** - ต้องมี `"use client"` ด้านบน
3. **หลีกเลี่ยง Loading ซ้อน** - ไม่ควร startLoading() หลายครั้งพร้อมกัน

---

## 🔧 การแก้ปัญหา

### ปัญหา: Loading ไม่แสดง
- ✅ ตรวจสอบว่ามี `"use client"` หรือไม่
- ✅ ตรวจสอบว่า import `useLoading` ถูกต้อง
- ✅ ตรวจสอบว่าเรียก `startLoading()` แล้ว

### ปัญหา: Loading ไม่หยุด
- ✅ ตรวจสอบว่ามี `stopLoading()` ใน `finally` block
- ✅ ตรวจสอบว่าไม่มี error ที่ทำให้ code ไม่ถึง `finally`

---

## 📊 โครงสร้างไฟล์

```
src/
├── components/
│   └── GlobalLoading.js          # Loading UI component
├── contexts/
│   └── LoadingContext.js         # Context & Provider
├── app/
│   ├── layout.tsx                # ติดตั้ง LoadingProvider แล้ว
│   └── loading.tsx               # Loading สำหรับ route transitions
```

---

## 🎯 สรุป

- ✅ Loading แสดงอัตโนมัติเมื่อเปลี่ยนหน้า (Next.js route)
- ✅ ใช้ `useLoading()` สำหรับควบคุม loading ด้วยตัวเอง
- ✅ Loading style เหมือนกันทั้งเว็บ → ดู professional
- ✅ ง่ายต่อการใช้งานและปรับแต่ง

---

## 💡 เคล็ดลับ Pro

```jsx
// Pattern ที่แนะนำ: ใช้ try-finally เสมอ
async function doSomething() {
  startLoading("กำลังประมวลผล...");
  try {
    await someAsyncOperation();
  } catch (error) {
    console.error(error);
    alert("เกิดข้อผิดพลาด");
  } finally {
    stopLoading(); // จะทำงานเสมอไม่ว่าจะสำเร็จหรือ error
  }
}
```

---

**Happy Coding! 🚀**
