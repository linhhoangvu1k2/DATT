'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation'; // THÊM BỘ ĐỊNH TUYẾN
import Cookies from 'js-cookie'; // THÊM LẤY COOKIE
import { Bell, CheckCircle2 } from 'lucide-react';
import axiosClient from '@/services/axiosClient';

export default function NotificationBell() {
    const [notifications, setNotifications] = useState([]);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const router = useRouter(); // KHỞI TẠO ROUTER

    // Lấy thông báo từ DB
    const fetchNotifications = async () => {
        try {
            const response = await axiosClient.get('/dashboard/notifications');
            if (response.success) {
                setNotifications(response.data);
            }
        } catch (error) {
            console.error('Lỗi tải thông báo', error);
        }
    };

    // Tự động load khi mở web & Làm mới mỗi 15 giây
    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(() => {
            fetchNotifications();
        }, 15000); 
        return () => clearInterval(interval);
    }, []);

    // Đóng dropdown khi click ra ngoài
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // XỬ LÝ SỰ KIỆN KHI BẤM VÀO THÔNG BÁO (NÂNG CẤP)
    const handleRead = async (id, isRead) => {
        // 1. Nếu chưa đọc thì gọi API đánh dấu đã đọc
        if (!isRead) {
            try {
                await axiosClient.put(`/dashboard/notifications/${id}/read`);
                setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
            } catch (error) {}
        }

        // 2. Đóng luôn cái menu dropdown lại cho gọn
        setIsOpen(false);

        // 3. ĐIỀU HƯỚNG THÔNG MINH THEO ROLE
        const role = Cookies.get('userRole');
        if (role === 'admin' || role === 'accountant') {
            router.push('/missing-reports'); // Admin thì đi xem Sổ Đen
        } else {
            router.push('/revenues'); // Franchisee thì bị đẩy ra chỗ đóng tiền/báo cáo
        }
    };

    // Đếm số lượng chưa đọc
    const unreadCount = notifications.filter(n => !n.is_read).length;

    return (
        <div className="relative" ref={dropdownRef}>
            {/* NÚT CHUÔNG */}
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="relative rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            >
                <Bell className="h-6 w-6" />
                {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-red-500 ring-2 ring-white"></span>
                )}
            </button>

            {/* BẢNG DROPDOWN THÔNG BÁO */}
            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white shadow-2xl ring-1 ring-black ring-opacity-5 z-50 overflow-hidden animate-in slide-in-from-top-2">
                    <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                        <span className="text-sm font-bold text-gray-900">Thông báo của bạn</span>
                        <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{unreadCount} mới</span>
                    </div>
                    
                    <div className="max-h-80 overflow-y-auto custom-scrollbar">
                        {notifications.length === 0 ? (
                            <div className="p-6 text-center text-sm text-gray-500">
                                <Bell className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                Chưa có thông báo nào.
                            </div>
                        ) : (
                            notifications.map((notif) => (
                                <div 
                                    key={notif.id} 
                                    onClick={() => handleRead(notif.id, notif.is_read)}
                                    className={`p-4 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors ${!notif.is_read ? 'bg-blue-50/30' : ''}`}
                                >
                                    <div className="flex justify-between items-start mb-1">
                                        <h4 className={`text-sm ${!notif.is_read ? 'font-bold text-gray-900' : 'font-medium text-gray-600'}`}>
                                            {notif.title}
                                        </h4>
                                        {!notif.is_read && <span className="h-2 w-2 rounded-full bg-blue-600 mt-1.5"></span>}
                                    </div>
                                    <p className={`text-xs ${!notif.is_read ? 'text-gray-700' : 'text-gray-500'}`}>{notif.message}</p>
                                    <p className="text-[10px] text-gray-400 mt-2 font-medium">
                                        {new Date(notif.created_at).toLocaleString('vi-VN')}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}