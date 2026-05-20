import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function DELETE(req: Request) {
    const cookieStore = cookies();

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                get: (key) => cookieStore.get(key)?.value,
            },
        }
    );

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const { itemId } = await req.json();
    console.log('🗑️ ลบโดย USER ID:', user.id, 'Product ID:', itemId);

    // แก้ไขให้ตรงกับ CartContext - ใช้ product_id แทน id
    const { error } = await supabase
        .from('cart')  // ตรวจสอบชื่อ table ด้วย
        .delete()
        .eq('product_id', itemId)  // เปลี่ยนจาก 'id' เป็น 'product_id'
        .eq('user_id', user.id);

    if (error) {
        console.error('❌ Database error:', error);
        return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    }

    return new Response(JSON.stringify({ success: true }), { status: 200 });
}