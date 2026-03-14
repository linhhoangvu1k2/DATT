'use client';

import { useEffect, useState, useMemo } from 'react';
import MainLayout from '@/components/MainLayout';
import dashboardService from '@/services/dashboard.service';
import { AlertTriangle, CalendarX, Send, Store, Filter, Calendar } from 'lucide-react';

export default function MissingReportsPage() {
    const [missingData, setMissingData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sendingId, setSendingId] = useState(null);

    // STATE CHO BỘ LỌC
    const [filterStoreId, setFilterStoreId] = useState('all');
    const [filterMonth, setFilterMonth] = useState('');

    useEffect(() => {
        const fetchDetailedMissing = async () => {
            try {
                const res = await dashboardService.getDetailedMissingReports();
                if (res.success) setMissingData(res.data);
            } catch (error) {
                console.error("Lỗi tải dữ liệu nợ đọng:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDetailedMissing();
    }, []);

    const formatDate = (dateStr) => {
        const [year, month, day] = dateStr.split('-');
        return `${day}/${month}/${year}`; // Hiện đủ cả năm cho rõ ràng
    };

    // LOGIC LỌC DỮ LIỆU
    const displayedData = useMemo(() => {
        return missingData.map(store => {
            // 1. Lọc theo cơ sở
            if (filterStoreId !== 'all' && store.store_id.toString() !== filterStoreId) {
                return null;
            }

            // 2. Lọc theo tháng (Tìm trong mảng ngày nợ, giữ lại những ngày thuộc tháng đang chọn)
            let filteredDates = store.missing_dates;
            if (filterMonth !== '') {
                filteredDates = store.missing_dates.filter(date => {
                    const dateMonth = (new Date(date).getMonth() + 1).toString();
                    return dateMonth === filterMonth;
                });
            }

            // Nếu sau khi lọc tháng mà cơ sở này không nợ ngày nào trong tháng đó -> Bỏ qua
            if (filteredDates.length === 0) return null;

            // Cập nhật lại số lượng và danh sách ngày nợ theo bộ lọc
            return {
                ...store,
                missing_count: filteredDates.length,
                missing_dates: filteredDates
            };
        }).filter(Boolean); // Lọc bỏ các giá trị null
    }, [missingData, filterStoreId, filterMonth]);

    const handleSendEmail = async (storeId, storeName, latestMissingDate) => {
        if (!confirm(`Bạn có chắc chắn muốn gửi Email cảnh báo tới cơ sở ${storeName}?`)) return;
        
        setSendingId(storeId);
        try {
            const response = await dashboardService.sendReminder({
                store_id: storeId,
                store_name: storeName,
                date: latestMissingDate 
            });
            if (response.success) alert(`✅ Đã gửi Email cảnh báo thành công tới ${storeName}!`);
        } catch (error) {
            alert('❌ Lỗi hệ thống: Không thể gửi Email lúc này.');
        } finally {
            setSendingId(null);
        }
    };

    return (
        <MainLayout>
            <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 flex items-center">
                        <AlertTriangle className="w-8 h-8 text-red-500 mr-3" />
                        Sổ Đen Nợ Đọng Báo Cáo
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Hệ thống đối soát toàn bộ lịch sử khai báo từ ngày bắt đầu hợp đồng.
                    </p>
                </div>
            </div>

            {/* THANH CÔNG CỤ LỌC DỮ LIỆU */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm gap-4">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <div className="flex items-center">
                        <Filter className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="mr-3 text-sm font-bold text-gray-700">Cơ sở:</span>
                        <select 
                            value={filterStoreId}
                            onChange={(e) => setFilterStoreId(e.target.value)}
                            className="cursor-pointer rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700 outline-none hover:border-blue-400 focus:border-blue-500"
                        >
                            <option value="all">-- Tất cả cơ sở vi phạm --</option>
                            {missingData.map(store => (
                                <option key={store.store_id} value={store.store_id}>{store.store_name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="mr-3 text-sm font-bold text-gray-700">Tháng:</span>
                        <select 
                            value={filterMonth}
                            onChange={(e) => setFilterMonth(e.target.value)}
                            className="cursor-pointer rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700 outline-none hover:border-blue-400 focus:border-blue-500"
                        >
                            <option value="">-- Toàn bộ thời gian --</option>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option key={m} value={m.toString()}>Tháng {m}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="text-sm font-medium text-gray-500 bg-gray-50 py-1.5 px-3 rounded-lg border border-gray-100">
                    Phát hiện <span className="text-red-600 font-extrabold text-lg mx-1">{displayedData.length}</span> cơ sở nợ đọng
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600"></div></div>
            ) : displayedData.length === 0 ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-10 text-center shadow-sm">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Store size={32} />
                    </div>
                    <h3 className="text-xl font-bold text-emerald-800 mb-2">Không có nợ đọng!</h3>
                    <p className="text-emerald-600 font-medium">Theo bộ lọc hiện tại, không có cơ sở nào vi phạm khai báo doanh thu.</p>
                </div>
            ) : (
                <div className="grid gap-6">
                    {displayedData.map((store) => (
                        <div key={store.store_id} className="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                            <div className="bg-red-50/50 px-6 py-4 border-b border-red-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div className="flex items-center">
                                    <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold mr-4">
                                        <Store size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900">{store.store_name}</h3>
                                        <p className="text-sm text-red-600 font-medium mt-0.5">Vi phạm tổng cộng {store.missing_count} ngày</p>
                                    </div>
                                </div>
                                
                                <button 
                                    onClick={() => handleSendEmail(store.store_id, store.store_name, store.missing_dates[0])}
                                    disabled={sendingId === store.store_id}
                                    className="flex items-center px-4 py-2 bg-white border border-red-200 text-red-600 text-sm font-semibold rounded-lg hover:bg-red-600 hover:text-white transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {sendingId === store.store_id ? (
                                        <span className="flex items-center"><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div> Đang gửi...</span>
                                    ) : (
                                        <><Send className="w-4 h-4 mr-2" /> Gửi Email Nhắc Nhở</>
                                    )}
                                </button>
                            </div>
                            
                            <div className="p-6">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center">
                                    <CalendarX className="w-4 h-4 mr-1" /> Chi tiết các ngày bỏ trống
                                </h4>
                                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto custom-scrollbar pr-2">
                                    {store.missing_dates.map((date) => (
                                        <span key={date} className="px-3 py-1.5 bg-gray-50 text-gray-700 font-medium text-sm rounded-md border border-gray-200 cursor-default hover:bg-red-50 hover:text-red-700 transition-colors">
                                            {formatDate(date)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </MainLayout>
    );
}