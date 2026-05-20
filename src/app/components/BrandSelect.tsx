// File: components/BrandSelect.tsx
'use client'

import { useEffect, useState } from 'react'

interface Brand {
    id: string
    name: string
    active: boolean
}

interface Props {
    value: string
    onChange: (value: string) => void
    disabled?: boolean
}

export default function BrandSelect({ value, onChange, disabled }: Props) {
    const [brands, setBrands] = useState<Brand[]>([])

    useEffect(() => {
        fetch('/api/brands')
            .then(res => res.json())
            .then(data => {
                setBrands((data.brands || []).filter((b: Brand) => b.active))
            })
    }, [])

    return (
        <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full border px-3 py-2 rounded"
            required
            disabled={disabled}
        >
            <option value="">เลือกแบรนด์</option>
            {brands.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
            ))}
        </select>
    )
}