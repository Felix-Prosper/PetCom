// src/app/cart/components/CartItem.tsx
"use client";

import Image from "next/image";
import { Minus, Plus, XCircle } from "lucide-react";
import { useCart } from "../../contexts/CartContext";

export default function CartItem({ item }) {
  const { updateItem, removeItem } = useCart();

  const decrease = () => {
    if (item.quantity > 1) {
      updateItem(item.id, item.size, item.quantity - 1);
    }
  };

  const increase = () => {
    updateItem(item.id, item.size, item.quantity + 1);
  };

  return (
    <div className="flex items-center justify-between p-4">
      <div className="flex gap-4">
        <Image
          src={item.image_url || "/placeholder-product.jpg"}
          alt={item.name}
          width={64}
          height={64}
          className="rounded-lg object-cover"
        />
        <div>
          <p className="font-medium text-gray-900">{item.name}</p>
          <p className="text-sm text-gray-500">
            ฿{item.price.toLocaleString()} × {item.quantity}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={decrease}
          className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="px-2">{item.quantity}</span>
        <button
          onClick={increase}
          className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          onClick={() => removeItem(item.id, item.size)}
          className="ml-2 text-red-600 hover:text-red-800"
        >
          <XCircle className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
