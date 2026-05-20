# 📖 วิธีใช้งาน Page Loading (รอจนกว่าหน้าพร้อมจริงๆ)

## 🎯 ปัญหา
- Loading หายเร็วเกินไป ยังโหลดข้อมูลไม่เสร็จ
- ต้องการให้รอจนกว่าข้อมูลพร้อมก่อนแสดงหน้า

## ✅ วิธีแก้ไข

ใช้ `PageLoader` component ที่จะ:
1. ✅ แสดง loading จนกว่าข้อมูลโหลดเสร็จ
2. ✅ รอ minimum time เพื่อไม่ให้กระพริบ (800ms)
3. ✅ ใช้ loading style เดียวกันทั้งเว็บ

---

## 🚀 วิธีใช้งาน

### ตัวอย่างที่ 1: หน้าที่ดึงข้อมูลจาก API

```jsx
"use client";

import { useState, useEffect } from "react";
import PageLoader from "@/components/PageLoader";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProducts() {
      try {
        const res = await fetch("/api/products");
        const data = await res.json();
        setProducts(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false); // ✅ เปลี่ยน loading เป็น false เมื่อโหลดเสร็จ
      }
    }

    fetchProducts();
  }, []);

  return (
    <>
      {/* ✅ แสดง loading จนกว่า loading = false */}
      <PageLoader isReady={!loading} message="กำลังโหลดสินค้า..." />

      {/* เนื้อหาหน้า */}
      <div className="container mx-auto p-6">
        <h1>สินค้าทั้งหมด</h1>
        <div className="grid grid-cols-4 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </>
  );
}
```

---

### ตัวอย่างที่ 2: หน้าที่โหลดหลายข้อมูล

```jsx
"use client";

import { useState, useEffect } from "react";
import PageLoader from "@/components/PageLoader";

export default function DashboardPage() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function fetchAll() {
      try {
        // โหลดทุกอย่างพร้อมกัน
        const [ordersRes, productsRes, usersRes] = await Promise.all([
          fetch("/api/orders"),
          fetch("/api/products"),
          fetch("/api/users"),
        ]);

        const [ordersData, productsData, usersData] = await Promise.all([
          ordersRes.json(),
          productsRes.json(),
          usersRes.json(),
        ]);

        setOrders(ordersData);
        setProducts(productsData);
        setUsers(usersData);
      } catch (error) {
        console.error(error);
      } finally {
        setIsReady(true); // ✅ โหลดทุกอย่างเสร็จแล้ว
      }
    }

    fetchAll();
  }, []);

  return (
    <>
      <PageLoader isReady={isReady} message="กำลังโหลด Dashboard..." />

      <div className="container mx-auto p-6">
        {/* Dashboard content */}
      </div>
    </>
  );
}
```

---

### ตัวอย่างที่ 3: หน้าที่ใช้ Supabase

```jsx
"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import PageLoader from "@/components/PageLoader";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchOrders() {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error) {
        setOrders(data || []);
      }

      setLoading(false); // ✅ โหลดเสร็จ
    }

    fetchOrders();
  }, []);

  return (
    <>
      <PageLoader isReady={!loading} message="กำลังโหลดคำสั่งซื้อ..." />

      <div className="container mx-auto p-6">
        <h1>คำสั่งซื้อทั้งหมด</h1>
        {/* แสดงรายการ orders */}
      </div>
    </>
  );
}
```

---

### ตัวอย่างที่ 4: ปรับ Minimum Display Time

```jsx
// ถ้าต้องการให้ loading แสดงนานขึ้น (1.5 วินาที)
<PageLoader
  isReady={!loading}
  message="กำลังโหลด..."
  minDisplayTime={1500}
/>

// ถ้าต้องการให้ loading หายเร็วขึ้น (500ms)
<PageLoader
  isReady={!loading}
  message="กำลังโหลด..."
  minDisplayTime={500}
/>

// ค่าเริ่มต้น = 800ms (แนะนำ)
```

---

## 📋 API ของ PageLoader

```jsx
<PageLoader
  isReady={boolean}           // true = ข้อมูลพร้อม, หยุด loading
  message="string"            // ข้อความที่แสดง (default: "กำลังโหลดหน้า...")
  minDisplayTime={number}     // เวลาแสดง loading ขั้นต่ำ (ms, default: 800)
/>
```

---

## 🎯 Pattern แนะนำ

### ✅ ดี: รอจนกว่าข้อมูลโหลดเสร็จ
```jsx
const [loading, setLoading] = useState(true);

useEffect(() => {
  async function load() {
    await fetchData();
    setLoading(false); // ✅ เปลี่ยนเมื่อโหลดเสร็จ
  }
  load();
}, []);

return (
  <>
    <PageLoader isReady={!loading} />
    {/* content */}
  </>
);
```

### ❌ ไม่ดี: ไม่รอข้อมูล
```jsx
return (
  <>
    <PageLoader isReady={true} /> {/* ❌ จะหยุดทันที */}
    {/* content */}
  </>
);
```

---

## 🔄 เปรียบเทียบวิธีการ

### วิธีเก่า (Global Loading Context)
```jsx
// ใช้สำหรับ: การทำงานภายในหน้า เช่น บันทึก, ลบ
const { startLoading, stopLoading } = useLoading();

async function handleSave() {
  startLoading("กำลังบันทึก...");
  await save();
  stopLoading();
}
```

### วิธีใหม่ (PageLoader)
```jsx
// ใช้สำหรับ: โหลดข้อมูลตอนเริ่มต้นหน้า
const [loading, setLoading] = useState(true);

useEffect(() => {
  async function load() {
    await fetchData();
    setLoading(false);
  }
  load();
}, []);

return <PageLoader isReady={!loading} />;
```

**ใช้ทั้ง 2 แบบร่วมกัน** ตามสถานการณ์!

---

## 💡 เคล็ดลับ

1. **ใช้ Promise.all()** เมื่อโหลดหลายอย่างพร้อมกัน
```jsx
const [res1, res2, res3] = await Promise.all([
  fetch("/api/a"),
  fetch("/api/b"),
  fetch("/api/c")
]);
```

2. **จัดการ Error ให้ดี**
```jsx
try {
  await fetchData();
} catch (error) {
  console.error(error);
  // แสดง error message
} finally {
  setLoading(false); // ✅ ต้องหยุด loading ไม่ว่าจะสำเร็จหรือ error
}
```

3. **ใช้ useState แยกสำหรับแต่ละ section**
```jsx
const [productsLoading, setProductsLoading] = useState(true);
const [ordersLoading, setOrdersLoading] = useState(true);

// แสดง loading จนกว่าทั้ง 2 section พร้อม
const isReady = !productsLoading && !ordersLoading;

return <PageLoader isReady={isReady} />;
```

---

## 📁 ตำแหน่งไฟล์

```
src/
├── components/
│   ├── GlobalLoading.js      # Loading UI component
│   └── PageLoader.js         # 🆕 Page Loader (ไฟล์ใหม่)
├── contexts/
│   └── LoadingContext.js     # สำหรับ manual loading
```

---

## 🎬 สรุป

- ✅ ใช้ `PageLoader` สำหรับโหลดข้อมูลตอนเริ่มหน้า
- ✅ ใช้ `useLoading()` สำหรับ action ภายในหน้า (save, delete)
- ✅ ตั้ง `isReady={!loading}` เมื่อข้อมูลโหลดเสร็จ
- ✅ ใช้ `finally` เพื่อให้แน่ใจว่า loading หยุด
- ✅ ปรับ `minDisplayTime` ตามความต้องการ

**ตอนนี้ loading จะรอจนกว่าหน้าพร้อมจริงๆ แล้ว!** 🎯
