const User = require('../models/user.model');
const bcrypt = require('bcrypt'); // Thư viện mã hóa mật khẩu

const userController = {
    getAllUsers: async (req, res) => {
        try {
            const users = await User.findAll();
            res.status(200).json({ success: true, data: users });
        } catch (error) {
            console.error('Lỗi lấy danh sách user:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    createUser: async (req, res) => {
        try {
            const { email, password, role } = req.body;

            if (!email || !password || !role) {
                return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin!' });
            }

            const isExist = await User.checkEmailExist(email);
            if (isExist) {
                return res.status(400).json({ success: false, message: 'Email này đã được sử dụng!' });
            }

            // Mã hóa mật khẩu trước khi lưu vào DB
            const salt = await bcrypt.genSalt(10);
            const password_hash = await bcrypt.hash(password, salt);

            const result = await User.create({ email, password_hash, role });

            res.status(201).json({
                success: true,
                message: 'Tạo tài khoản thành công!',
                data: { id: result.insertId, email, role }
            });
        } catch (error) {
            console.error('Lỗi tạo user:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    },

    updateUserStatus: async (req, res) => {
        try {
            const { id } = req.params;
            const { status } = req.body; // 'active' hoặc 'inactive'
            await User.updateStatus(id, status);
            res.status(200).json({ success: true, message: `Đã chuyển trạng thái tài khoản thành ${status}` });
        } catch (error) {
            console.error('Lỗi update status user:', error);
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }
};

module.exports = userController;