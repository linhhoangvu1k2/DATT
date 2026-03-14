'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
// BƯỚC 1: Mình đã thêm icon Users vào đây
import { LayoutDashboard, Store, FileText, DollarSign, Receipt, LogOut, Search, Users } from 'lucide-react';
import authService from '@/services/auth.service';
import NotificationBell from './NotificationBell'; 

export default function MainLayout({ children }) {
    const pathname = usePathname();
    const router = useRouter();
    const [userRole, setUserRole] = useState(null);

    useEffect(() => {
        const token = Cookies.get('accessToken');
        const role = Cookies.get('userRole');
        if (!token) router.push('/login');
        else setUserRole(role);
    }, [router]);

    const menuItems = [
        { name: 'Tổng quan', path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'franchisee', 'accountant'] },
        { name: 'Cửa hàng', path: '/stores', icon: Store, roles: ['admin'] },
        { name: 'Hợp đồng', path: '/contracts', icon: FileText, roles: ['admin', 'franchisee'] }, 
        { name: 'Doanh thu', path: '/revenues', icon: DollarSign, roles: ['admin', 'franchisee', 'accountant'] },
        { name: 'Hóa đơn', path: '/invoices', icon: Receipt, roles: ['admin', 'franchisee', 'accountant'] },
        // BƯỚC 2: Mình đã thêm dòng Tài khoản này vào, chỉ admin mới thấy
        { name: 'Tài khoản', path: '/users', icon: Users, roles: ['admin'] }, 
    ];

    const filteredMenu = menuItems.filter(item => item.roles?.includes(userRole));

    if (!userRole) return null;

    return (
        <div className="flex h-screen bg-[#F8FAFC]"> 
            {/* Sidebar hiện đại */}
            <aside className="w-64 flex-col bg-white shadow-[4px_0_24px_rgba(0,0,0,0.02)] flex z-20">
                <div className="flex h-20 items-center px-6">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                            <Store className="h-6 w-6 text-white" />
                        </div>
                        <h2 className="text-xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-blue-700 to-indigo-700">
                            FranchisePro
                        </h2>
                    </div>
                </div>

                <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Menu Quản Lý
                </div>

                <nav className="flex-1 space-y-1.5 px-3 py-2 overflow-y-auto custom-scrollbar">
                    {filteredMenu.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname.startsWith(item.path);
                        return (
                            <Link
                                key={item.path}
                                href={item.path}
                                className={`group flex items-center rounded-xl px-3 py-3 transition-all duration-200 ${
                                    isActive 
                                    ? 'bg-blue-50 text-blue-700 font-semibold shadow-sm ring-1 ring-blue-100' 
                                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                                }`}
                            >
                                <Icon className={`mr-3 h-5 w-5 transition-transform duration-200 ${isActive ? 'text-blue-600 scale-110' : 'text-gray-400 group-hover:text-gray-600'}`} />
                                {item.name}
                                {isActive && <div className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600"></div>}
                            </Link>
                        );
                    })}
                </nav>
                
                {/* User Profile & Logout Bottom */}
                <div className="p-4 m-3 mt-auto rounded-2xl bg-gray-50 border border-gray-100">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="h-10 w-10 rounded-full bg-blue-100 border-2 border-white shadow-sm flex items-center justify-center text-blue-700 font-bold">
                            {userRole.charAt(0).toUpperCase()}
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-sm font-bold text-gray-900 truncate">Tài khoản</p>
                            <p className="text-xs text-gray-500 capitalize truncate">{userRole}</p>
                        </div>
                    </div>
                    <button 
                        onClick={() => authService.logout()}
                        className="flex w-full items-center justify-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-red-600 border border-gray-200 hover:bg-red-50 hover:border-red-100 transition-colors"
                    >
                        <LogOut className="mr-2 h-4 w-4" /> Đăng xuất
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex flex-1 flex-col overflow-hidden relative">
                {/* Header Glassmorphism */}
                <header className="sticky top-0 z-10 flex h-20 items-center justify-between bg-white/70 backdrop-blur-lg px-8 border-b border-gray-200/50">
                    <div className="flex items-center bg-gray-100/50 rounded-full px-4 py-2 w-96 border border-transparent focus-within:border-blue-200 focus-within:bg-white transition-all">
                        <Search className="h-4 w-4 text-gray-400 mr-2" />
                        <input 
                            type="text" 
                            placeholder="Tìm kiếm nhanh cửa hàng, hóa đơn..." 
                            className="bg-transparent border-none outline-none w-full text-sm text-gray-700 placeholder-gray-400"
                        />
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <NotificationBell />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8">
                    <div className="mx-auto max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}