'use client';

import { useState, useEffect, useMemo } from 'react';
import Cookies from 'js-cookie';
import MainLayout from '@/components/MainLayout';
import invoiceService from '@/services/invoice.service';
import storeService from '@/services/store.service';
import { formatCurrency } from '@/utils/format';
import { FileDown, FileCheck, Calculator, Store, Calendar, BadgeDollarSign, CheckCircle, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

export default function InvoicesPage() {
    const [invoices, setInvoices] = useState([]);
    const [stores, setStores] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [userRole, setUserRole] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    const currentMonth = new Date().toISOString().slice(0, 7);
    const [formData, setFormData] = useState({ store_id: '', month: currentMonth });

    // STATE BỘ LỌC TÌM KIẾM
    const [filterStore, setFilterStore] = useState('');
    const [filterMonth, setFilterMonth] = useState((new Date().getMonth() + 1).toString());
    const [filterStatus, setFilterStatus] = useState('');

    // PHÂN TRANG
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    useEffect(() => {
        const role = Cookies.get('userRole') || '';
        setUserRole(role);
        fetchInvoices();
        
        if (role === 'admin' || role === 'accountant') {
            fetchStores();
        }
    }, []);

    const fetchInvoices = async () => {
        setIsLoading(true);
        try {
            const response = await invoiceService.getAllInvoices();
            if (response.success) setInvoices(response.data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchStores = async () => {
        try {
            const response = await storeService.getAllStores();
            if (response.success) setStores(response.data);
        } catch (error) {
            console.error('Lỗi tải danh sách cửa hàng', error);
        }
    };

    const handleGenerate = async (e) => {
        e.preventDefault();
        try {
            const payload = { 
                store_id: parseInt(formData.store_id, 10), 
                month: formData.month 
            };
            const response = await invoiceService.generateInvoice(payload);
            if (response.success) {
                alert(`🎉 ${response.message}`);
                setIsModalOpen(false);
                setFormData({ store_id: '', month: currentMonth });
                fetchInvoices(); 
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Có lỗi xảy ra khi chốt sổ!');
        }
    };

    const handlePayment = async (invoiceId, storeName, month) => {
        if (!confirm(`Xác nhận ĐÃ THU TIỀN phí nhượng quyền kỳ ${month} của cơ sở ${storeName}?`)) return;
        
        try {
            const response = await invoiceService.updateStatus(invoiceId, 'Paid'); 
            if (response.success) {
                alert('✅ Gạch nợ thành công! Trạng thái hóa đơn đã chuyển sang Đã thanh toán.');
                fetchInvoices();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Lỗi khi cập nhật thanh toán');
        }
    };

    // 1. Lọc dữ liệu
    const filteredInvoices = useMemo(() => {
        return invoices.filter(inv => {
            const matchStore = filterStore === '' || (inv.store_name && inv.store_name.toLowerCase().includes(filterStore.toLowerCase()));
            const matchStatus = filterStatus === '' || inv.status === filterStatus;
            const invMonth = inv.billing_period ? parseInt(inv.billing_period.split('-')[1], 10).toString() : '';
            const matchMonth = filterMonth === '' || invMonth === filterMonth;
            
            return matchStore && matchStatus && matchMonth;
        });
    }, [invoices, filterStore, filterMonth, filterStatus]);

    // 2. Reset trang khi đổi bộ lọc
    useEffect(() => {
        setCurrentPage(1);
    }, [filterStore, filterMonth, filterStatus]);

    // 3. Tính toán phân trang
    const totalPages = Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE);
    const paginatedInvoices = filteredInvoices.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Paid': return <span className="inline-flex items-center rounded-lg bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200"><CheckCircle className="w-3 h-3 mr-1"/> Đã thanh toán</span>;
            case 'Issued': return <span className="inline-flex items-center rounded-lg bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 border border-orange-200"><BadgeDollarSign className="w-3 h-3 mr-1"/> Chờ thu tiền</span>;
            case 'Draft': return <span className="inline-flex items-center rounded-lg bg-gray-50 px-3 py-1 text-xs font-bold text-gray-700 border border-gray-200">Bản nháp</span>;
            case 'Overdue': return <span className="inline-flex items-center rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700 border border-red-200">Quá hạn nộp</span>;
            default: return <span className="rounded-lg bg-gray-50 px-3 py-1 text-xs font-bold text-gray-700 border border-gray-200">{status}</span>;
        }
    };

    const formatMonth = (monthStr) => {
        if (!monthStr) return '';
        const [year, month] = monthStr.split('-');
        return `Tháng ${month}/${year}`;
    };

    return (
        <MainLayout>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Hóa Đơn & Thanh Toán</h1>
                    <p className="mt-2 text-sm text-gray-500">
                        {userRole === 'admin' || userRole === 'accountant' 
                            ? 'Quản lý chốt sổ cuối tháng và theo dõi công nợ của các cơ sở.' 
                            : 'Xem hóa đơn phí nhượng quyền hàng tháng và tình trạng thanh toán của bạn.'}
                    </p>
                </div>
                
                {(userRole === 'admin' || userRole === 'accountant') && (
                    <button 
                        onClick={() => setIsModalOpen(true)}
                        className="flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm shadow-blue-500/30"
                    >
                        <Calculator className="mr-2 h-4 w-4" /> Bắt đầu Chốt Sổ
                    </button>
                )}
            </div>

            {/* THANH CÔNG CỤ: TÌM KIẾM + BỘ LỌC + PHÂN TRANG */}
            <div className="mb-4 flex flex-col lg:flex-row justify-between items-center bg-gray-50/80 p-3 rounded-xl border border-gray-200 gap-4 shadow-sm">
                
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    {/* Tìm Tên */}
                    <div className="relative flex items-center bg-white rounded-lg border border-gray-200 h-10 w-full sm:w-48">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            placeholder="Tìm cơ sở..."
                            value={filterStore}
                            onChange={(e) => setFilterStore(e.target.value)}
                            className="block w-full h-full pl-9 pr-3 rounded-lg border-none text-sm focus:ring-0 outline-none"
                        />
                    </div>
                    
                    {/* Lọc Tháng */}
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 pl-3 pr-2 py-1.5 h-10">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <select
                            value={filterMonth}
                            onChange={(e) => setFilterMonth(e.target.value)}
                            className="border-none bg-transparent text-sm font-semibold text-gray-700 focus:ring-0 outline-none cursor-pointer py-1"
                        >
                            <option value="">Tất cả tháng</option>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option key={m} value={m.toString()}>Tháng {m}</option>
                            ))}
                        </select>
                    </div>
                    
                    {/* Lọc Trạng Thái */}
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 pl-3 pr-2 py-1.5 h-10">
                        <Filter className="w-4 h-4 text-gray-400 mr-2" />
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="border-none bg-transparent text-sm font-semibold text-gray-700 focus:ring-0 outline-none cursor-pointer py-1"
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="Issued">Chờ thu tiền</option>
                            <option value="Paid">Đã thanh toán</option>
                            <option value="Overdue">Quá hạn nộp</option>
                            <option value="Draft">Bản nháp</option>
                        </select>
                    </div>
                </div>

                {/* PHÂN TRANG */}
                {totalPages > 0 && (
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 px-1 py-1 h-10 w-full lg:w-auto justify-center">
                        <button 
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                            className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-all"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-semibold text-gray-700 px-3 min-w-[85px] text-center">
                            Trang {currentPage} / {totalPages}
                        </span>
                        <button 
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                            className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-all"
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
                                <th className="px-6 py-4">Mã HĐ / Cơ sở</th>
                                <th className="px-6 py-4">Kỳ chốt sổ</th>
                                <th className="px-6 py-4">Tổng Net (Thực thu)</th>
                                <th className="px-6 py-4 text-indigo-600">Phí phải nộp</th>
                                <th className="px-6 py-4">Trạng thái</th>
                                {(userRole === 'admin' || userRole === 'accountant') && <th className="px-6 py-4 text-right">Thao tác</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                <tr><td colSpan={(userRole === 'admin' || userRole === 'accountant') ? 6 : 5} className="px-6 py-12 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
                            ) : paginatedInvoices.length === 0 ? (
                                <tr>
                                    <td colSpan={(userRole === 'admin' || userRole === 'accountant') ? 6 : 5} className="px-6 py-12 text-center text-gray-400">
                                        <FileCheck className="mx-auto h-12 w-12 mb-3 opacity-20" />
                                        <p className="text-base font-medium text-gray-500">Không tìm thấy hóa đơn nào.</p>
                                    </td>
                                </tr>
                            ) : (
                                paginatedInvoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600 border border-gray-200">
                                                    <FileDown size={18} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900">{inv.store_name}</p>
                                                    <p className="text-xs text-gray-500 font-medium flex items-center mt-0.5">
                                                        <Store size={12} className="mr-1" /> INV-{inv.id.toString().padStart(4, '0')}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center font-bold text-gray-700 bg-gray-50 px-2.5 py-1 rounded-md inline-flex border border-gray-200">
                                                <Calendar size={14} className="mr-1.5 text-gray-400" />
                                                {formatMonth(inv.billing_period)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-bold text-gray-600">
                                            {formatCurrency(inv.total_revenue)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-extrabold text-indigo-600 text-base">
                                                {formatCurrency(inv.total_fee)}
                                            </div>
                                            <div className="text-xs text-gray-500 mt-0.5">
                                                Tỷ lệ phí: {inv.fee_percentage}%
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(inv.status)}</td>
                                        
                                        {(userRole === 'admin' || userRole === 'accountant') && (
                                            <td className="px-6 py-4 text-right">
                                                {inv.status === 'Issued' && (
                                                    <button 
                                                        onClick={() => handlePayment(inv.id, inv.store_name, inv.billing_period)}
                                                        className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm transition-colors"
                                                    >
                                                        Xác nhận Thu Tiền
                                                    </button>
                                                )}
                                                {inv.status === 'Paid' && (
                                                    <span className="text-xs font-medium text-gray-400 italic px-3 py-2">Đã gạch nợ</span>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL FORM CHỐT SỔ GIỮ NGUYÊN */}
            {isModalOpen && (userRole === 'admin' || userRole === 'accountant') && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4 transition-all">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-gray-200">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">Chốt Sổ Hóa Đơn</h3>
                                <p className="text-sm text-gray-500">Tổng hợp doanh thu và phát hành công nợ</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 transition-colors">&times;</button>
                        </div>
                        
                        <form onSubmit={handleGenerate} className="space-y-5">
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Chọn Cơ sở cần chốt</label>
                                <select
                                    required
                                    value={formData.store_id}
                                    onChange={(e) => setFormData({...formData, store_id: e.target.value})}
                                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-gray-50"
                                >
                                    <option value="" disabled>-- Vui lòng chọn cơ sở --</option>
                                    {stores.map(store => (
                                        <option key={store.id} value={store.id}>
                                            {store.name} - {store.address}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Kỳ Kế toán (Tháng)</label>
                                <input
                                    type="month" required
                                    value={formData.month}
                                    onChange={(e) => setFormData({...formData, month: e.target.value})}
                                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-base font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer"
                                />
                            </div>

                            <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors">Hủy bỏ</button>
                                <button type="submit" className="flex items-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-md transition-colors">
                                    <Calculator size={16} className="mr-2" /> Phát hành Hóa đơn
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}