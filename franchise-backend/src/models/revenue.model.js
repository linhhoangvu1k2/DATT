const db = require('../config/db.config');

const Revenue = {
    // 1. Lấy tất cả doanh thu (Có phân quyền)
    findAll: async (userId, role) => {
        let query = `
            SELECT r.*, s.name as store_name 
            FROM revenues r
            JOIN stores s ON r.store_id = s.id
        `;
        let params = [];

        // Nếu là chủ cửa hàng, chỉ xem doanh thu của cửa hàng mình
        if (role === 'franchisee') {
            query += ` WHERE s.franchisee_id = ?`;
            params.push(userId);
        }

        query += ` ORDER BY r.report_date DESC`;

        const [rows] = await db.execute(query, params);
        return rows;
    },

    // 2. Tạo báo cáo doanh thu mới (Đã sửa SQL để nhận thêm cột)
    create: async (revenueData) => {
        const query = `
            INSERT INTO revenues (store_id, report_date, gross_amount, discount_amount, net_amount, fee_amount, note) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        const params = [
            revenueData.store_id, 
            revenueData.report_date, 
            revenueData.gross_amount,
            revenueData.discount_amount, // Mới
            revenueData.net_amount,      // Mới
            revenueData.fee_amount,      // Mới
            revenueData.note
        ];
        const [result] = await db.execute(query, params);
        return result;
    },

    // 3. Cập nhật doanh thu (Đã sửa SQL để nhận thêm cột)
    update: async (id, revenueData) => {
        const query = `
            UPDATE revenues 
            SET gross_amount = ?, discount_amount = ?, net_amount = ?, fee_amount = ?, note = ? 
            WHERE id = ? AND is_locked = FALSE
        `;
        const params = [
            revenueData.gross_amount, 
            revenueData.discount_amount, 
            revenueData.net_amount, 
            revenueData.fee_amount, 
            revenueData.note, 
            id
        ];
        const [result] = await db.execute(query, params);
        return result;
    },

    // --- CÁC HÀM TIỆN ÍCH DÙNG TRONG CONTROLLER ---

    // Kiểm tra quyền sở hữu cửa hàng
    checkStoreOwnership: async (storeId, franchiseeId) => {
        const query = `SELECT id FROM stores WHERE id = ? AND franchisee_id = ?`;
        const [rows] = await db.execute(query, [storeId, franchiseeId]);
        return rows.length > 0;
    },

    // Kiểm tra cửa hàng có hợp đồng Active không
    checkActiveContract: async (storeId) => {
        const query = `SELECT id FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`;
        const [rows] = await db.execute(query, [storeId]);
        return rows.length > 0;
    },

    // Lấy % phí của hợp đồng Active
    getContractFee: async (storeId) => {
        const query = `SELECT fee_percentage FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`;
        const [rows] = await db.execute(query, [storeId]);
        return rows.length > 0 ? rows[0].fee_percentage : 0;
    },

    // Lấy 1 bản ghi doanh thu theo ID
    findById: async (id) => {
        const query = `SELECT * FROM revenues WHERE id = ?`;
        const [rows] = await db.execute(query, [id]);
        return rows[0];
    },

    // Ghi Log Audit
    logAudit: async (userId, action, tableName, recordId, oldData, newData) => {
        const query = `INSERT INTO audit_logs (user_id, action, table_name, record_id, old_data, new_data) VALUES (?, ?, ?, ?, ?, ?)`;
        await db.execute(query, [
            userId, action, tableName, recordId, 
            JSON.stringify(oldData), JSON.stringify(newData)
        ]);
    },

    // --- BẮT ĐẦU: CÁC HÀM XỬ LÝ YÊU CẦU ĐIỀU CHỈNH DOANH THU ---

    // 6. Lấy danh sách yêu cầu điều chỉnh (Kèm thông tin cửa hàng và doanh thu cũ)
    getPendingAdjustments: async () => {
        const query = `
            SELECT ra.id, ra.revenue_id, ra.new_gross_amount, ra.reason, ra.status, ra.created_at,
                   r.report_date, r.gross_amount AS old_gross_amount,
                   s.name AS store_name
            FROM revenue_adjustments ra
            JOIN revenues r ON ra.revenue_id = r.id
            JOIN stores s ON r.store_id = s.id
            ORDER BY ra.created_at DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    },

    // 7. Tạo yêu cầu điều chỉnh mới (Dành cho Chủ cơ sở)
    createAdjustmentRequest: async (revenueId, newGrossAmount, reason) => {
        const query = `
            INSERT INTO revenue_adjustments (revenue_id, new_gross_amount, reason) 
            VALUES (?, ?, ?)
        `;
        const params = [revenueId, newGrossAmount, reason];
        const [result] = await db.execute(query, params);
        return result;
    },

    // 8. Xử lý Duyệt / Từ chối (Dành cho Admin - Sử dụng Transaction)
    processAdjustment: async (requestId, action) => {
        // Lấy 1 connection riêng từ pool để chạy Transaction
        const connection = await db.getConnection(); 
        
        try {
            await connection.beginTransaction();

            // 1. Cập nhật trạng thái yêu cầu (Thành Approved hoặc Rejected)
            const updateReqQuery = `UPDATE revenue_adjustments SET status = ? WHERE id = ?`;
            await connection.execute(updateReqQuery, [action, requestId]);

            // 2. Nếu Admin chọn "Duyệt" -> Tiến hành ghi đè doanh thu
            if (action === 'Approved') {
                // Lấy data từ yêu cầu ra
                const [adjustments] = await connection.execute(
                    `SELECT revenue_id, new_gross_amount FROM revenue_adjustments WHERE id = ?`,
                    [requestId]
                );
                
                if (adjustments.length > 0) {
                    const adj = adjustments[0];

                    // Lấy dữ liệu cũ để tính toán lại Net và Fee
                    const [oldRevenues] = await connection.execute(
                        `SELECT store_id, discount_amount FROM revenues WHERE id = ?`,
                        [adj.revenue_id]
                    );

                    if (oldRevenues.length > 0) {
                        const oldRev = oldRevenues[0];
                        
                        // Tính toán lại các con số
                        const gross = parseFloat(adj.new_gross_amount);
                        const discount = parseFloat(oldRev.discount_amount) || 0;
                        const net = gross - discount;

                        // Lấy % phí hiện tại của cửa hàng
                        const [contracts] = await connection.execute(
                            `SELECT fee_percentage FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`,
                            [oldRev.store_id]
                        );
                        const feePercentage = contracts.length > 0 ? contracts[0].fee_percentage : 0;
                        const fee = (net * feePercentage) / 100;

                        // Ghi đè vào bảng revenues (Trigger DB sẽ tự động bắt vụ này để ghi Log)
                        const updateRevQuery = `
                            UPDATE revenues 
                            SET gross_amount = ?, net_amount = ?, fee_amount = ? 
                            WHERE id = ?
                        `;
                        await connection.execute(updateRevQuery, [gross, net, fee, adj.revenue_id]);
                    }
                }
            }

            // Chốt sổ giao dịch
            await connection.commit();
            return true;
        } catch (error) {
            // Có lỗi -> Hoàn tác mọi thứ
            await connection.rollback();
            throw error;
        } finally {
            // Trả lại connection cho pool
            connection.release();
        }
    }
    // --- KẾT THÚC: CÁC HÀM XỬ LÝ YÊU CẦU ĐIỀU CHỈNH DOANH THU ---
};

module.exports = Revenue;