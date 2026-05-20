// components/CategorySelect.tsx
'use client'

import { useEffect, useState } from 'react'

interface Category {
    id: string
    name: string
}

export default function CategorySelect({
    value,
    onChange
}: {
    value: string
    onChange: (value: string) => void
}) {
    const [categories, setCategories] = useState<Category[]>([])

    useEffect(() => {
        fetch('/api/categories')
            .then(res => res.json())
            .then(data => {
                setCategories(data.categories || [])
            })
    }, [])

    return (
        <select
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-full border px-3 py-2 rounded"
            required
        >
            <option value="">-- เลือกหมวดหมู่สินค้า --</option>
            {categories.map(c => (
                <option key={c.id} value={c.id}>
                    {c.name}
                </option>
            ))}
        </select>
    )
}
