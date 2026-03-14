const db = require('../config/db.config');

const Invoice = {
    // 1. Kiểm tra xem tháng này cửa hàng đã bị chốt sổ chưa (Chống chốt sổ 2 lần)
    checkInvoiceExists: async (store_id, billing_period) => {
        const query = `
            SELECT i.id 
            FROM invoices i
            JOIN contracts c ON i.contract_id = c.id
            WHERE c.store_id = ? AND i.billing_period = ? LIMIT 1
        `;
        const [rows] = await db.execute(query, [store_id, billing_period]);
        return rows.length > 0;
    },

    // 2. Tính tổng doanh thu (Net) và phí của cửa hàng trong 1 tháng
    calculateMonthlyData: async (store_id, billing_period) => {
        const query = `
            SELECT 
                IFNULL(SUM(net_amount), 0) as total_revenue, 
                IFNULL(SUM(fee_amount), 0) as total_fee
            FROM revenues
            WHERE store_id = ? AND DATE_FORMAT(report_date, '%Y-%m') = ?
        `;
        const [[result]] = await db.execute(query, [store_id, billing_period]);
        return result;
    },

    // THÊM: Lấy mã Hợp đồng Đang hiệu lực để gắn vào Hóa đơn
    getActiveContractId: async (store_id) => {
        const query = `SELECT id FROM contracts WHERE store_id = ? AND status = 'Active' LIMIT 1`;
        const [rows] = await db.execute(query, [store_id]);
        return rows.length > 0 ? rows[0].id : null;
    },

    // 3. Tạo hóa đơn mới
    create: async (data) => {
        const query = `
            INSERT INTO invoices (contract_id, billing_period, total_revenue, total_fee, status) 
            VALUES (?, ?, ?, ?, 'Issued') 
        `; // <--- Đổi thành 'Issued'
        const values = [
            data.contract_id, 
            data.billing_period, 
            data.total_revenue, 
            data.total_fee
        ];
        
        const [result] = await db.execute(query, values);
        return result;
    },

    // 4. Lấy danh sách hóa đơn (Có phân quyền Admin/Franchisee)
    findAll: async (userId, role) => {
        let query = `
            SELECT i.id, i.billing_period, i.total_revenue, i.total_fee, i.status, i.created_at,
                   c.fee_percentage, s.name as store_name
            FROM invoices i
            JOIN contracts c ON i.contract_id = c.id
            JOIN stores s ON c.store_id = s.id
        `;
        let params = [];

        // Nếu là Đối tác (Franchisee), chỉ lấy hóa đơn của các cửa hàng thuộc về họ
        if (role === 'franchisee') {
            query += ` WHERE s.franchisee_id = ?`;
            params.push(userId);
        }

        query += ` ORDER BY i.billing_period DESC, i.created_at DESC`;
        
        const [rows] = await db.execute(query, params);
        return rows;
    },

    // 5. Cập nhật trạng thái hóa đơn
    updateStatus: async (id, status) => {
        const query = `UPDATE invoices SET status = ? WHERE id = ?`;
        const [result] = await db.execute(query, [status, id]);
        return result;
    }
};

module.exports = Invoice;