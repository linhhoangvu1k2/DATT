const db = require('../config/db.config');

const Contract = {
    // Thêm mới hợp đồng
    create: async (contractData) => {
        const query = `
            INSERT INTO contracts (store_id, start_date, end_date, fee_percentage, status) 
            VALUES (?, ?, ?, ?, ?)
        `;
        const values = [
            contractData.store_id, 
            contractData.start_date, 
            contractData.end_date, 
            contractData.fee_percentage, 
            contractData.status || 'Draft'
        ];
        
        const [result] = await db.execute(query, values);
        return result;
    },

    // Kiểm tra xem cửa hàng có đang có hợp đồng Active không
    checkActiveContract: async (storeId) => {
        const query = `SELECT id FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`;
        const [rows] = await db.execute(query, [storeId]);
        return rows.length > 0;
    },

    // Lấy danh sách hợp đồng (Đã có phân quyền)
    findAll: async (userId, role) => {
        let query = `
            SELECT c.id, c.store_id, c.start_date, c.end_date, c.fee_percentage, c.status, s.name as store_name
            FROM contracts c
            JOIN stores s ON c.store_id = s.id
        `;
        const values = [];

        // Nếu là chủ cửa hàng, chỉ lấy hợp đồng của các cửa hàng thuộc về họ
        if (role === 'franchisee') {
            query += ` WHERE s.franchisee_id = ?`;
            values.push(userId);
        }

        query += ` ORDER BY c.created_at DESC`;
        const [rows] = await db.execute(query, values);
        return rows;
    }, 

    // Cập nhật trạng thái hợp đồng (Dùng để Thanh lý)
    updateStatus: async (id, status) => {
        const query = `UPDATE contracts SET status = ? WHERE id = ?`;
        const [result] = await db.execute(query, [status, id]);
        return result;
    }, 

    // Kiểm tra xem cửa hàng này đã có bản Nháp (Draft) nào chưa
    checkDraftContract: async (store_id) => {
        const query = `SELECT id FROM contracts WHERE store_id = ? AND status = 'Draft' LIMIT 1`;
        const [rows] = await db.execute(query, [store_id]);
        return rows.length > 0;
    }, 

    // --- THÊM HÀM NÀY VÀO CUỐI: Tìm thông tin 1 hợp đồng cụ thể ---
    findById: async (id) => {
        const query = `SELECT * FROM contracts WHERE id = ?`;
        const [rows] = await db.execute(query, [id]);
        return rows[0];
    }, 

    // THÊM HÀM NÀY: Lấy ngày kết thúc của hợp đồng Đang hiệu lực
    getActiveEndDate: async (store_id) => {
        const query = `SELECT end_date FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`;
        const [rows] = await db.execute(query, [store_id]);
        return rows.length > 0 ? rows[0].end_date : null;
    }
};

module.exports = Contract;