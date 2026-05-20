'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '../../components/AuthProvider'

export default function AddPetForm() {
    const router = useRouter()
    const { user } = useAuth()
    const [form, setForm] = useState({
        name: '',
        species: '',
        breed: '',
        gender: 'unknown',
        birthdate: '',
        weight_kg: '',
        sterilized: false,
        allergies: '',
        behavior_tags: '',
        medical_conditions: '',
        notes: ''
    })

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type, checked } = e.target
        setForm(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const res = await fetch('/api/pets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...form,
                weight_kg: parseFloat(form.weight_kg),
                allergies: form.allergies.split(',').map(s => s.trim()),
                behavior_tags: form.behavior_tags.split(',').map(s => s.trim()),
                medical_conditions: form.medical_conditions.split(',').map(s => s.trim()),
                owner_id: user?.id
            })
        })

        if (res.ok) {
            router.refresh()
            router.push('/page/PetList')
        } else {
            const err = await res.json()
            alert('เกิดข้อผิดพลาด: ' + err.error)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4 max-w-xl mx-auto p-6">
            <h2 className="text-2xl font-bold">เพิ่มข้อมูลสัตว์เลี้ยง</h2>

            <input name="name" placeholder="ชื่อสัตว์เลี้ยง" required value={form.name} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="species" placeholder="ชนิด (dog, cat, ...)" required value={form.species} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="breed" placeholder="สายพันธุ์" value={form.breed} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <select name="gender" value={form.gender} onChange={handleChange} className="w-full border px-3 py-2 rounded">
                <option value="unknown">ไม่ระบุเพศ</option>
                <option value="male">ผู้</option>
                <option value="female">เมีย</option>
            </select>

            <input name="birthdate" type="date" value={form.birthdate} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="weight_kg" type="number" step="0.1" placeholder="น้ำหนัก (kg)" value={form.weight_kg} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <label className="flex items-center gap-2">
                <input type="checkbox" name="sterilized" checked={form.sterilized} onChange={handleChange} /> ทำหมันแล้ว
            </label>

            <input name="allergies" placeholder="อาหารที่แพ้ (คั่นด้วย ,)" value={form.allergies} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="behavior_tags" placeholder="พฤติกรรม (คั่นด้วย ,)" value={form.behavior_tags} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="medical_conditions" placeholder="โรคประจำตัว (คั่นด้วย ,)" value={form.medical_conditions} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <textarea name="notes" placeholder="บันทึกเพิ่มเติม" value={form.notes} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                บันทึกสัตว์เลี้ยง
            </button>
        </form>
    )
}
