'use client'

import React from 'react'

interface Props {
    value: string
    onChange: (value: string) => void
}

const roles = [
    { label: 'ผู้ใช้งานทั่วไป', value: 'user' },
    { label: 'แอดมิน', value: 'admin' },
    { label: 'พนักงาน', value: 'staff' },
]

export default function SelectRole({ value, onChange }: Props) {
    return (
        <div>
            <label className="block font-semibold mb-1">สิทธิ์ผู้ใช้งาน</label>
            <select
                className="w-full border px-3 py-2 rounded"
                value={value}
                onChange={(e) => onChange(e.target.value)}
            >
                {roles.map((r) => (
                    <option key={r.value} value={r.value}>
                        {r.label}
                    </option>
                ))}
            </select>
        </div>
    )
}
