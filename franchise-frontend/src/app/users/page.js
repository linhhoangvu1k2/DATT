'use client';

import { useState, useEffect } from 'react';
import MainLayout from '@/components/MainLayout';
import userService from '@/services/user.service';
import { Plus, Users, Mail, Shield, ShieldAlert, PowerOff, CheckCircle } from 'lucide-react';

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const [formData, setFormData] = useState({
        email: '', password: '', role: 'franchisee'
    });

    useEffect(() => { fetchUsers(); }, []);

    const fetchUsers = async () => {
        setIsLoading(true);
        try {
            const response = await userService.getAllUsers();
            if (response.success) setUsers(response.data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await userService.createUser(formData);
            if (response.success) {
                alert('Tạo tài khoản thành công!');
                setIsModalOpen(false);
                setFormData({ email: '', password: '', role: 'franchisee' });
                fetchUsers();
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Có lỗi xảy ra');
        }
    };

    const handleToggleStatus = async (id, currentStatus) => {
        const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
        if (!confirm(`Bạn muốn chuyển trạng thái tài khoản này thành ${newStatus}?`)) return;
        
        try {
            const response = await userService.updateStatus(id, newStatus);
            if (response.success) {
                alert('Cập nhật trạng thái thành công!');
                fetchUsers();
            }
        } catch (error) {
            alert('Lỗi khi cập nhật trạng thái');
        }
    };

    const getRoleBadge = (role) => {
        switch(role) {
            case 'admin': return <span className="rounded-lg bg-purple-100 text-purple-700 px-2 py-1 text-xs font-bold flex items-center w-max"><ShieldAlert size={12} className="mr-1"/> Admin</span>;
            case 'accountant': return <span className="rounded-lg bg-blue-100 text-blue-700 px-2 py-1 text-xs font-bold flex items-center w-max"><Shield size={12} className="mr-1"/> Kế toán</span>;
            default: return <span className="rounded-lg bg-gray-100 text-gray-700 px-2 py-1 text-xs font-bold flex items-center w-max"><Users size={12} className="mr-1"/> Chủ cơ sở</span>;
        }
    };

    return (
        <MainLayout>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Quản lý Tài khoản</h1>
                    <p className="mt-2 text-sm text-gray-500">Thiết lập tài khoản và phân quyền cho hệ thống</p>
                </div>
                <button 
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center justify-center rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 transition-all shadow-sm"
                >
                    <Plus className="mr-2 h-4 w-4" /> Cấp tài khoản mới
                </button>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50/50 text-xs uppercase text-gray-500 font-semibold border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4">ID</th>
                                <th className="px-6 py-4">Email Đăng nhập</th>
                                <th className="px-6 py-4">Quyền hạn</th>
                                <th className="px-6 py-4">Trạng thái</th>
                                <th className="px-6 py-4 text-right">Khóa / Mở Khóa</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-400">Đang tải dữ liệu...</td></tr>
                            ) : (
                                users.map((user) => (
                                    <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-6 py-4 font-bold text-gray-900">#{user.id}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 font-medium text-gray-800">
                                                <Mail size={16} className="text-gray-400"/> {user.email}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{getRoleBadge(user.role)}</td>
                                        <td className="px-6 py-4">
                                            {user.status === 'active' 
                                                ? <span className="text-green-600 font-bold text-xs flex items-center"><CheckCircle size={14} className="mr-1"/> Hoạt động</span>
                                                : <span className="text-red-500 font-bold text-xs flex items-center"><PowerOff size={14} className="mr-1"/> Đã khóa</span>}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {user.role !== 'admin' && ( // Không cho tự khóa admin
                                                <button 
                                                    onClick={() => handleToggleStatus(user.id, user.status)}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${user.status === 'active' ? 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100' : 'bg-green-50 text-green-600 border-green-100 hover:bg-green-100'}`}
                                                >
                                                    {user.status === 'active' ? 'Khóa' : 'Mở khóa'}
                                                </button>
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
                            <h3 className="text-xl font-bold text-gray-900">Cấp tài khoản mới</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:bg-gray-100 p-2 rounded-full">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Email</label>
                                <input type="email" required value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900" placeholder="VD: daily01@gmail.com" />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Mật khẩu khởi tạo</label>
                                <input type="text" required value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900" placeholder="VD: 123456" />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-semibold text-gray-700">Quyền hạn</label>
                                <select value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})} className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900 bg-gray-50">
                                    <option value="franchisee">Chủ cơ sở (Franchisee)</option>
                                    <option value="accountant">Kế toán (Accountant)</option>
                                    <option value="admin">Quản trị viên (Admin)</option>
                                </select>
                            </div>
                            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Hủy</button>
                                <button type="submit" className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black">Tạo tài khoản</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}