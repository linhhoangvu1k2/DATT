const Revenue = require('../models/revenue.model');
const xlsx = require('xlsx');

const revenueController = {
    // HÀM GET ALL
    getAllRevenues: async (req, res) => {
        try {
            const userId = req.user.id;
            const role = req.user.role;
            const revenues = await Revenue.findAll(userId, role);
            res.status(200).json({ success: true, data: revenues });
        } catch (error) {
            console.error('Lỗi lấy danh sách doanh thu:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // HÀM CREATE: CÓ TÍNH KHUYẾN MÃI VÀ TỰ ĐỘNG TÍNH PHÍ
    createRevenue: async (req, res) => {
        try {
            const { store_id, report_date, gross_amount, discount_amount, note } = req.body;

            if (!store_id || !report_date || gross_amount === undefined) {
                return res.status(400).json({ success: false, message: 'Cung cấp đủ thông tin bắt buộc' });
            }

            // --- BẮT ĐẦU: KHIÊN CHẶN "DU HÀNH TƯƠNG LAI" ---
            const reportDateObj = new Date(report_date);
            const todayObj = new Date();
            
            // Xóa giờ phút giây để so sánh đúng cái NGÀY thôi
            todayObj.setHours(0, 0, 0, 0); 
            reportDateObj.setHours(0, 0, 0, 0);

            if (reportDateObj > todayObj) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'LỖI: Khách không thể báo cáo doanh thu cho một ngày trong tương lai!' 
                });
            }
            // --- KẾT THÚC KHIÊN ---

            if (req.user.role === 'franchisee') {
                const isOwner = await Revenue.checkStoreOwnership(store_id, req.user.id);
                if (!isOwner) return res.status(403).json({ success: false, message: 'Từ chối quyền truy cập!' });
            }
            const hasActiveContract = await Revenue.checkActiveContract(store_id);
            if (!hasActiveContract) return res.status(403).json({ success: false, message: 'Cửa hàng không có hợp đồng Active!' });

            // --- BẮT ĐẦU: TÍNH TOÁN TÀI CHÍNH ---
            const discount = parseFloat(discount_amount) || 0;
            const gross = parseFloat(gross_amount);
            const net = gross - discount;

            // Lấy % phí từ Hợp đồng đang Active
            const feePercentage = await Revenue.getContractFee(store_id);
            const fee = (net * feePercentage) / 100; // Công thức: Phí = Net * %
            // --- KẾT THÚC TÍNH TOÁN ---

            const query = `INSERT INTO revenues (store_id, report_date, gross_amount, discount_amount, net_amount, fee_amount, note) VALUES (?, ?, ?, ?, ?, ?, ?)`;
            const db = require('../config/db.config');
            await db.execute(query, [store_id, report_date, gross, discount, net, fee, note]);

            res.status(201).json({ success: true, message: 'Báo cáo doanh thu thành công!' });
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({ success: false, message: `Ngày ${req.body.report_date} đã báo cáo!` });
            }
            console.error(error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // HÀM UPDATE: CHO PHÉP SỬA VÀ TỰ ĐỘNG GHI LOG
    updateRevenue: async (req, res) => {
        try {
            const revenueId = req.params.id;
            const { gross_amount, discount_amount, note } = req.body;
            const userId = req.user.id;

            // 1. Lấy dữ liệu cũ để so sánh
            const oldRecord = await Revenue.findById(revenueId);
            if (!oldRecord) {
                return res.status(404).json({ success: false, message: 'Không tìm thấy bản ghi doanh thu!' });
            }

            // --- BẮT ĐẦU: KHIÊN KHÓA CHỐT SỔ (Chặn sửa khi đã có Hóa đơn) ---
            const reportMonth = new Date(oldRecord.report_date).toISOString().slice(0, 7); // Ra định dạng 'YYYY-MM'
            const Invoice = require('../models/invoice.model'); 
            
            if (typeof Invoice.checkInvoiceExists === 'function') {
                const isLocked = await Invoice.checkInvoiceExists(oldRecord.store_id, reportMonth);
                if (isLocked) {
                    return res.status(403).json({ 
                        success: false, 
                        message: `LỖI TÀI CHÍNH: Kỳ kế toán ${reportMonth} đã được chốt sổ và xuất hóa đơn. Bạn không được phép chỉnh sửa dữ liệu của kỳ này nữa!` 
                    });
                }
            }
            // --- KẾT THÚC KHIÊN ---

            // 2. Tính toán lại số liệu mới
            const discount = parseFloat(discount_amount) || 0;
            const gross = parseFloat(gross_amount);
            const net = gross - discount;
            const feePercentage = await Revenue.getContractFee(oldRecord.store_id);
            const fee = (net * feePercentage) / 100;

            const newData = { gross_amount: gross, discount_amount: discount, net_amount: net, fee_amount: fee, note };

            // 3. Lưu vào bảng Revenues
            const query = `UPDATE revenues SET gross_amount=?, discount_amount=?, net_amount=?, fee_amount=?, note=? WHERE id=?`;
            const db = require('../config/db.config');
            await db.execute(query, [gross, discount, net, fee, note, revenueId]);

            // 4. GHI LOG (CAMERA AN NINH)
            if (typeof Revenue.logAudit === 'function') {
                await Revenue.logAudit(userId, 'UPDATE_REVENUE', 'revenues', revenueId, oldRecord, newData);
            }

            res.status(200).json({ success: true, message: 'Cập nhật doanh thu thành công và đã ghi Log!' });
        } catch (error) {
            console.error('Lỗi khi cập nhật doanh thu:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API MỚI: Import Excel (Đã tích hợp Ràng buộc)
    importExcel: async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ success: false, message: 'Vui lòng đính kèm file Excel!' });
            }

            // 1. Đọc file Excel từ bộ nhớ đệm
            const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
            const sheetName = workbook.SheetNames[0]; 
            const worksheet = workbook.Sheets[sheetName];

            // 2. Chuyển đổi dữ liệu sheet thành mảng JSON
            const data = xlsx.utils.sheet_to_json(worksheet);

            if (data.length === 0) {
                return res.status(400).json({ success: false, message: 'File Excel không có dữ liệu!' });
            }

            let successCount = 0;
            let errorList = [];

            // 3. Lặp qua từng dòng để lưu vào DB
            for (let i = 0; i < data.length; i++) {
                const row = data[i];
                
                const store_id = row['Store_ID'];
                let rawDate = row['Date']; 
                const gross_amount = row['Gross_Amount'];
                const discount_amount = row['Discount_Amount'] || 0;
                const note = row['Note'] || 'Import từ Excel';

                // --- BẮT ĐẦU FIX LỖI DATE EXCEL ---
                let report_date = null;
                
                if (typeof rawDate === 'number') {
                    const dateObj = new Date(Math.round((rawDate - 25569) * 86400 * 1000));
                    report_date = dateObj.toISOString().split('T')[0]; 
                } else if (typeof rawDate === 'string') {
                    report_date = rawDate; 
                }
                // --- KẾT THÚC FIX LỖI DATE ---

                if (!store_id || !report_date || gross_amount === undefined) {
                    errorList.push(`Dòng ${i + 2}: Thiếu dữ liệu bắt buộc (hoặc sai format ngày).`);
                    continue; 
                }

                // --- BẮT ĐẦU: KHIÊN CHẶN "DU HÀNH TƯƠNG LAI" TRONG EXCEL ---
                const reportDateObj = new Date(report_date);
                const todayObj = new Date();
                todayObj.setHours(0, 0, 0, 0); 
                reportDateObj.setHours(0, 0, 0, 0);

                if (reportDateObj > todayObj) {
                    errorList.push(`Dòng ${i + 2}: Bỏ qua - Ngày báo cáo (${report_date}) không được nằm trong tương lai.`);
                    continue;
                }
                // --- KẾT THÚC KHIÊN ---

                // --- BẮT ĐẦU KHIÊN BẢO VỆ CHỦ SỞ HỮU TRONG IMPORT ---
                if (req.user.role === 'franchisee') {
                    const isOwner = await Revenue.checkStoreOwnership(store_id, req.user.id);
                    if (!isOwner) {
                        errorList.push(`Dòng ${i + 2}: Bỏ qua - Bạn không có quyền báo cáo cho ID ${store_id}.`);
                        continue;
                    }
                }
                // --- KẾT THÚC KHIÊN BẢO VỆ ---

                // --- BẮT ĐẦU: RÀNG BUỘC HỢP ĐỒNG VÀ TÍNH PHÍ TRONG IMPORT ---
                const hasActiveContract = await Revenue.checkActiveContract(store_id);
                if (!hasActiveContract) {
                    errorList.push(`Dòng ${i + 2}: Bỏ qua - Cửa hàng ID ${store_id} không có Hợp đồng Active!`);
                    continue;
                }

                const discount = parseFloat(discount_amount);
                const gross = parseFloat(gross_amount);
                const net = gross - discount;
                const feePercentage = await Revenue.getContractFee(store_id);
                const fee = (net * feePercentage) / 100;
                // --- KẾT THÚC RÀNG BUỘC VÀ TÍNH TOÁN ---

                try {
                    const query = `INSERT INTO revenues (store_id, report_date, gross_amount, discount_amount, net_amount, fee_amount, note) VALUES (?, ?, ?, ?, ?, ?, ?)`;
                    const db = require('../config/db.config');
                    await db.execute(query, [store_id, report_date, gross, discount, net, fee, note]);
                    successCount++;
                } catch (err) {
                    if (err.code === 'ER_DUP_ENTRY') {
                        errorList.push(`Dòng ${i + 2}: Ngày ${report_date} của cửa hàng ${store_id} đã tồn tại.`);
                    } else {
                        errorList.push(`Dòng ${i + 2}: Lỗi MySQL - ${err.message}`);
                    }
                }
            }

            res.status(200).json({
                success: true,
                message: 'Quá trình import hoàn tất',
                data: {
                    total_rows: data.length,
                    success_inserted: successCount,
                    errors: errorList
                }
            });

        } catch (error) {
            console.error('Lỗi khi import Excel:', error);
            res.status(500).json({ success: false, message: 'Lỗi server khi đọc file Excel' });
        }
    }, 

    // API: Xuất dữ liệu ra file Excel
    exportExcel: async (req, res) => {
        try {
            const userId = req.user.id;
            const role = req.user.role;
            
            // Lấy toàn bộ dữ liệu theo quyền (Admin lấy hết, Franchisee lấy của họ)
            const revenues = await Revenue.findAll(userId, role);

            if (revenues.length === 0) {
                return res.status(404).json({ success: false, message: 'Không có dữ liệu để xuất!' });
            }

            // 1. Chuyển đổi Data từ Database sang định dạng tiếng Việt cho Excel
            const excelData = revenues.map((rev, index) => ({
                'STT': index + 1,
                'Cơ sở': rev.store_name,
                'Ngày báo cáo': new Date(rev.report_date).toLocaleDateString('vi-VN'),
                'Doanh thu Gross (VNĐ)': Number(rev.gross_amount),
                'Khuyến mãi (VNĐ)': Number(rev.discount_amount || 0),
                'Thực thu Net (VNĐ)': Number(rev.net_amount),
                'Phí hệ thống (VNĐ)': Number(rev.fee_amount),
                'Ghi chú': rev.note || ''
            }));

            // 2. Tạo file Excel bằng thư viện xlsx
            const worksheet = xlsx.utils.json_to_sheet(excelData);
            
            // Tự động căn chỉnh độ rộng cột cho đẹp
            const wscols = [
                { wch: 5 },  // STT
                { wch: 25 }, // Cơ sở
                { wch: 15 }, // Ngày báo cáo
                { wch: 20 }, // Gross
                { wch: 20 }, // Khuyến mãi
                { wch: 20 }, // Net
                { wch: 20 }, // Phí
                { wch: 30 }  // Ghi chú
            ];
            worksheet['!cols'] = wscols;

            const workbook = xlsx.utils.book_new();
            xlsx.utils.book_append_sheet(workbook, worksheet, 'BaoCaoDoanhThu');

            // 3. Ghi ra Buffer và gửi về Frontend
            const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

            // Set Header để trình duyệt hiểu đây là file tải về
            res.setHeader('Content-Disposition', 'attachment; filename="BaoCao_DoanhThu.xlsx"');
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            
            res.send(buffer);
        } catch (error) {
            console.error('Lỗi khi xuất Excel:', error);
            res.status(500).json({ success: false, message: 'Lỗi server khi tạo file Excel' });
        }
    },

    // --- BẮT ĐẦU: API ĐIỀU CHỈNH DOANH THU ---

    // Lấy danh sách yêu cầu (Cho Admin)
    getAdjustments: async (req, res) => {
        try {
            // Bạn có thể check phân quyền ở đây: if (req.user.role !== 'admin') return...
            const adjustments = await Revenue.getPendingAdjustments();
            res.status(200).json({ success: true, data: adjustments });
        } catch (error) {
            console.error('Lỗi lấy danh sách yêu cầu điều chỉnh:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // Gửi yêu cầu điều chỉnh (Cho Chủ cơ sở)
    requestAdjustment: async (req, res) => {
        try {
            const { revenue_id, new_gross_amount, reason } = req.body;

            if (!revenue_id || new_gross_amount === undefined || !reason) {
                return res.status(400).json({ success: false, message: 'Cung cấp đủ thông tin bắt buộc' });
            }

            // (Optional: Nên thêm hàm check xem doanh thu này có bị khóa chốt sổ chưa giống hàm Update)

            await Revenue.createAdjustmentRequest(revenue_id, new_gross_amount, reason);
            res.status(201).json({ success: true, message: 'Đã gửi yêu cầu điều chỉnh chờ Admin duyệt!' });
        } catch (error) {
            console.error('Lỗi gửi yêu cầu điều chỉnh:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // Xử lý duyệt/từ chối (Cho Admin)
    processAdjustment: async (req, res) => {
        try {
            const requestId = req.params.id;
            const { action } = req.body; // Bắt buộc là 'Approved' hoặc 'Rejected'

            if (!['Approved', 'Rejected'].includes(action)) {
                return res.status(400).json({ success: false, message: 'Hành động không hợp lệ' });
            }

            await Revenue.processAdjustment(requestId, action);
            
            res.status(200).json({ 
                success: true, 
                message: `Đã ${action === 'Approved' ? 'duyệt' : 'từ chối'} yêu cầu thành công!` 
            });
        } catch (error) {
            console.error('Lỗi xử lý yêu cầu điều chỉnh:', error);
            res.status(500).json({ success: false, message: 'Lỗi hệ thống khi xử lý' });
        }
    }
    // --- KẾT THÚC: API ĐIỀU CHỈNH DOANH THU ---
};

module.exports = revenueController;