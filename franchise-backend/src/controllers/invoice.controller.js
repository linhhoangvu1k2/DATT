const Invoice = require('../models/invoice.model');

const invoiceController = {
    // 1. API: Nút bấm Chốt sổ (Chỉ Kế toán/Admin dùng)
    generateInvoice: async (req, res) => {
        try {
            const { store_id, month } = req.body; // month định dạng 'YYYY-MM' (VD: '2026-02')

            if (!store_id || !month) {
                return res.status(400).json({ success: false, message: 'Vui lòng chọn cửa hàng và tháng cần chốt sổ!' });
            }

            // TÌM CONTRACT ACTIVE CỦA CỬA HÀNG ĐỂ GẮN VÀO HÓA ĐƠN
            const contractId = await Invoice.getActiveContractId(store_id);
            if (!contractId) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'LỖI: Cửa hàng này hiện không có hợp đồng Hiệu lực, không thể xuất hóa đơn!' 
                });
            }

            // KHIÊN BẢO VỆ: Chống chốt sổ 2 lần trong 1 tháng
            const isExists = await Invoice.checkInvoiceExists(store_id, month);
            if (isExists) {
                return res.status(400).json({ 
                    success: false, 
                    message: `LỖI: Cửa hàng này đã được chốt sổ cho kỳ ${month} rồi. Không thể xuất hóa đơn đè lên nhau!` 
                });
            }

            // GỌI MODEL TÍNH TIỀN CỦA THÁNG
            const monthlyData = await Invoice.calculateMonthlyData(store_id, month);
            
            // Nếu tháng đó cửa hàng lười biếng, không báo cáo đồng doanh thu nào
            if (!monthlyData.total_revenue || monthlyData.total_revenue === 0) {
                return res.status(400).json({ 
                    success: false, 
                    message: `Kỳ ${month} cửa hàng chưa có dữ liệu doanh thu nào, không thể chốt sổ!` 
                });
            }

            // TẠO HÓA ĐƠN VỚI CẤU TRÚC DB CỦA BẠN
            const invoiceData = {
                contract_id: contractId,
                billing_period: month,
                total_revenue: monthlyData.total_revenue,
                total_fee: monthlyData.total_fee
            };

            await Invoice.create(invoiceData);

            res.status(201).json({ 
                success: true, 
                message: `Chốt sổ kỳ ${month} thành công! Số tiền phí hệ thống: ${monthlyData.total_fee}` 
            });

        } catch (error) {
            console.error('Lỗi khi chốt sổ:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // 2. Lấy danh sách hóa đơn
    getAllInvoices: async (req, res) => {
        try {
            const invoices = await Invoice.findAll(req.user.id, req.user.role);
            res.status(200).json({ success: true, data: invoices });
        } catch (error) {
            console.error('Lỗi tải hóa đơn:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // 3. Đánh dấu đã thu tiền (Gạch nợ) - Khớp với route updateInvoiceStatus của bạn
    updateInvoiceStatus: async (req, res) => {
        try {
            const invoiceId = req.params.id;
            const { status } = req.body; // Có thể truyền 'Paid' từ Frontend lên
            
            await Invoice.updateStatus(invoiceId, status);
            res.status(200).json({ success: true, message: `Đã chuyển trạng thái hóa đơn thành ${status}!` });
        } catch (error) {
            console.error('Lỗi cập nhật thanh toán:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }
};

module.exports = invoiceController;