const db = require('../config/db.config');

const Store = {
    checkNameExist: async (name, excludeId = null) => {
        let query = `SELECT id FROM stores WHERE name = ?`;
        let params = [name];
        if (excludeId) {
            query += ` AND id != ?`;
            params.push(excludeId);
        }
        query += ` LIMIT 1`;
        const [rows] = await db.execute(query, params);
        return rows.length > 0;
    },

    create: async (storeData) => {
        const query = `
            INSERT INTO stores (franchisee_id, name, address, status) 
            VALUES (?, ?, ?, ?)
        `;
        const values = [storeData.franchisee_id, storeData.name, storeData.address, storeData.status || 'Active'];
        const [result] = await db.execute(query, values);
        return result;
    },

    // ĐÃ FIX: Dùng LEFT JOIN để lấy email của chủ cơ sở
    findAll: async (userId, role) => {
        let query = `
            SELECT s.*, 
                   u.email as franchisee_email,
                   IF((SELECT COUNT(id) FROM contracts WHERE store_id = s.id AND status = 'Active') > 0, 1, 0) as has_active_contract,
                   (SELECT status FROM contracts WHERE store_id = s.id ORDER BY id DESC LIMIT 1) as latest_contract_status
            FROM stores s
            LEFT JOIN users u ON s.franchisee_id = u.id
        `;
        let params = [];

        if (role === 'franchisee') {
            query += ` WHERE s.franchisee_id = ? AND s.status = 'Active'`;
            params.push(userId);
        } else {
            query += ` WHERE s.status = 'Active'`;
        }
        
        query += ` ORDER BY s.created_at DESC`;

        const [rows] = await db.execute(query, params);
        return rows;
    },

    // MỚI: Hàm sửa thông tin cửa hàng
    update: async (id, data) => {
        const query = `UPDATE stores SET name = ?, address = ? WHERE id = ?`;
        const [result] = await db.execute(query, [data.name, data.address, id]);
        return result;
    },

    updateStatus: async (id, status) => {
        const query = `UPDATE stores SET status = ? WHERE id = ?`;
        const [result] = await db.execute(query, [status, id]);
        return result;
    }
};

module.exports = Store;