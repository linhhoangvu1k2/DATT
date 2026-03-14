require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path'); // Thêm thư viện quản lý đường dẫn

// Import hàm kích hoạt toàn bộ Cronjob
const startCronJobs = require('./src/cronjobs/index');

// Khởi tạo app
const app = express();

// ==========================================
// 1. MIDDLEWARE
// ==========================================
app.use(cors()); // Cho phép Frontend gọi API
app.use(express.json()); // Cho phép đọc dữ liệu JSON từ req.body
app.use(express.urlencoded({ extended: true }));

// CẤU HÌNH THƯ MỤC ẢNH (Quan trọng)
// Mở quyền truy cập công khai cho thư mục uploads để Frontend có thể đọc được ảnh
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


// ==========================================
// 2. ROUTES (ĐƯỜNG DẪN API)
// ==========================================
const apiRoutes = require('./src/routes/index');
app.use('/api/v1', apiRoutes); 

// Test Route cơ bản để xem server sống không
app.get('/', (req, res) => {
    res.json({ message: '🚀 Chào mừng đến với API Hệ thống Quản lý Nhượng quyền!' });
});


// ==========================================
// 3. KHỞI ĐỘNG SERVER & ROBOT (CRONJOB)
// ==========================================
const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`🌐 Server đang chạy tại http://localhost:${PORT}`);
    console.log(`=========================================`);
    
    // Kích hoạt tất cả các Robot tự động ngầm
    startCronJobs();
});