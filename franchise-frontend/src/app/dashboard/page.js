'use client';

import { useEffect, useState } from 'react';
import Cookies from 'js-cookie';
import MainLayout from '@/components/MainLayout';
import dashboardService from '@/services/dashboard.service';
import { formatCurrency } from '@/utils/format';
import { DollarSign, Percent, Store, TrendingUp, AlertCircle, MapPin, BellRing, CheckCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import Link from 'next/link'; // ĐÃ THÊM THƯ VIỆN LINK Ở ĐÂY

export default function DashboardPage() {
    const [summary, setSummary] = useState({ total_revenue: 0, total_fee: 0, active_stores_count: 0 });
    const [topStores, setTopStores] = useState([]);

    // STATE MỚI: Chứa dữ liệu truy quét cửa hàng vi phạm
    const [missingData, setMissingData] = useState({ target_date: '', missing_count: 0, stores: [] });

    const [loading, setLoading] = useState(true);
    const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
    const [userRole, setUserRole] = useState('');

    useEffect(() => {
        const role = Cookies.get('userRole') || '';
        setUserRole(role);

        const fetchDashboardData = async () => {
            setLoading(true);
            try {
                // Tạo danh sách các API cần gọi đồng thời
                const promises = [
                    dashboardService.getSummary(selectedMonth),
                    dashboardService.getTopStores(selectedMonth)
                ];

                // Nếu là Admin hoặc Kế toán thì gọi thêm API truy quét (Bảo mật theo Role)
                if (role === 'admin' || role === 'accountant') {
                    promises.push(dashboardService.getMissingReports());
                }

                const results = await Promise.all(promises);

                if (results[0].success) setSummary(results[0].data);
                if (results[1].success) setTopStores(results[1].data);

                // Hứng dữ liệu truy quét (Nằm ở vị trí thứ 3 trong mảng promises)
                if ((role === 'admin' || role === 'accountant') && results[2]?.success) {
                    setMissingData(results[2].data);
                }

            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        fetchDashboardData();
    }, [selectedMonth]);

    const colors = ['#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF'];

    // UI Helper: Format ngày (YYYY-MM-DD -> DD/MM/YYYY)
    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const [year, month, day] = dateStr.split('-');
        return `${day}/${month}/${year}`;
    };

    // Hàm xử lý bấm nút Chuông nhắc nhở
    const handleRemind = async (storeId, storeName, targetDate) => {
        try {
            const response = await dashboardService.sendReminder({
                store_id: storeId,
                store_name: storeName,
                date: targetDate
            });
            if (response.success) {
                alert(`✅ ${response.message}`);
            }
        } catch (error) {
            alert('Lỗi khi gửi thông báo: ' + (error.response?.data?.message || 'Server error'));
        }
    };

    return (
        <MainLayout>
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                        {userRole === 'admin' ? 'Tổng quan hệ thống' : 'Hiệu suất kinh doanh của bạn'}
                    </h1>
                    <p className="mt-2 text-sm text-gray-500 flex items-center">
                        <TrendingUp className="w-4 h-4 mr-1 text-green-500" /> Báo cáo cập nhật theo thời gian thực
                    </p>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1 flex items-center">
                    <span className="text-sm text-gray-500 px-3 font-medium">Kỳ báo cáo:</span>
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="rounded-lg bg-gray-50 px-3 py-1.5 text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    />
                </div>
            </div>

            {loading ? (
                <div className="flex h-64 items-center justify-center">
                    <div className="relative h-12 w-12">
                        <div className="absolute inset-0 rounded-full border-4 border-gray-100"></div>
                        <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                    </div>
                </div>
            ) : (
                <>
                    {/* THỐNG KÊ TỔNG QUAN */}
                    <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                        <div className="group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300">
                            <div className="relative">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                                        <DollarSign size={24} />
                                    </div>
                                    <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Tổng Doanh Thu</p>
                                </div>
                                <h3 className="text-3xl font-extrabold text-gray-900">{formatCurrency(summary.total_revenue)}</h3>
                            </div>
                        </div>

                        <div className="group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300">
                            <div className="relative">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                                        <Percent size={24} />
                                    </div>
                                    <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                                        {userRole === 'admin' ? 'Phí Nhượng Quyền Thu Được' : 'Phí Phải Nộp'}
                                    </p>
                                </div>
                                <h3 className="text-3xl font-extrabold text-gray-900">{formatCurrency(summary.total_fee)}</h3>
                            </div>
                        </div>

                        <div className="group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300">
                            <div className="relative">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                                        <Store size={24} />
                                    </div>
                                    <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                                        {userRole === 'admin' ? 'Cơ Sở Hoạt Động' : 'Cơ Sở Của Bạn'}
                                    </p>
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-3xl font-extrabold text-gray-900">{summary.active_stores_count}</h3>
                                    <span className="text-sm font-medium text-gray-500">cửa hàng có dữ liệu</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* BIỂU ĐỒ DOANH THU */}
                        <div className={`${(userRole === 'admin' || userRole === 'accountant') ? 'lg:col-span-2' : 'lg:col-span-3'} rounded-2xl bg-white p-8 shadow-sm border border-gray-100 transition-all duration-500`}>
                            <div className="mb-6 flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">
                                        {userRole === 'admin' ? 'Top Cửa Hàng Doanh Thu Cao Nhất' : 'Doanh thu các cơ sở của bạn'}
                                    </h3>
                                    <p className="text-sm text-gray-500">Biểu đồ so sánh hiệu suất kinh doanh</p>
                                </div>
                            </div>

                            {topStores.length > 0 ? (
                                <div className="h-[350px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={topStores} margin={{ top: 20, right: 0, left: 0, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                                            <XAxis dataKey="store_name" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }} dy={10} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} tickFormatter={(value) => `${value / 1000000}M`} dx={-10} />
                                            <Tooltip cursor={{ fill: '#F9FAFB' }} contentStyle={{ borderRadius: '12px', border: 'none', zIndex: 100, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }} formatter={(value) => [formatCurrency(value), 'Doanh thu']} />
                                            <Bar dataKey="total_revenue" radius={[6, 6, 0, 0]} barSize={45}>
                                                {topStores.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-[350px] text-gray-400">
                                    <Store className="h-12 w-12 mb-3 opacity-20" />
                                    <p>Chưa có dữ liệu doanh thu trong kỳ này.</p>
                                </div>
                            )}
                        </div>

                        {/* MODULE TRUY QUÉT CỬA HÀNG VI PHẠM */}
                        {(userRole === 'admin' || userRole === 'accountant') && (
                            <div className="lg:col-span-1 rounded-2xl bg-white p-6 shadow-sm border border-red-100 flex flex-col h-full">
                                <div className="mb-5 flex items-start gap-3">
                                    <div className="p-2 bg-red-100 text-red-600 rounded-lg">
                                        <AlertCircle size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900">Cảnh báo vi phạm</h3>
                                        <p className="text-xs text-red-600 font-medium mt-0.5">
                                            Chưa báo cáo ngày: {formatDate(missingData.target_date)}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                                    {missingData.missing_count === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full text-emerald-500 bg-emerald-50/50 rounded-xl border border-emerald-100 py-10">
                                            <CheckCircle className="h-10 w-10 mb-2 opacity-80" />
                                            <p className="text-sm font-semibold">Tuyệt vời!</p>
                                            <p className="text-xs text-emerald-600 mt-1">100% cơ sở đã nộp báo cáo.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="text-sm font-semibold text-gray-700 mb-3 border-b border-gray-100 pb-2">
                                                Phát hiện <span className="text-red-600 font-bold">{missingData.missing_count}</span> cơ sở lười biếng
                                            </div>
                                            {missingData.stores.map((store) => (
                                                <div key={store.store_id} className="p-3 bg-gray-50 hover:bg-red-50 transition-colors rounded-xl border border-gray-100 hover:border-red-200 group">
                                                    <div className="flex justify-between items-start">
                                                        <h4 className="font-bold text-gray-800 text-sm group-hover:text-red-700">{store.store_name}</h4>
                                                        <button
                                                            title="Gửi Email & Thông báo"
                                                            onClick={() => handleRemind(store.store_id, store.store_name, missingData.target_date)}
                                                            className="text-gray-400 hover:text-red-600 hover:bg-red-100 p-1.5 rounded-md transition-all active:scale-95"
                                                        >
                                                            <BellRing size={16} />
                                                        </button>
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1.5 flex items-center">
                                                        <MapPin size={12} className="mr-1 opacity-70" />
                                                        <span className="truncate">{store.address}</span>
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                
                                {/* ĐÃ GẮN NÚT VÀO SỔ ĐEN TRUY QUÉT Ở ĐÂY */}
                                <div className="mt-4 pt-4 border-t border-gray-100">
                                    <Link 
                                        href="/missing-reports"
                                        className="flex w-full items-center justify-center rounded-xl bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100 hover:border-red-600"
                                    >
                                        Vào Trang Sổ Đen Truy Quét
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </MainLayout>
    );
}