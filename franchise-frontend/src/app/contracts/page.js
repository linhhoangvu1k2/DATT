'use client';

import { useState, useEffect } from 'react';
import Cookies from 'js-cookie';
import MainLayout from '@/components/MainLayout';
import contractService from '@/services/contract.service';
import storeService from '@/services/store.service';
import { Plus, FileText, Calendar, Percent, Building2, Ban, Filter, CheckCircle, ChevronLeft, ChevronRight, Edit, Trash2 } from 'lucide-react';

export default function ContractsPage() {
    const [contracts, setContracts] = useState([]);
    const [stores, setStores] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [userRole, setUserRole] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    // STATE: Phân biệt chế độ Thêm mới hay Sửa
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [activeTab, setActiveTab] = useState('All'); 
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    const [formData, setFormData] = useState({
        store_id: '', start_date: '', end_date: '', fee_percentage: '', status: 'Draft'
    });

    useEffect(() => {
        const role = Cookies.get('userRole') || '';
        setUserRole(role);
        fetchContracts();
        
        if (role === 'admin' || role === 'accountant') {
            fetchStores();
        }
    }, []);

    const fetchContracts = async () => {
        setIsLoading(true);
        try {
            const response = await contractService.getAllContracts();
            if (response.success) setContracts(response.data);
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

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingId(null);
        setFormData({ store_id: '', start_date: '', end_date: '', fee_percentage: '', status: 'Draft' });
        setIsModalOpen(true);
    };

    const openEditModal = (contract) => {
        setIsEditMode(true);
        setEditingId(contract.id);
        
        // Format lại ngày cho đúng chuẩn YYYY-MM-DD của input type="date"
        const formatForInput = (dateStr) => new Date(dateStr).toISOString().split('T')[0];
        
        setFormData({
            store_id: contract.store_id,
            start_date: formatForInput(contract.start_date),
            end_date: formatForInput(contract.end_date),
            fee_percentage: contract.fee_percentage,
            status: contract.status
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = { 
                ...formData, 
                store_id: parseInt(formData.store_id, 10), 
                fee_percentage: parseFloat(formData.fee_percentage) 
            };
            
            let response;
            if (isEditMode) {
                response = await contractService.updateContract(editingId, payload);
            } else {
                response = await contractService.createContract(payload);
            }

            if (response.success) {
                alert(isEditMode ? 'Cập nhật bản nháp thành công!' : 'Tạo hợp đồng thành công!');
                setIsModalOpen(false);
                fetchContracts(); 
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Có lỗi xảy ra');
        }
    };

    const handleDelete = async (contractId) => {
        if (!confirm('Bạn có chắc chắn muốn xóa vĩnh viễn Bản nháp này không? Thao tác này không thể hoàn tác!')) return;
        try {
            const response = await contractService.deleteContract(contractId);
            if (response.success) {
                alert('Đã xóa bản nháp thành công!');
                fetchContracts();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Không thể xóa hợp đồng này');
        }
    };

    const handleUpdateStatus = async (contractId, newStatus, confirmMsg) => {
        if (newStatus === 'Active') {
            const targetContract = contracts.find(c => c.id === contractId);
            if (targetContract) {
                const startDate = new Date(targetContract.start_date);
                startDate.setHours(0, 0, 0, 0);
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (startDate > today) {
                    const formatStart = `${startDate.getDate().toString().padStart(2, '0')}/${(startDate.getMonth() + 1).toString().padStart(2, '0')}/${startDate.getFullYear()}`;
                    alert(`❌ LỖI LOGIC HỢP ĐỒNG:\n\nThời hạn hợp đồng bắt đầu từ ngày ${formatStart}. Bạn không thể kích hoạt sớm ở thời điểm hiện tại!\n\n👉 Giải pháp: Vui lòng bấm vào icon Bút (Sửa) để đổi ngày bắt đầu thành hôm nay nếu muốn kích hoạt ngay lập tức.`);
                    return; 
                }
            }
        }

        if (!confirm(confirmMsg)) return;
        
        try {
            const response = await contractService.updateStatus(contractId, newStatus); 
            if (response.success) {
                alert(`Thành công! Đã chuyển trạng thái hợp đồng thành: ${newStatus === 'Active' ? 'Hiệu lực' : 'Thanh lý'}`);
                fetchContracts();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Lỗi khi cập nhật trạng thái hợp đồng');
        }
    };

    const formatDate = (dateString) => new Date(dateString).toLocaleDateString('vi-VN');

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Active': return <span className="rounded-lg bg-green-50 px-3 py-1 text-xs font-bold text-green-700 border border-green-200">Hiệu lực</span>;
            case 'Draft': return <span className="rounded-lg bg-gray-50 px-3 py-1 text-xs font-bold text-gray-700 border border-gray-200">Bản nháp</span>;
            case 'Expired': return <span className="rounded-lg bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 border border-orange-200">Hết hạn</span>;
            case 'Terminated': return <span className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700 border border-red-200">Đã thanh lý</span>;
            default: return null;
        }
    };

    const filteredContracts = contracts.filter(contract => {
        if (activeTab === 'All') return true;
        return contract.status === activeTab;
    });

    useEffect(() => { setCurrentPage(1); }, [activeTab]);

    const totalPages = Math.ceil(filteredContracts.length / ITEMS_PER_PAGE);
    const paginatedContracts = filteredContracts.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    return (
        <MainLayout>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Hồ sơ Hợp đồng</h1>
                    <p className="mt-2 text-sm text-gray-500">
                        {userRole === 'admin' ? 'Quản lý ràng buộc pháp lý và tỷ lệ chiết khấu hệ thống' : 'Tra cứu thông tin chiết khấu và thời hạn nhượng quyền'}
                    </p>
                </div>
                
                {(userRole === 'admin' || userRole === 'accountant') && (
                    <button 
                        onClick={openCreateModal}
                        className="flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm"
                    >
                        <Plus className="mr-2 h-4 w-4" /> Ký hợp đồng mới
                    </button>
                )}
            </div>

            <div className="mb-4 flex flex-col md:flex-row justify-between items-center bg-gray-50/80 p-3 rounded-xl border border-gray-200 gap-4 shadow-sm">
                <div className="flex bg-white rounded-lg border border-gray-200 p-1 h-10 w-full md:w-auto overflow-x-auto">
                    {['All', 'Active', 'Draft', 'Expired', 'Terminated'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-3 rounded-md text-sm font-semibold whitespace-nowrap transition-colors ${
                                activeTab === tab 
                                ? 'bg-blue-50 text-blue-700' 
                                : 'text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            {tab === 'All' ? 'Tất cả' : 
                             tab === 'Active' ? 'Hiệu lực' : 
                             tab === 'Draft' ? 'Bản nháp' : 
                             tab === 'Expired' ? 'Hết hạn' : 'Đã thanh lý'}
                        </button>
                    ))}
                </div>

                {totalPages > 0 && (
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 px-1 py-1 h-10 justify-center">
                        <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-all">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-semibold text-gray-700 px-3 min-w-[85px] text-center">
                            Trang {currentPage} / {totalPages}
                        </span>
                        <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-all">
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50/50 text-xs uppercase text-gray-500 font-semibold border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4">Đối tác / Cơ sở</th>
                                <th className="px-6 py-4">Chu kỳ hiệu lực</th>
                                <th className="px-6 py-4 text-indigo-600">Mức chiết khấu</th>
                                <th className="px-6 py-4">Tình trạng</th>
                                {(userRole === 'admin' || userRole === 'accountant') && <th className="px-6 py-4 text-right">Thao tác</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                <tr><td colSpan={(userRole === 'admin' || userRole === 'accountant') ? 5 : 4} className="px-6 py-12 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
                            ) : paginatedContracts.length === 0 ? (
                                <tr>
                                    <td colSpan={(userRole === 'admin' || userRole === 'accountant') ? 5 : 4} className="px-6 py-12 text-center text-gray-400">
                                        <Filter className="mx-auto h-10 w-10 mb-2 opacity-20" />
                                        Không có hợp đồng nào.
                                    </td>
                                </tr>
                            ) : (
                                paginatedContracts.map((contract) => (
                                    <tr key={contract.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                                                    <FileText size={18} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900">{contract.store_name}</p>
                                                    <p className="text-xs text-gray-500 font-medium flex items-center mt-0.5">
                                                        <Building2 size={12} className="mr-1" /> Mã HĐ: #{contract.id}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 font-medium text-gray-700">
                                                <Calendar size={14} className="text-gray-400" />
                                                <span>{formatDate(contract.start_date)} <span className="text-gray-300 mx-1">→</span> {formatDate(contract.end_date)}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center font-extrabold text-indigo-600 text-lg">
                                                {contract.fee_percentage} <Percent size={16} className="ml-0.5 opacity-70" />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(contract.status)}</td>
                                        
                                        {(userRole === 'admin' || userRole === 'accountant') && (
                                            <td className="px-6 py-4 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-2">
                                                    {/* NÚT THAO TÁC CHO BẢN NHÁP */}
                                                    {contract.status === 'Draft' && (
                                                        <>
                                                            <button 
                                                                onClick={() => openEditModal(contract)}
                                                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                                                                title="Sửa bản nháp"
                                                            >
                                                                <Edit size={16} />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleDelete(contract.id)}
                                                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-100"
                                                                title="Xóa bản nháp"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleUpdateStatus(contract.id, 'Active', `Xác nhận KÍCH HOẠT hợp đồng cho cơ sở ${contract.store_name}?`)}
                                                                className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors border border-transparent hover:border-green-100"
                                                            >
                                                                <CheckCircle size={16} className="mr-1.5" />
                                                            </button>
                                                        </>
                                                    )}

                                                    {/* NÚT THAO TÁC CHO HỢP ĐỒNG HIỆU LỰC */}
                                                    {contract.status === 'Active' && (
                                                        <button 
                                                            onClick={() => handleUpdateStatus(contract.id, 'Terminated', 'Bạn có chắc chắn muốn THANH LÝ (Chấm dứt) hợp đồng này trước thời hạn?')}
                                                            className="inline-flex items-center rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors border border-red-200"
                                                        >
                                                            <Ban size={14} className="mr-1.5" /> Thanh lý
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL FORM THÊM / SỬA */}
            {isModalOpen && (userRole === 'admin' || userRole === 'accountant') && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4 transition-all">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-gray-200">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">{isEditMode ? 'Chỉnh sửa Bản nháp' : 'Thiết lập Hợp đồng'}</h3>
                                <p className="text-sm text-gray-500">{isEditMode ? 'Thay đổi thông tin hợp đồng chờ duyệt' : 'Mở quyền hệ thống cho cơ sở mới'}</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 transition-colors">&times;</button>
                        </div>
                        
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Chọn Cửa hàng</label>
                                <select
                                    required
                                    disabled={isEditMode}
                                    value={formData.store_id}
                                    onChange={(e) => setFormData({...formData, store_id: e.target.value})}
                                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-gray-50 disabled:opacity-70"
                                >
                                    <option value="" disabled>-- Vui lòng chọn cửa hàng --</option>
                                    {stores.map(store => (
                                        <option key={store.id} value={store.id}>
                                            {store.name} - {store.address}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">Ngày bắt đầu</label>
                                    <input type="date" required value={formData.start_date} onChange={(e) => setFormData({...formData, start_date: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">Ngày kết thúc</label>
                                    <input type="date" required value={formData.end_date} onChange={(e) => setFormData({...formData, end_date: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">Tỷ lệ phí (%)</label>
                                    <input type="number" step="0.1" required value={formData.fee_percentage} onChange={(e) => setFormData({...formData, fee_percentage: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none font-bold text-indigo-600" placeholder="VD: 5.5" />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">Trạng thái</label>
                                    {isEditMode ? (
                                        <input type="text" disabled value="Bản nháp (Draft)" className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-500 bg-gray-100 outline-none" />
                                    ) : (
                                        <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-gray-50">
                                            <option value="Draft">Bản nháp</option>
                                            <option value="Active">Hiệu lực</option>
                                        </select>
                                    )}
                                </div>
                            </div>

                            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors">Hủy</button>
                                <button type="submit" className="flex items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm transition-colors">
                                    <FileText size={16} className="mr-2" /> {isEditMode ? 'Lưu thay đổi' : 'Lưu hợp đồng'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}