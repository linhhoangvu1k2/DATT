const jwt = require('jsonwebtoken');

const authMiddleware = {
    // Kiểm tra Token
    verifyToken: (req, res, next) => {
        const token = req.headers.authorization?.split(" ")[1];
        if (!token) return res.status(401).json({ success: false, message: 'Chưa cung cấp Token!' });

        jwt.verify(token, process.env.JWT_SECRET || 'secret_key_123', (err, user) => {
            if (err) return res.status(403).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn!' });
            req.user = user; // Lưu thông tin user vào request để dùng ở Controller
            next();
        });
    },

    // Kiểm tra Phân quyền (Role)
    checkRole: (roles) => {
        return (req, res, next) => {
            if (!roles.includes(req.user.role)) {
                return res.status(403).json({ success: false, message: 'Bạn không có quyền truy cập chức năng này!' });
            }
            next();
        }
    }
};

module.exports = authMiddleware;