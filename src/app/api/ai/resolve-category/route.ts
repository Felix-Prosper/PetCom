import { NextResponse } from 'next/server'

export async function POST(req: Request) {
    const { input } = await req.json()

    const systemPrompt = `
จงแปลงคำที่ได้รับให้กลายเป็นหมวดหมู่สัตว์ เช่น
- ถ้าคำคือ "หมา", "dog", "น้องหมา", "ไซบีเรียน" ให้ตอบว่า "สุนัข"
- ถ้าคำคือ "แมว", "เปอร์เซีย", "cat", "เมนคูน" ให้ตอบว่า "แมว"
- ห้ามตอบคำอธิบายใดๆ ให้ตอบแค่หมวดเดียว เช่น "สุนัข"
คำ: ${input}
  `.trim()

    const res = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: 'llama3',
            prompt: systemPrompt,
            stream: false,
        }),
    })

    const data = await res.json()
    const raw = data.response.trim()

    return NextResponse.json({ category: raw })
}
