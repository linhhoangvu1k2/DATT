const db = require('../config/db.config');

const User = {
    // 1. HÀM CŨ CỦA BẠN (Phải giữ lại để API Đăng nhập hoạt động)
    findByEmail: async (email) => {
        const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        return rows[0];
    },

    // =========================================================
    // CÁC HÀM MỚI BÊN DƯỚI ĐỂ PHỤC VỤ TRANG QUẢN LÝ TÀI KHOẢN
    // =========================================================

    // 2. Kiểm tra email đã tồn tại khi Admin tạo tài khoản mới chưa
    checkEmailExist: async (email) => {
        const [rows] = await db.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
        return rows.length > 0;
    },

    // 3. Thêm tài khoản mới vào CSDL
    create: async (userData) => {
        const query = `INSERT INTO users (email, password_hash, role, status) VALUES (?, ?, ?, 'active')`;
        const [result] = await db.execute(query, [userData.email, userData.password_hash, userData.role]);
        return result;
    },

    // 4. Lấy danh sách toàn bộ tài khoản (hiển thị ra bảng)
    findAll: async () => {
        const query = `SELECT id, email, role, status, created_at FROM users ORDER BY id DESC`;
        const [rows] = await db.execute(query);
        return rows;
    },

    // 5. Khóa / Mở khóa tài khoản
    updateStatus: async (id, status) => {
        const query = `UPDATE users SET status = ? WHERE id = ?`;
        const [result] = await db.execute(query, [status, id]);
        return result;
    }
};

module.exports = User;