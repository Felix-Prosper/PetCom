'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuth } from '../../../components/AuthProvider'

export default function EditDeletePetForm() {
    const { user } = useAuth()
    const router = useRouter()
    const params = useParams()
    const [form, setForm] = useState<any>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!params?.id || !user) return
        fetch(`/api/pets?id=${params.id}`)
            .then(res => res.json())
            .then(data => {
                setForm(data.pet)
                setLoading(false)
            })
    }, [params?.id, user])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type, checked } = e.target
        setForm((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }))
    }

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault()
        const res = await fetch('/api/pets', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...form,
                weight_kg: parseFloat(form.weight_kg),
                allergies: form.allergies,
                behavior_tags: form.behavior_tags,
                medical_conditions: form.medical_conditions,
                owner_id: user.id
            })
        })
        if (res.ok) router.push('/page/PetList')
        else alert('เกิดข้อผิดพลาดในการอัปเดต')
    }

    const handleDelete = async () => {
        const confirmDelete = confirm(`ลบข้อมูลสัตว์เลี้ยง: ${form.name}?`)
        if (!confirmDelete) return
        const res = await fetch('/api/pets', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: form.id })
        })
        if (res.ok) router.push('/profile')
        else alert('ลบไม่สำเร็จ')
    }

    if (loading || !form) return <p>กำลังโหลด...</p>

    return (
        <form onSubmit={handleUpdate} className="space-y-4 max-w-xl mx-auto p-6">
            <h2 className="text-2xl font-bold">แก้ไขสัตว์เลี้ยง</h2>

            <input name="name" value={form.name} onChange={handleChange} className="w-full border px-3 py-2 rounded" required />
            <input name="species" value={form.species} onChange={handleChange} className="w-full border px-3 py-2 rounded" required />
            <input name="breed" value={form.breed} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <select name="gender" value={form.gender} onChange={handleChange} className="w-full border px-3 py-2 rounded">
                <option value="unknown">ไม่ระบุเพศ</option>
                <option value="male">ผู้</option>
                <option value="female">เมีย</option>
            </select>

            <input name="birthdate" type="date" value={form.birthdate} onChange={handleChange} className="w-full border px-3 py-2 rounded" />
            <input name="weight_kg" type="number" step="0.1" value={form.weight_kg} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <label className="flex items-center gap-2">
                <input type="checkbox" name="sterilized" checked={form.sterilized} onChange={handleChange} /> ทำหมันแล้ว
            </label>

            <input name="allergies" placeholder="อาหารที่แพ้" value={form.allergies?.join(', ')} onChange={e => handleChange({ ...e, target: { ...e.target, value: e.target.value.split(',').map(s => s.trim()) } })} className="w-full border px-3 py-2 rounded" />
            <input name="behavior_tags" placeholder="พฤติกรรม" value={form.behavior_tags?.join(', ')} onChange={e => handleChange({ ...e, target: { ...e.target, value: e.target.value.split(',').map(s => s.trim()) } })} className="w-full border px-3 py-2 rounded" />
            <input name="medical_conditions" placeholder="โรคประจำตัว" value={form.medical_conditions?.join(', ')} onChange={e => handleChange({ ...e, target: { ...e.target, value: e.target.value.split(',').map(s => s.trim()) } })} className="w-full border px-3 py-2 rounded" />

            <textarea name="notes" value={form.notes} onChange={handleChange} className="w-full border px-3 py-2 rounded" />

            <div className="flex gap-4">
                <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">บันทึกการแก้ไข</button>
                <button type="button" onClick={handleDelete} className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">ลบ</button>
            </div>
        </form>
    )
}