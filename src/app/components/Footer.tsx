import Icon from './Icon';
import { FOOTER_SERVICES } from '../data/MockData';
const Footer = () => (
    <footer id="contact" className="bg-gray-900 text-white py-16">
        <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-4 gap-8 mb-12">
                {/* Company Info */}
                <div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg">
                            <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
                            </svg>
                        </div>
                        <span className="text-xl font-bold">PetCom</span>
                    </div>
                    <p className="text-gray-400 leading-relaxed mb-6">
                        แพลตฟอร์มเทคโนโลยีขั้นสูง สำหรับสินค้าสัตว์เลี้ยงคุณภาพระดับโลก
                    </p>
                    <div className="flex space-x-4">
                        {['twitter', 'facebook', 'instagram'].map((social, index) => (
                            <div key={social} className="w-10 h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors duration-200 cursor-pointer">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z" />
                                </svg>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Quick Links */}
                <div>
                    <h3 className="text-lg font-semibold mb-6 text-blue-400">ลิงก์ด่วน</h3>
                    <div className="space-y-3 text-gray-400">
                        {['หน้าแรก', 'สุนัข', 'แมว', 'นก', 'ตะกร้าสินค้า'].map((link, index) => (
                            <div key={index} className="block hover:text-white transition-colors cursor-pointer">{link}</div>
                        ))}
                    </div>
                </div>

                {/* Contact Info */}
                <div>
                    <h3 className="text-lg font-semibold mb-6 text-blue-400">ติดต่อเรา</h3>
                    <div className="space-y-4 text-gray-400">
                        {[
                            { icon: 'phone', text: '02-123-4567' },
                            { icon: 'mail', text: 'info@petcom.com' },
                            { icon: 'location', text: '123 ถนนเทคโนโลยี กรุงเทพฯ 10400' }
                        ].map((contact, index) => (
                            <div key={index} className="flex items-center gap-3">
                                <Icon name={contact.icon} className="w-5 h-5 text-blue-400" />
                                {contact.text}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Special Services */}
                <div>
                    <h3 className="text-lg font-semibold mb-6 text-blue-400">บริการพิเศษ</h3>
                    <div className="space-y-3 text-gray-400">
                        {FOOTER_SERVICES.map((service, index) => (
                            <div key={index} className="flex items-center gap-2">
                                <Icon name="check" className="w-4 h-4 text-green-400" />
                                {service}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="border-t border-gray-800 pt-8">
                <div className="flex flex-col md:flex-row justify-between items-center text-gray-400">
                    <p>&copy; 2025 PetCom. All rights reserved.</p>
                    <div className="flex gap-6 mt-4 md:mt-0 text-sm">
                        {['นโยบายความเป็นส่วนตัว', 'เงื่อนไขการใช้งาน', 'คำถามที่พบบ่อย'].map((link, index) => (
                            <div key={index} className="hover:text-blue-400 transition-colors duration-200 cursor-pointer">{link}</div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    </footer>
);
export default Footer;