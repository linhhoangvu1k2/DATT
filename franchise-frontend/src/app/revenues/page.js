'use client';

import { useState, useEffect, useMemo } from 'react';
import Cookies from 'js-cookie';
import MainLayout from '@/components/MainLayout';
import revenueService from '@/services/revenue.service';
import storeService from '@/services/store.service';
import { formatCurrency } from '@/utils/format';
import { Plus, Upload, Calendar, FileSpreadsheet, DollarSign, Edit, CheckCircle, Download, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

export default function RevenuesPage() {
    const [revenues, setRevenues] = useState([]);
    const [myStores, setMyStores] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [userRole, setUserRole] = useState('');
    
    // STATE: Bộ lọc
    const [filterStoreId, setFilterStoreId] = useState('all');
    const [filterMonth, setFilterMonth] = useState((new Date().getMonth() + 1).toString());
    
    // STATE: Phân trang
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;
    
    // Modal states
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState(null);
    
    const todayStr = new Date().toISOString().split('T')[0];

    const [formData, setFormData] = useState({
        store_id: '',
        report_date: todayStr,
        gross_amount: '',
        discount_amount: '0',
        note: ''
    });

    const [excelFile, setExcelFile] = useState(null);
    const [importResult, setImportResult] = useState(null);

    useEffect(() => {
        const role = Cookies.get('userRole') || '';
        setUserRole(role);
        fetchRevenues();

        if (role === 'franchisee') {
            loadMyStores();
        }
    }, []);

    const fetchRevenues = async () => {
        setIsLoading(true);
        try {
            const response = await revenueService.getAllRevenues();
            if (response.success) setRevenues(response.data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const loadMyStores = async () => {
        try {
            const response = await storeService.getAllStores();
            if (response.success) {
                setMyStores(response.data);
                if (response.data.length > 0) {
                    const firstActiveStore = response.data.find(s => s.has_active_contract);
                    setFormData(prev => ({ 
                        ...prev, 
                        store_id: firstActiveStore ? firstActiveStore.id : '' 
                    }));
                }
            }
        } catch (error) {
            console.error('Không tải được danh sách cửa hàng');
        }
    };

    const uniqueStoresInRevenues = useMemo(() => {
        const unique = [];
        const seenIds = new Set();
        revenues.forEach(r => {
            if (!seenIds.has(r.store_id)) {
                seenIds.add(r.store_id);
                unique.push({ id: r.store_id, name: r.store_name });
            }
        });
        return unique;
    }, [revenues]);

    // 1. Lọc dữ liệu
    const displayedRevenues = useMemo(() => {
        return revenues.filter(item => {
            const matchStore = filterStoreId === 'all' || item.store_id.toString() === filterStoreId;
            const date = new Date(item.report_date);
            const itemMonth = (date.getMonth() + 1).toString();
            const matchMonth = filterMonth === '' || itemMonth === filterMonth;
            return matchStore && matchMonth;
        });
    }, [revenues, filterStoreId, filterMonth]);

    // 2. Reset về trang 1 khi đổi bộ lọc
    useEffect(() => {
        setCurrentPage(1);
    }, [filterStoreId, filterMonth]);

    // 3. Tính toán dữ liệu phân trang
    const totalPages = Math.ceil(displayedRevenues.length / ITEMS_PER_PAGE);
    const paginatedRevenues = displayedRevenues.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingId(null);
        const firstActiveStore = myStores.find(s => s.has_active_contract);
        setFormData({
            store_id: firstActiveStore ? firstActiveStore.id : '',
            report_date: todayStr,
            gross_amount: '',
            discount_amount: '0',
            note: ''
        });
        setIsManualModalOpen(true);
    };

    const openEditModal = (rev) => {
        setIsEditMode(true);
        setEditingId(rev.id);
        const dateStr = new Date(rev.report_date).toISOString().split('T')[0];
        setFormData({
            store_id: rev.store_id, 
            report_date: dateStr,   
            gross_amount: rev.gross_amount,
            discount_amount: rev.discount_amount || '0',
            note: rev.note || ''
        });
        setIsManualModalOpen(true);
    };

    const handleManualSubmit = async (e) => {
        e.preventDefault();
        if (!formData.store_id) return alert('Vui lòng chọn một cơ sở hợp lệ!');

        try {
            const payload = {
                ...formData,
                store_id: parseInt(formData.store_id, 10),
                gross_amount: parseFloat(formData.gross_amount),
                discount_amount: parseFloat(formData.discount_amount || 0)
            };
            
            let response = isEditMode 
                ? await revenueService.updateRevenue(editingId, payload) 
                : await revenueService.createRevenue(payload);

            if (response.success) {
                alert(isEditMode ? 'Cập nhật thành công!' : 'Báo cáo doanh thu thành công!');
                setIsManualModalOpen(false);
                fetchRevenues();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Có lỗi xảy ra');
        }
    };

    const handleImportSubmit = async (e) => {
        e.preventDefault();
        if (!excelFile) return alert('Vui lòng chọn file Excel!');
        try {
            const response = await revenueService.importExcel(excelFile);
            if (response.success) {
                setImportResult(response.data);
                setExcelFile(null);
                fetchRevenues();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Lỗi hệ thống khi đọc file');
        }
    };

    const formatDate = (dateString) => new Date(dateString).toLocaleDateString('vi-VN');
    const calculatedNet = Math.max(0, (parseFloat(formData.gross_amount) || 0) - (parseFloat(formData.discount_amount) || 0));

    const getContractStatusText = (status) => {
        if (!status) return 'Chưa tạo hợp đồng';
        switch(status.toLowerCase()) {
            case 'draft': return 'Đang là Bản nháp';
            case 'expired': return 'Đã hết hạn';
            case 'terminated': return 'Đã thanh lý';
            case 'active': return 'Đang hoạt động';
            default: return `Lỗi DB: ${status}`;
        }
    };

    const handleExportExcel = async () => {
        try {
            const response = await revenueService.exportExcel();
            const url = window.URL.createObjectURL(new Blob([response]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `BaoCaoDoanhThu_${new Date().toISOString().split('T')[0]}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            alert('Không thể xuất file lúc này, vui lòng thử lại!');
        }
    };

    return (
        <MainLayout>
            {/* DÒNG 1: HEADER & CÁC NÚT HÀNH ĐỘNG CHUNG */}
            <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                        {userRole === 'admin' ? 'Bảng Đối Soát Doanh Thu' : 'Khai Báo Doanh Thu'}
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        {userRole === 'admin' ? 'Lịch sử báo cáo từ tất cả cửa hàng trong hệ thống' : 'Cập nhật doanh thu hàng ngày để hệ thống chốt số liệu'}
                    </p>
                </div>
                
                {/* NÚT THAO TÁC (Tách riêng sang một góc) */}
                <div className="flex flex-wrap items-center gap-2">
                    <button 
                        onClick={handleExportExcel}
                        className="flex items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-all shadow-sm"
                    >
                        <Download className="mr-2 h-4 w-4" /> Xuất Excel
                    </button>

                    {userRole === 'franchisee' && (
                        <>
                            <button 
                                onClick={() => setIsImportModalOpen(true)}
                                className="flex items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm"
                            >
                                <Upload className="mr-2 h-4 w-4 text-gray-500" /> Import
                            </button>
                            <button 
                                onClick={openCreateModal}
                                className="flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm shadow-blue-500/30"
                            >
                                <Plus className="mr-2 h-4 w-4" /> Báo cáo thủ công
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* DÒNG 2: THANH BỘ LỌC VÀ PHÂN TRANG (Gắn liền với Bảng) */}
            <div className="mb-4 flex flex-col sm:flex-row justify-between items-center bg-gray-50/80 p-3 rounded-xl border border-gray-200 gap-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                    {/* BỘ LỌC CỬA HÀNG */}
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 pl-3 pr-2 py-1.5 h-10 w-full sm:w-auto">
                        <Filter className="w-4 h-4 text-gray-400 mr-2" />
                        <select 
                            value={filterStoreId}
                            onChange={(e) => setFilterStoreId(e.target.value)}
                            className="border-none bg-transparent text-sm font-semibold text-gray-700 focus:ring-0 outline-none cursor-pointer py-1 w-full sm:w-40 truncate"
                        >
                            <option value="all">Tất cả cửa hàng</option>
                            {uniqueStoresInRevenues.map(store => (
                                <option key={store.id} value={store.id}>{store.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* BỘ LỌC THÁNG */}
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 pl-3 pr-2 py-1.5 h-10 w-full sm:w-auto">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <select 
                            value={filterMonth}
                            onChange={(e) => setFilterMonth(e.target.value)}
                            className="border-none bg-transparent text-sm font-semibold text-gray-700 focus:ring-0 outline-none cursor-pointer py-1 w-full sm:w-auto"
                        >
                            <option value="">Tất cả tháng</option>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option key={m} value={m.toString()}>Tháng {m}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* ĐIỀU KHIỂN PHÂN TRANG (PAGINATION) */}
                {totalPages > 0 && (
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 px-1 py-1 h-10 w-full sm:w-auto justify-center">
                        <button 
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                            className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            title="Trang trước"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-semibold text-gray-700 px-3 min-w-[85px] text-center select-none">
                            Trang {currentPage} / {totalPages}
                        </span>
                        <button 
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                            className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            title="Trang sau"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </div>

            {/* BẢNG DỮ LIỆU */}
            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50/50 text-xs uppercase text-gray-500 font-semibold border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4">Tên cơ sở / Ngày</th>
                                <th className="px-6 py-4">Gross</th>
                                <th className="px-6 py-4 text-orange-600">Khuyến mãi</th>
                                <th className="px-6 py-4 text-emerald-600">Net (Thực thu)</th>
                                <th className="px-6 py-4 text-indigo-600">Phí hệ thống</th>
                                {userRole === 'franchisee' && <th className="px-6 py-4 text-center">Thao tác</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                <tr><td colSpan={userRole === 'franchisee' ? 6 : 5} className="px-6 py-12 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
                            ) : paginatedRevenues.length === 0 ? (
                                <tr>
                                    <td colSpan={userRole === 'franchisee' ? 6 : 5} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-gray-400">
                                            <DollarSign className="h-10 w-10 mb-2 opacity-20" />
                                            <p>{(filterStoreId !== 'all' || filterMonth !== '') ? 'Không tìm thấy dữ liệu phù hợp bộ lọc.' : 'Chưa có bản ghi doanh thu nào.'}</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedRevenues.map((rev) => (
                                    <tr key={rev.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-gray-900">{rev.store_name}</div>
                                            <div className="text-xs text-gray-500 mt-1 flex items-center">
                                                <Calendar className="mr-1 h-3 w-3" /> {formatDate(rev.report_date)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-600">{formatCurrency(rev.gross_amount)}</td>
                                        <td className="px-6 py-4 font-medium text-orange-500">-{formatCurrency(rev.discount_amount || 0)}</td>
                                        <td className="px-6 py-4 font-bold text-emerald-600 bg-emerald-50/30">{formatCurrency(rev.net_amount || rev.gross_amount)}</td>
                                        <td className="px-6 py-4 font-extrabold text-indigo-600 bg-indigo-50/30">{formatCurrency(rev.fee_amount)}</td>
                                        
                                        {userRole === 'franchisee' && (
                                            <td className="px-6 py-4 text-center">
                                                <button 
                                                    onClick={() => openEditModal(rev)}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors inline-flex justify-center"
                                                    title="Sửa doanh thu"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* --- MODAL THÊM / SỬA GIỮ NGUYÊN --- */}
            {isManualModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4 transition-all">
                    <div className="w-full max-w-2xl rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-gray-200">
                        <div className="mb-6 flex items-center justify-between border-b border-gray-100 pb-4">
                            <div>
                                <h3 className="text-2xl font-bold text-gray-900">{isEditMode ? 'Sửa Báo Cáo Doanh Thu' : 'Khai Báo Doanh Thu Ngày'}</h3>
                                <p className="text-base text-gray-500 mt-1">{isEditMode ? 'Cập nhật lại số liệu (Có lưu vết đối soát)' : 'Nhập doanh thu cho cơ sở của bạn'}</p>
                            </div>
                            <button onClick={() => setIsManualModalOpen(false)} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 transition-colors">&times;</button>
                        </div>
                        
                        <form onSubmit={handleManualSubmit} className="space-y-6">
                            <div>
                                <label className="mb-2 block text-base font-semibold text-gray-700">Cơ sở / Ngày báo cáo</label>
                                <div className="flex gap-3">
                                    <select
                                        required disabled={isEditMode}
                                        value={formData.store_id}
                                        onChange={(e) => setFormData({...formData, store_id: e.target.value})}
                                        className="w-2/3 rounded-xl border border-gray-300 px-4 py-3 text-base outline-none bg-gray-50 disabled:opacity-70 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    >
                                        {myStores.filter(s => s.has_active_contract).length === 0 && (
                                            <option value="" disabled>-- Không có cơ sở đủ điều kiện --</option>
                                        )}
                                        {myStores.map(store => (
                                            <option key={store.id} value={store.id} disabled={!store.has_active_contract} className={!store.has_active_contract ? "text-gray-400" : "text-gray-900 font-medium"}>
                                                {store.name} {!store.has_active_contract ? ` ❌ (${getContractStatusText(store.latest_contract_status)})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="date" required disabled={isEditMode} max={todayStr} 
                                        value={formData.report_date}
                                        onChange={(e) => setFormData({...formData, report_date: e.target.value})}
                                        className="w-1/3 rounded-xl border border-gray-300 px-4 py-3 text-base outline-none disabled:bg-gray-50 disabled:opacity-70 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    />
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-5">
                                <div>
                                    <label className="mb-2 block text-base font-semibold text-gray-700">Doanh thu Gross (VNĐ)</label>
                                    <input
                                        type="number" required min="0" value={formData.gross_amount} placeholder="VD: 5000000"
                                        onChange={(e) => setFormData({...formData, gross_amount: e.target.value})}
                                        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-lg outline-none font-bold text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="mb-2 block text-base font-semibold text-gray-700">Khuyến mãi (VNĐ)</label>
                                    <input
                                        type="number" min="0" value={formData.discount_amount} placeholder="VD: 500000"
                                        onChange={(e) => setFormData({...formData, discount_amount: e.target.value})}
                                        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-lg outline-none font-bold text-orange-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 transition-all"
                                    />
                                </div>
                            </div>
                            
                            <div className="rounded-xl bg-emerald-50 p-4 flex justify-between items-center border border-emerald-200 shadow-inner">
                                <span className="text-base font-medium text-emerald-800">Doanh thu Thực thu (Net):</span>
                                <span className="text-xl font-extrabold text-emerald-600">{formatCurrency(calculatedNet)}</span>
                            </div>

                            <div>
                                <label className="mb-2 block text-base font-semibold text-gray-700">Ghi chú bổ sung</label>
                                <textarea
                                    value={formData.note}
                                    onChange={(e) => setFormData({...formData, note: e.target.value})}
                                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base outline-none resize-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    rows="3" required={isEditMode}
                                    placeholder={isEditMode ? "Vui lòng nhập lý do chỉnh sửa số liệu..." : "Ghi chú thêm về báo cáo ngày hôm nay (nếu có)..."}
                                ></textarea>
                            </div>
                            
                            <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-200">
                                <button type="button" onClick={() => setIsManualModalOpen(false)} className="rounded-xl px-6 py-3 text-base font-semibold text-gray-600 hover:bg-gray-100 transition-colors">Đóng lại</button>
                                <button type="submit" className="rounded-xl bg-blue-600 px-8 py-3 text-base font-semibold text-white hover:bg-blue-700 shadow-md hover:shadow-lg transition-all">Lưu Báo Cáo</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* --- MODAL IMPORT EXCEL GIỮ NGUYÊN --- */}
            {isImportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4 transition-all">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-gray-200">
                        <div className="mb-6 flex items-center justify-between">
                            <h3 className="text-xl font-bold text-gray-900">Nhập dữ liệu hàng loạt</h3>
                            <button onClick={() => { setIsImportModalOpen(false); setImportResult(null); }} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 transition-colors">&times;</button>
                        </div>
                        
                        {!importResult ? (
                            <form onSubmit={handleImportSubmit} className="space-y-4">
                                <div className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-8 text-center transition-colors hover:border-blue-400 hover:bg-blue-50">
                                    <FileSpreadsheet className="mx-auto mb-3 h-12 w-12 text-blue-400" />
                                    <p className="text-sm font-medium text-blue-900 mb-4">Tải lên file định dạng .xlsx, .xls</p>
                                    <input
                                        type="file" accept=".xlsx, .xls" required
                                        onChange={(e) => setExcelFile(e.target.files[0])}
                                        className="w-full text-sm text-gray-500 file:mr-4 file:rounded-full file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-700 cursor-pointer"
                                    />
                                </div>
                                <div className="flex justify-end gap-3 pt-4">
                                    <button type="button" onClick={() => setIsImportModalOpen(false)} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Hủy</button>
                                    <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Tiến hành Import</button>
                                </div>
                            </form>
                        ) : (
                            <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                                <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200">
                                    <h4 className="font-bold text-emerald-800 flex items-center"><CheckCircle className="w-5 h-5 mr-2"/> Đọc file hoàn tất</h4>
                                    <ul className="mt-2 text-sm text-emerald-700 ml-7 space-y-1 font-medium">
                                        <li>Tổng số dòng: {importResult.total_rows}</li>
                                        <li>Nhập thành công: <span className="text-lg font-bold">{importResult.success_inserted}</span></li>
                                    </ul>
                                </div>
                                {importResult.errors && importResult.errors.length > 0 && (
                                    <div className="rounded-xl bg-red-50 p-4 border border-red-200">
                                        <h4 className="font-bold text-red-800 text-sm mb-2 flex items-center">Cảnh báo lỗi ({importResult.errors.length}):</h4>
                                        <div className="max-h-32 overflow-y-auto custom-scrollbar text-xs text-red-600 space-y-1.5 p-2 bg-white rounded-lg border border-red-100">
                                            {importResult.errors.map((err, idx) => (
                                                <p key={idx}>• {err}</p>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <button 
                                    onClick={() => { setIsImportModalOpen(false); setImportResult(null); }} 
                                    className="w-full rounded-xl bg-gray-900 px-4 py-3 text-sm font-semibold text-white mt-4 hover:bg-gray-800 transition-colors"
                                >
                                    Xác nhận và Đóng
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </MainLayout>
    );
}