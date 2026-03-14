'use client';

import { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import storeService from '@/services/store.service';
import { Plus, Store as StoreIcon, MapPin, Building2, User, PowerOff, ChevronLeft, ChevronRight, Search, Edit } from 'lucide-react';

export default function StoresPage() {
    const [stores, setStores] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    // STATE MỚI: Phân biệt Thêm hay Sửa
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [activeTab, setActiveTab] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    const [formData, setFormData] = useState({
        franchisee_id: '', name: '', address: '', status: 'Active'
    });

    useEffect(() => { fetchStores(); }, []);

    const fetchStores = async () => {
        setIsLoading(true);
        try {
            const response = await storeService.getAllStores();
            if (response.success) setStores(response.data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    // Mở Form Thêm
    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingId(null);
        setFormData({ franchisee_id: '', name: '', address: '', status: 'Active' });
        setIsModalOpen(true);
    };

    // Mở Form Sửa
    const openEditModal = (store) => {
        setIsEditMode(true);
        setEditingId(store.id);
        setFormData({
            franchisee_id: store.franchisee_id, // Không cho sửa ID chủ
            name: store.name,
            address: store.address,
            status: store.status
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            let response;
            if (isEditMode) {
                // Sửa thì chỉ gửi name và address
                response = await storeService.updateStore(editingId, { name: formData.name, address: formData.address });
            } else {
                const payload = { ...formData, franchisee_id: parseInt(formData.franchisee_id, 10) };
                response = await storeService.createStore(payload);
            }

            if (response.success) {
                alert(isEditMode ? 'Cập nhật thành công!' : 'Tạo cửa hàng thành công!');
                setIsModalOpen(false);
                fetchStores();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Có lỗi xảy ra');
        }
    };

    const handleDeactivate = async (storeId, storeName) => {
        if (!confirm(`Xác nhận NGỪNG HOẠT ĐỘNG cửa hàng "${storeName}"? Hành động này sẽ tự động thanh lý hợp đồng của họ.`)) return;
        try {
            const response = await storeService.updateStatus(storeId, 'Inactive');
            if (response.success) {
                alert('Đã ngừng hoạt động cửa hàng!');
                fetchStores();
            }
        } catch (error) {
            alert('Lỗi khi cập nhật trạng thái cửa hàng');
        }
    };

    const getStatusBadge = (status) => {
        return status === 'Active' 
            ? <span className="rounded-lg bg-green-50 px-3 py-1 text-xs font-bold text-green-700 border border-green-200">Đang hoạt động</span>
            : <span className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700 border border-red-200">Ngừng hoạt động</span>;
    };

    const filteredStores = stores.filter(store => {
        const matchTab = activeTab === 'All' || store.status === activeTab;
        const matchSearch = store.name.toLowerCase().includes(searchTerm.toLowerCase());
        return matchTab && matchSearch;
    });

    useEffect(() => { setCurrentPage(1); }, [activeTab, searchTerm]);

    const totalPages = Math.ceil(filteredStores.length / ITEMS_PER_PAGE);
    const paginatedStores = filteredStores.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    return (
        <MainLayout>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Cơ sở nhượng quyền</h1>
                    <p className="mt-2 text-sm text-gray-500">Quản lý mạng lưới các cửa hàng vật lý và người đại diện</p>
                </div>
                <button 
                    onClick={openCreateModal}
                    className="flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-blue-700 transition-all shadow-sm"
                >
                    <Plus className="mr-2 h-4 w-4" /> Thêm cơ sở mới
                </button>
            </div>

            <div className="mb-4 flex flex-col md:flex-row justify-between items-center bg-gray-50/80 p-3 rounded-xl border border-gray-200 gap-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div className="flex bg-white rounded-lg border border-gray-200 p-1 h-10">
                        {['All', 'Active', 'Inactive'].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-3 rounded-md text-sm font-semibold transition-colors ${
                                    activeTab === tab ? 'bg-blue-50 text-blue-700' : 'text-gray-500 hover:bg-gray-50'
                                }`}
                            >
                                {tab === 'All' ? 'Tất cả' : tab === 'Active' ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                            </button>
                        ))}
                    </div>

                    <div className="relative flex items-center h-10 w-full sm:w-64">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            placeholder="Tìm cửa hàng..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="block w-full h-full pl-9 pr-3 rounded-lg border border-gray-200 text-sm focus:ring-blue-500 focus:border-blue-500 outline-none"
                        />
                    </div>
                </div>

                {totalPages > 0 && (
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 px-1 py-1 h-10 justify-center">
                        <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-all">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-semibold text-gray-700 px-3 min-w-[85px] text-center">Trang {currentPage} / {totalPages}</span>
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
                                <th className="px-6 py-4">Tên cơ sở</th>
                                <th className="px-6 py-4">Địa chỉ vật lý</th>
                                <th className="px-6 py-4">Chủ sở hữu (Email)</th>
                                <th className="px-6 py-4">Trạng thái</th>
                                <th className="px-6 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
                            ) : paginatedStores.length === 0 ? (
                                <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-400">Không tìm thấy cửa hàng nào.</td></tr>
                            ) : (
                                paginatedStores.map((store) => (
                                    <tr key={store.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                                                    <StoreIcon size={18} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900">{store.name}</p>
                                                    <p className="text-xs text-gray-500 font-medium flex items-center mt-0.5">
                                                        <Building2 size={12} className="mr-1" /> ID: {store.id}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 text-gray-600">
                                                <MapPin size={14} className="text-gray-400 flex-shrink-0" />
                                                <span className="truncate max-w-[200px]" title={store.address}>{store.address}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 text-gray-700 font-medium">
                                                <User size={14} className="text-gray-400" />
                                                {/* ĐÃ SỬA HIỂN THỊ EMAIL Ở ĐÂY */}
                                                {store.franchisee_email || <span className="text-red-400 italic">Lỗi User ID</span>}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(store.status)}</td>
                                        <td className="px-6 py-4 text-right">
                                            {store.status === 'Active' && (
                                                <div className="flex items-center justify-end gap-2">
                                                    <button 
                                                        onClick={() => openEditModal(store)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                                                        title="Sửa thông tin"
                                                    >
                                                        <Edit size={16} />
                                                    </button>
                                                    <div className="w-px h-5 bg-gray-200 mx-1"></div>
                                                    <button 
                                                        onClick={() => handleDeactivate(store.id, store.name)}
                                                        className="inline-flex items-center rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-red-50 hover:text-red-600 transition-colors"
                                                    >
                                                        <PowerOff size={14} className="mr-1.5" /> Đóng cửa
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="mb-6 flex items-center justify-between">
                            <h3 className="text-xl font-bold text-gray-900">{isEditMode ? 'Sửa thông tin cơ sở' : 'Thêm cơ sở mới'}</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:bg-gray-100 p-2 rounded-full">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">ID Người đại diện (Franchisee ID)</label>
                                <input 
                                    type="number" 
                                    required 
                                    min="1" 
                                    disabled={isEditMode} // Không cho đổi ID chủ khi đang sửa
                                    value={formData.franchisee_id} 
                                    onChange={(e) => setFormData({...formData, franchisee_id: e.target.value})} 
                                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-500" 
                                    placeholder="Nhập ID User" 
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Tên cơ sở (Duy nhất)</label>
                                <input type="text" required value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="VD: Nhượng quyền Cầu Giấy" />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Địa chỉ</label>
                                <input type="text" required value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Số nhà, đường, quận..." />
                            </div>
                            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Hủy</button>
                                <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                                    {isEditMode ? 'Lưu thay đổi' : 'Lưu cơ sở'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}