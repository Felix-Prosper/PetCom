const SLIDES_DATA = [
    {
        title: "โปรโมชั่นพิเศษ",
        subtitle: "สัตว์เลี้ยงของคุณเรียกหา!",
        description: "ซื้อ Royal Canin ครบ 1,500฿ รับส่วนลด 200฿ สำหรับของเล่นและอุปกรณ์",
        buttonText: "ช้อปเลย",
        bgColor: "from-blue-600 to-indigo-700",
        image: "🐕🦴",
        isEmoji: true
    },
    {
        title: "ข้อเสนอสุดคุ้ม",
        subtitle: "อาหารแมวคุณภาพพรีเมี่ยม",
        description: "ซื้อ Whiskas 2 ถุง รับฟรี! ของเล่นแมว มูลค่า 299฿",
        buttonText: "ดูเลย",
        bgColor: "from-purple-600 to-pink-600",
        image: "🐱✨",
        isEmoji: true
    },
    {
        title: "ลดราคาสุดพิเศษ",
        subtitle: "อาหารสุนัขทุกแบรนด์",
        description: "ลดสูงสุด 40% อาหารสุนัขจากแบรนด์ชั้นนำ วันนี้ - วันอาทิตย์",
        buttonText: "ซื้อตั้งแต่วันนี้",
        bgColor: "from-green-600 to-emerald-600",
        image: "🍖🥩",
        isEmoji: true
    }
];

const CATEGORIES_DATA = [
    { name: 'สุนัข', image: '🐕‍🦺', bgGradient: 'from-amber-400 via-orange-500 to-red-500', shadowColor: 'shadow-orange-300', description: 'อาหารสุนัข' },
    { name: 'แมว', image: '🐱', bgGradient: 'from-purple-400 via-pink-500 to-rose-500', shadowColor: 'shadow-purple-300', description: 'อาหารแมว' },
    { name: 'นก', image: '🦜', bgGradient: 'from-green-400 via-emerald-500 to-teal-500', shadowColor: 'shadow-green-300', description: 'อาหารนก' },
    { name: 'แฮมสเตอร์', image: '🐹', bgGradient: 'from-yellow-400 via-amber-500 to-orange-500', shadowColor: 'shadow-yellow-300', description: 'อาหารแฮมสเตอร์' },
    { name: 'ปลา', image: '🐠', bgGradient: 'from-cyan-400 via-blue-500 to-indigo-500', shadowColor: 'shadow-blue-300', description: 'อาหารปลา' }
];

const PRODUCTS_DATA = [
    { id: 'royal-canin-adult', icon: '🍖', name: 'Royal Canin Adult Dog Food', price: 1250, rating: 5, originalPrice: 1450, reviews: 234, badge: 'ขายดี #1' },
    { id: 'whiskas-tuna-adult', icon: '🐟', name: 'Whiskas Salmon Cat Food', price: 890, rating: 5, originalPrice: null, reviews: 189, badge: 'แนะนำ' },
    { id: 'versele-laga-prestige-canary', icon: '🌾', name: 'Premium Bird Seeds Mix', price: 450, rating: 4, originalPrice: 520, reviews: 97, badge: 'ลดราคา' },
    { id: 'natural-dog-treats', icon: '🦴', name: 'Natural Dog Treats', price: 320, rating: 5, originalPrice: null, reviews: 156, badge: 'ใหม่' },
    { id: 'cat-wet-food', icon: '🥫', name: 'Premium Cat Wet Food', price: 180, rating: 4, originalPrice: 220, reviews: 87, badge: 'ลดราคา' },
    { id: 'fish-food-premium', icon: '🐟', name: 'Aquarium Fish Food', price: 250, rating: 4, originalPrice: null, reviews: 45, badge: 'ใหม่' }
];

const BRANDS_DATA = ['Royal Canin', 'Whiskas', 'Pedigree', 'Hill\'s', 'Purina', 'IAMS'];
const PETS_DATA = [
    { icon: '🐕‍🦺', name: 'สุนัข', color: 'text-amber-600' },
    { icon: '🐱', name: 'แมว', color: 'text-purple-600' },
    { icon: '🦜', name: 'นก', color: 'text-green-600' },
    { icon: '🐹', name: 'แฮมสเตอร์', color: 'text-orange-600' },
    { icon: '🐠', name: 'ปลา', color: 'text-blue-600' }
];

const SERVICES_DATA = [
    { icon: '🚚', text: 'จัดส่งฟรี', desc: 'ทั่วประเทศ' },
    { icon: '💡', text: 'คำปรึกษาผู้เชี่ยวชาญ', desc: '24/7' },
    { icon: '🔄', text: 'เปลี่ยน-คืนสินค้า', desc: '30 วัน' },
    { icon: '💳', text: 'ผ่อนชำระ 0%', desc: 'ได้ทุกบัตร' },
    { icon: '🎁', text: 'สะสมแต้ม', desc: 'แลกของรางวัล' }
];

const FOOTER_SERVICES = [
    'จัดส่งฟรีเมื่อซื้อครบ 999฿',
    'คำแนะนำจากผู้เชี่ยวชาญ',
    'รับประกันความพึงพอใจ 100%',
    'ระบบติดตาม Real-time'
];
export {
    SLIDES_DATA,
    CATEGORIES_DATA,
    PRODUCTS_DATA,
    BRANDS_DATA,
    PETS_DATA,
    SERVICES_DATA,
    FOOTER_SERVICES
};