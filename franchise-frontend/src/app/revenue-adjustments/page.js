'use client';
import { useState, useEffect } from 'react';
import { getAdjustments, processAdjustment } from '../../services/revenue.service';

export default function RevenueAdjustmentsPage() {
  const [adjustments, setAdjustments] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAdjustments = async () => {
    try {
      const res = await getAdjustments();
      if (res.success) setAdjustments(res.data);
    } catch (error) {
      alert('Lỗi lấy dữ liệu!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdjustments();
  }, []);

  const handleProcess = async (id, action) => {
    if (!confirm(`Bạn chắc chắn muốn ${action === 'Approved' ? 'DUYỆT' : 'TỪ CHỐI'} yêu cầu này?`)) return;
    
    try {
      const res = await processAdjustment(id, action);
      if (res.success) {
        alert(res.message);
        fetchAdjustments(); // Gọi lại hàm này để load lại bảng dữ liệu
      }
    } catch (error) {
      alert('Xử lý thất bại!');
    }
  };

  if (loading) return <div className="p-10">Đang tải dữ liệu...</div>;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Phê Duyệt Điều Chỉnh Doanh Thu</h1>
      
      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="w-full text-left">
          <thead className="bg-gray-100 border-b">
            <tr>
              <th className="p-4">Cửa Hàng</th>
              <th className="p-4">Ngày Báo Cáo</th>
              <th className="p-4">Doanh Thu Cũ</th>
              <th className="p-4 text-blue-600">Xin Đổi Thành</th>
              <th className="p-4">Lý Do</th>
              <th className="p-4">Trạng Thái</th>
              <th className="p-4">Hành Động</th>
            </tr>
          </thead>
          <tbody>
            {adjustments.length === 0 ? (
              <tr><td colSpan="7" className="p-4 text-center">Không có yêu cầu nào</td></tr>
            ) : (
              adjustments.map((item) => (
                <tr key={item.id} className="border-b hover:bg-gray-50">
                  <td className="p-4 font-semibold">{item.store_name}</td>
                  <td className="p-4">{new Date(item.report_date).toLocaleDateString('vi-VN')}</td>
                  <td className="p-4">{Number(item.old_gross_amount).toLocaleString()} đ</td>
                  <td className="p-4 font-bold text-blue-600">{Number(item.new_gross_amount).toLocaleString()} đ</td>
                  <td className="p-4 text-sm text-gray-600">{item.reason}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded text-sm ${
                      item.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                      item.status === 'Approved' ? 'bg-green-100 text-green-800' : 
                      'bg-red-100 text-red-800'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="p-4">
                    {item.status === 'Pending' && (
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleProcess(item.id, 'Approved')}
                          className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600"
                        >
                          Duyệt
                        </button>
                        <button 
                          onClick={() => handleProcess(item.id, 'Rejected')}
                          className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                        >
                          Từ chối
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
  );
}