const Store = require('../models/store.model');

const storeController = {
    // API: Tạo cửa hàng mới
    createStore: async (req, res) => {
        try {
            const { franchisee_id, name, address, status } = req.body;

            // Validate cơ bản
            if (!franchisee_id || !name || !address) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Vui lòng cung cấp đủ thông tin: franchisee_id, name, address' 
                });
            }

            // --- BẮT ĐẦU: RÀNG BUỘC CHỐNG TRÙNG TÊN ---
            const StoreModel = require('../models/store.model'); // Đảm bảo đã gọi Model
            const isExist = await StoreModel.checkNameExist(name);
            if (isExist) {
                return res.status(400).json({ 
                    success: false, 
                    message: `Từ chối: Tên cửa hàng "${name}" đã tồn tại trong hệ thống, vui lòng chọn tên khác!` 
                });
            }
            // --- KẾT THÚC: RÀNG BUỘC CHỐNG TRÙNG TÊN ---

            const result = await Store.create({ franchisee_id, name, address, status });
            
            res.status(201).json({
                success: true,
                message: 'Tạo cửa hàng thành công!',
                data: {
                    store_id: result.insertId,
                    name,
                    address
                }
            });
        } catch (error) {
            console.error('Lỗi khi tạo cửa hàng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },


    // MỚI: Cập nhật thông tin cửa hàng
    updateStore: async (req, res) => {
        try {
            const storeId = req.params.id;
            const { name, address } = req.body;

            if (!name || !address) {
                return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ tên và địa chỉ' });
            }

            const StoreModel = require('../models/store.model');
            const isExist = await StoreModel.checkNameExist(name, storeId);
            if (isExist) {
                return res.status(400).json({ success: false, message: 'Tên cửa hàng đã tồn tại!' });
            }

            await StoreModel.update(storeId, { name, address });
            res.status(200).json({ success: true, message: 'Cập nhật cửa hàng thành công!' });
        } catch (error) {
            console.error('Lỗi khi sửa cửa hàng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    // API: Lấy danh sách cửa hàng (Đã nâng cấp)
    getAllStores: async (req, res) => {
        try {
            // Lấy thông tin user đang đăng nhập từ Middleware
            const userId = req.user.id;
            const role = req.user.role;

            const stores = await Store.findAll(userId, role);
            
            res.status(200).json({
                success: true,
                data: stores
            });
        } catch (error) {
            console.error('Lỗi khi lấy danh sách cửa hàng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }, 


    // API: Đổi trạng thái cửa hàng (Đã fix lỗi tính nhất quán dữ liệu)
    updateStoreStatus: async (req, res) => {
        try {
            const storeId = req.params.id;
            const { status } = req.body;
            
            // 1. Cập nhật trạng thái Cửa hàng
            const Store = require('../models/store.model');
            await Store.updateStatus(storeId, status);
            
            // --- BẮT ĐẦU VÁ LỖI LOGIC HỢP ĐỒNG ---
            // 2. Nếu cửa hàng bị Ngừng hoạt động (Inactive), tự động Thanh lý hợp đồng của nó
            if (status === 'Inactive') {
                const db = require('../config/db.config'); 
                // Câu lệnh SQL: Tìm các hợp đồng của cửa hàng này đang Active và đổi thành Terminated
                const query = `
                    UPDATE contracts 
                    SET status = 'Terminated' 
                    WHERE store_id = ? AND status = 'Active'
                `;
                await db.execute(query, [storeId]);
            }
            // --- KẾT THÚC VÁ LỖI ---
            
            res.status(200).json({ 
                success: true, 
                message: `Đã đóng cửa hàng và tự động thanh lý các hợp đồng liên quan!` 
            });
        } catch (error) {
            console.error('Lỗi khi đổi trạng thái cửa hàng:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }
};

module.exports = storeController;