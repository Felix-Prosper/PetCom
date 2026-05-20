# 🐾 PetCom (Pet Shop AI)
> **Next-generation Pet Commerce Platform** powered by **Next.js**, **Supabase**, and **Gemini 2.0 Flash AI**.

Welcome to **PetCom** — a premium, modern, and highly interactive E-Commerce platform designed specifically for pet lovers. PetCom features a fully integrated **AI Voice Assistant ("พี่บอท")** that makes shopping, searching, and managing pet care a breeze using natural voice commands.

---

## ✨ Features

### 🎙️ 1. Gemini-Powered AI Voice Assistant ("พี่บอท")
An intelligent, context-aware, and responsive conversational assistant powered by **Gemini 2.0 Flash**.
* **Natural Voice Commands**: Speak naturally in Thai, and "พี่บอท" will understand your intent and guide you instantly.
* **Smart Voice Search**: Ask *"ค้นหาทรายแมวให้หน่อย"* or *"มีของเล่นสุนัขไหม"*, and the AI will extract the search query and redirect you directly to the filtered search results.
* **Intelligent Navigation**: Say *"ไปตะกร้าสินค้า"* or *"เปิดหมวดหมู่หมา"* to navigate the platform hands-free.
* **Contextual Pet Naming Generator**: Ask the AI to brainstorm names! For example, *"ตั้งชื่อลูกแมวตัวเมียแนวญี่ปุ่นน่ารักๆ ให้หน่อยสัก 5 ชื่อ"*, and Gemini will generate unique pet names with meanings and read them out loud using Web Speech Synthesis.

### 🌟 2. Premium & Modern UI/UX
* **Stunning Visuals**: Sleek layout with glassmorphic cards, smooth micro-animations, tailored dark gradients, and a live-looping cinematic background video.
* **Responsive Styling**: Crafted using Tailwind CSS and custom global animations, perfectly optimized for Desktop, Tablet, and Mobile devices.
* **Full-height Scrolling**: Fluid and natural scrolling physics to explore products, recommendations, and information smoothly.

### ⚡ 3. Robust Backend & Database Architecture
* **Supabase Integration**: Live data syncing for products, user profiles, carts, wishlists, and order histories.
* **Advanced Client-Side Filtering**: Live subcategory and price range filtering for quick and easy shopping.

---

## 🛠️ Tech Stack

* **Frontend**: Next.js 14+ (App Router), React, Tailwind CSS, Web Speech API (SpeechRecognition & SpeechSynthesis)
* **Backend & API**: Next.js Serverless Route Handlers
* **Database**: PostgreSQL (Supabase) with connection pooling (Supavisor)
* **AI Model**: Gemini 2.0 Flash (`gemini-2.0-flash-exp`)

---

## 🚀 Getting Started

### 1. Prerequisites
Make sure you have Node.js and Git installed.

### 2. Installation
Clone the repository and install the dependencies:
```bash
git clone https://github.com/Felix-Prosper/PetCom.git
cd PetCom
npm install
```

### 3. Environment Setup
Create a `.env.local` file in the root directory and configure your keys:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_gemini_api_key
```

### 4. Running Locally
Run the Next.js development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application.

---

## 📝 License
This project is open-source and available under the [MIT License](LICENSE).

---
*Created with ❤️ for pets and their humans.*
