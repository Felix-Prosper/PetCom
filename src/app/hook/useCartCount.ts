'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/app/components/AuthProvider';
export const useCartCount = () => {
    const { user } = useAuth();
    const [count, setCount] = useState(0);

    useEffect(() => {
        const fetchCartCount = async () => {
            if (!user) {
                // fallback: count from localStorage
                const local = localStorage.getItem('petcom-cart');
                const localCart = local ? JSON.parse(local) : [];
                setCount(localCart.length);
                return;
            }

            const { data, error } = await supabase
                .from('cart')
                .select('id', { count: 'exact', head: true })
                .eq('user_id', user.id);

            if (!error) setCount(data?.length ?? 0);
        };

        fetchCartCount();
    }, [user]);

    return count;
};