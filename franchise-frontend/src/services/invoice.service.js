import axiosClient from './axiosClient';

const invoiceService = {
    // 1. Lấy danh sách hóa đơn
    getAllInvoices: () => {
        return axiosClient.get('/invoices');
    },
    
    // 2. Chốt sổ (Tạo hóa đơn mới)
    generateInvoice: (data) => {
        return axiosClient.post('/invoices/generate', data);
    },

    // 3. Gạch nợ (Đổi trạng thái thanh toán)
    updateStatus: (id, status) => {
        return axiosClient.put(`/invoices/${id}/status`, { status });
    }
};

export default invoiceService;