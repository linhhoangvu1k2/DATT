const Contract = require('../models/contract.model');

const contractController = {
    // API: Tạo hợp đồng mới
    createContract: async (req, res) => {
        try {
            const { store_id, start_date, end_date, fee_percentage, status } = req.body;

            // 1. Validate dữ liệu rỗng
            if (!store_id || !start_date || !end_date || fee_percentage === undefined) {
                return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đủ thông tin!' });
            }

            // 2. KHIÊN LOGIC CƠ BẢN: Ngày kết thúc phải sau ngày bắt đầu
            if (new Date(start_date) >= new Date(end_date)) {
                return res.status(400).json({ success: false, message: 'LỖI: Ngày kết thúc phải lớn hơn ngày bắt đầu!' });
            }

            // 3. KHIÊN THỜI GIAN: Chống chồng chéo với Hợp đồng hiện tại
            if (typeof Contract.getActiveEndDate === 'function') {
                const activeEndDate = await Contract.getActiveEndDate(store_id);
                
                if (activeEndDate) {
                    if (new Date(start_date) <= new Date(activeEndDate)) {
                        const formattedEndDate = new Date(activeEndDate).toLocaleDateString('vi-VN');
                        return res.status(400).json({ 
                            success: false, 
                            message: `TỪ CHỐI: Cửa hàng đang có hợp đồng đến ngày ${formattedEndDate}. Hợp đồng gia hạn bắt buộc phải có Ngày bắt đầu SAU ngày này!` 
                        });
                    }
                }
            }

            // 4. LỚP KHIÊN: CHỐNG TRÙNG VÀ CHẶN NGÀY TƯƠNG LAI NẾU LÀ ACTIVE
            if (status === 'Active') {
                const startDateObj = new Date(start_date);
                startDateObj.setHours(0, 0, 0, 0);
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (startDateObj > today) {
                    return res.status(400).json({ 
                        success: false, 
                        message: 'LỖI: Không thể tạo hợp đồng Hiệu lực (Active) với ngày bắt đầu trong tương lai. Vui lòng đổi sang trạng thái Bản nháp (Draft) hoặc chọn ngày bắt đầu là hôm nay!' 
                    });
                }

                const hasActive = await Contract.checkActiveContract(store_id);
                if (hasActive) {
                    return res.status(400).json({ success: false, message: 'LỖI: Cửa hàng đang có hợp đồng Hiệu lực. Không thể tạo thêm hợp đồng Active!' });
                }
            }

            // 5. LỚP KHIÊN: CHỐNG SPAM BẢN NHÁP (DRAFT)
            if (status === 'Draft') {
                const hasDraft = await Contract.checkDraftContract(store_id);
                if (hasDraft) {
                    return res.status(400).json({ success: false, message: 'LỖI: Cửa hàng này ĐANG CÓ 1 bản nháp chờ duyệt rồi. Vui lòng xử lý bản nháp đó thay vì tạo mới!' });
                }
            }

            // Vượt qua các ải -> Lưu vào DB
            const result = await Contract.create({ store_id, start_date, end_date, fee_percentage, status });
            
            res.status(201).json({
                success: true,
                message: 'Tạo hợp đồng thành công!',
                data: { contract_id: result.insertId, store_id, fee_percentage }
            });
        } catch (error) {
            console.error('Lỗi khi tạo hợp đồng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API: Lấy danh sách
    getAllContracts: async (req, res) => {
        try {
            const contracts = await Contract.findAll(req.user.id, req.user.role);
            res.status(200).json({ success: true, data: contracts });
        } catch (error) {
            console.error('Lỗi khi lấy hợp đồng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API: Đổi trạng thái hợp đồng (KHIÊN BẢO VỆ KÉP)
    updateContractStatus: async (req, res) => {
        try {
            const contractId = req.params.id;
            const { status } = req.body;
            
            if (status === 'Active') {
                const currentContract = await Contract.findById(contractId);
                
                if (!currentContract) {
                    return res.status(404).json({ success: false, message: 'Không tìm thấy hợp đồng!' });
                }

                // --- 1. CHẶN NẾU CHƯA ĐẾN NGÀY KÍCH HOẠT ---
                const startDate = new Date(currentContract.start_date);
                startDate.setHours(0, 0, 0, 0);
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (startDate > today) {
                    const formatStart = `${startDate.getDate().toString().padStart(2, '0')}/${(startDate.getMonth() + 1).toString().padStart(2, '0')}/${startDate.getFullYear()}`;
                    return res.status(400).json({ 
                        success: false, 
                        message: `TỪ CHỐI DUYỆT: Hợp đồng này quy định ngày bắt đầu là ${formatStart}. Chưa đến thời hạn để kích hoạt!` 
                    });
                }

                // --- 2. BẮT ĐẦU VÁ LỖI: CHẶN DUYỆT TRÙNG ACTIVE ---
                const hasActive = await Contract.checkActiveContract(currentContract.store_id);
                
                if (hasActive) {
                    return res.status(400).json({ 
                        success: false, 
                        message: 'TỪ CHỐI DUYỆT: Cửa hàng này ĐANG CÓ hợp đồng Hiệu lực. Vui lòng thanh lý hợp đồng cũ trước!' 
                    });
                }
            }

            // Thực thi cập nhật
            await Contract.updateStatus(contractId, status);
            
            res.status(200).json({ success: true, message: `Đã chuyển trạng thái hợp đồng thành ${status}` });
        } catch (error) {
            console.error('Lỗi khi đổi trạng thái hợp đồng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API: Xóa hợp đồng (CHỈ DÀNH CHO BẢN NHÁP)
    deleteContract: async (req, res) => {
        try {
            const contractId = req.params.id;
            const db = require('../config/db.config');

            const [rows] = await db.execute('SELECT status FROM contracts WHERE id = ?', [contractId]);
            if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy hợp đồng' });
            
            if (rows[0].status !== 'Draft') {
                return res.status(400).json({ success: false, message: 'TỐI KỴ: Chỉ được phép xóa hợp đồng ở trạng thái Bản nháp (Draft)!' });
            }

            await db.execute('DELETE FROM contracts WHERE id = ?', [contractId]);
            res.status(200).json({ success: true, message: 'Đã xóa bản nháp thành công!' });
        } catch (error) {
            console.error('Lỗi khi xóa hợp đồng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API: Sửa thông tin hợp đồng (CHỈ DÀNH CHO BẢN NHÁP)
    updateContract: async (req, res) => {
        try {
            const contractId = req.params.id;
            const { store_id, start_date, end_date, fee_percentage } = req.body;
            const db = require('../config/db.config');

            const [rows] = await db.execute('SELECT status FROM contracts WHERE id = ?', [contractId]);
            if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy hợp đồng' });
            
            if (rows[0].status !== 'Draft') {
                return res.status(400).json({ success: false, message: 'TỐI KỴ: Chỉ được phép chỉnh sửa khi hợp đồng còn là Bản nháp (Draft)!' });
            }

            if (new Date(start_date) >= new Date(end_date)) {
                return res.status(400).json({ success: false, message: 'LỖI: Ngày kết thúc phải lớn hơn ngày bắt đầu!' });
            }

            await db.execute(
                'UPDATE contracts SET store_id = ?, start_date = ?, end_date = ?, fee_percentage = ? WHERE id = ?',
                [store_id, start_date, end_date, fee_percentage, contractId]
            );

            res.status(200).json({ success: true, message: 'Cập nhật bản nháp thành công!' });
        } catch (error) {
            console.error('Lỗi khi sửa hợp đồng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }
};

module.exports = contractController;