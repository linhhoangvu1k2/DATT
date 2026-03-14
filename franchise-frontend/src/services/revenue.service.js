import axiosClient from './axiosClient';

const revenueService = {
    getAllRevenues: () => {
        return axiosClient.get('/revenues');
    },
    
    createRevenue: (data) => {
        return axiosClient.post('/revenues', data);
    },
    
    importExcel: (file) => {
        const formData = new FormData();
        formData.append('file', file);
        return axiosClient.post('/revenues/import', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    },

    // THỦ PHẠM NẰM Ở ĐÂY: Bắt buộc phải có chữ "return" nhé!
    updateRevenue: (id, data) => {
        return axiosClient.put(`/revenues/${id}`, data);
    },

    // THÊM HÀM NÀY: Gọi API và ép kiểu trả về là dạng File (Blob)
    exportExcel: () => {
        return axiosClient.get('/revenues/export', { responseType: 'blob' });
    },

    // =========================================================
    // --- CÁC HÀM MỚI: QUẢN LÝ YÊU CẦU ĐIỀU CHỈNH DOANH THU ---
    // =========================================================

    // 1. Lấy danh sách các yêu cầu đang chờ duyệt (Dành cho Admin)
    getAdjustments: () => {
        return axiosClient.get('/revenues/adjustments');
    },

    // 2. Gửi yêu cầu xin chỉnh sửa doanh thu (Dành cho Chủ cơ sở)
    // data bao gồm: { revenue_id, new_gross_amount, reason }
    requestAdjustment: (data) => {
        return axiosClient.post('/revenues/adjustments', data);
    },

    // 3. Phê duyệt hoặc Từ chối yêu cầu (Dành cho Admin)
    // action: 'Approved' hoặc 'Rejected'
    processAdjustment: (id, action) => {
        return axiosClient.put(`/revenues/adjustments/${id}`, { action });
    }
};

export default revenueService;