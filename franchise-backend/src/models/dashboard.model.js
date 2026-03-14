const db = require('../config/db.config');

const Dashboard = {
    getGeneralStats: async (month, userId, role) => {
        // 1. Tính Tổng Doanh thu và Phí (Từ bảng Revenues)
        let revQuery = `
            SELECT 
                IFNULL(SUM(r.gross_amount), 0) as total_revenue, 
                IFNULL(SUM(r.fee_amount), 0) as total_fee
            FROM revenues r
            JOIN stores s ON r.store_id = s.id
            WHERE DATE_FORMAT(r.report_date, '%Y-%m') = ?
        `;
        let revParams = [month];

        if (role === 'franchisee') {
            revQuery += ` AND s.franchisee_id = ?`;
            revParams.push(userId);
        }

        const [revRows] = await db.execute(revQuery, revParams);

        // 2. Tính Tổng Cửa hàng đang Active (Từ bảng Stores) - KHÔNG PHỤ THUỘC DOANH THU NỮA
        let storeQuery = `SELECT COUNT(id) as active_stores_count FROM stores WHERE status = 'Active'`;
        let storeParams = [];

        if (role === 'franchisee') {
            storeQuery += ` AND franchisee_id = ?`;
            storeParams.push(userId);
        }

        const [storeRows] = await db.execute(storeQuery, storeParams);

        // 3. Gộp kết quả trả về cho Frontend
        return {
            total_revenue: revRows[0].total_revenue,
            total_fee: revRows[0].total_fee,
            active_stores_count: storeRows[0].active_stores_count
        };
    },

    getTopStores: async (month, userId, role) => {
        let query = `
            SELECT 
                s.name as store_name, 
                IFNULL(SUM(r.gross_amount), 0) as total_revenue
            FROM revenues r
            JOIN stores s ON r.store_id = s.id
            WHERE DATE_FORMAT(r.report_date, '%Y-%m') = ?
        `;
        const params = [month];

        // Nếu là Franchisee, chỉ hiện biểu đồ các cửa hàng của họ
        if (role === 'franchisee') {
            query += ` AND s.franchisee_id = ?`;
            params.push(userId);
        }

        query += ` GROUP BY r.store_id, s.name ORDER BY total_revenue DESC LIMIT 5`;
        
        const [rows] = await db.execute(query, params);
        return rows;
    }, 

    // 3. Truy quét các cửa hàng lười biếng chưa báo cáo doanh thu
    getMissingReports: async (targetDate) => {
        const query = `
            SELECT s.id as store_id, s.name as store_name, c.fee_percentage, s.address
            FROM stores s
            JOIN contracts c ON s.id = c.store_id
            WHERE c.status = 'Active' 
            AND s.id NOT IN (
                SELECT store_id FROM revenues WHERE report_date = ?
            )
        `;
        const [rows] = await db.execute(query, [targetDate]);
        return rows;
    }
};

module.exports = Dashboard;