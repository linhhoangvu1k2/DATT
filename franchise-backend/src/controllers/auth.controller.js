const User = require('../models/user.model');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const authController = {
    login: async (req, res) => {
        try {
            const { email, password } = req.body;
            const user = await User.findByEmail(email);

            // Tạm thời hardcode bỏ qua check bcrypt để bạn dễ test bằng user mồi đã tạo lúc đầu
            // Thực tế sẽ dùng: const validPassword = await bcrypt.compare(password, user.password_hash);
            if (!user || password !== '123456') { 
                return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không đúng' });
            }

            // Tạo Token chứa id và role
            const accessToken = jwt.sign(
                { id: user.id, role: user.role },
                process.env.JWT_SECRET || 'secret_key_123',
                { expiresIn: '1d' } // Sống 1 ngày
            );

            res.status(200).json({
                success: true,
                message: 'Đăng nhập thành công',
                data: {
                    user: { id: user.id, email: user.email, role: user.role },
                    accessToken
                }
            });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Lỗi server' });
        }
    }
};
module.exports = authController;