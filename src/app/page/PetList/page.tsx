'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '../../components/AuthProvider'

interface Pet {
    id: string
    name: string
    species: string
    breed?: string
    gender?: string
    weight_kg?: number
    birthdate?: string
    medical_conditions?: string[]
}

export default function PetList() {
    const { user, loading } = useAuth()
    const router = useRouter()
    const [pets, setPets] = useState<Pet[]>([])
    const [fetching, setFetching] = useState(true)

    useEffect(() => {
        if (!user) return
        fetch(`/api/pets?owner_id=${user.id}`)
            .then(res => res.json())
            .then(data => {
                setPets(data.pets || [])
                setFetching(false)
            })
    }, [user])

    if (loading) return <p>กำลังตรวจสอบสถานะผู้ใช้...</p>
    if (!user) return <p>กรุณาเข้าสู่ระบบ</p>
    if (fetching) return <p>กำลังโหลด...</p>

    return (
        <div className="max-w-3xl mx-auto space-y-4 p-4">
            <h2 className="text-2xl font-bold">สัตว์เลี้ยงของคุณ</h2>
            {pets.map(pet => (
                <div key={pet.id} className="border rounded p-4 shadow space-y-2">
                    <div className="font-semibold text-lg">{pet.name}</div>
                    <div className="text-sm text-gray-600">{pet.species} {pet.breed ? `(${pet.breed})` : ''}</div>
                    <div className="text-sm">เพศ: {pet.gender || 'ไม่ระบุ'} / น้ำหนัก: {pet.weight_kg || '-'} kg</div>
                    <div className="text-sm">วันเกิด: {pet.birthdate || '-'}</div>
                    <div className="text-sm text-red-500">
                        โรคประจำตัว: {pet.medical_conditions?.join(', ') || '-'}
                    </div>
                    <div className="flex gap-2 pt-2">
                        <button
                            onClick={() => router.push(`/page/EditPet/${pet.id}`)}
                            className="px-3 py-1 bg-yellow-500 text-white rounded"
                        >
                            แก้ไข
                        </button>
                        <button
                            onClick={() => handleDelete(pet.id, pet.name)}
                            className="px-3 py-1 bg-red-600 text-white rounded"
                        >
                            ลบ
                        </button>
                    </div>
                </div>
            ))}
        </div>
    )

    async function handleDelete(id: string, name: string) {
        const confirmDelete = confirm(`คุณแน่ใจว่าต้องการลบ "${name}" ใช่หรือไม่?`)
        if (!confirmDelete) return

        const res = await fetch('/api/pets', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        })

        if (res.ok) {
            setPets(pets.filter(p => p.id !== id))
        } else {
            const err = await res.json()
            alert('ลบไม่สำเร็จ: ' + err.error)
        }
    }
}