const express = require('express');
const router = express.Router();
const revenueController = require('../controllers/revenue.controller');
const upload = require('../middlewares/upload.middleware');

// GET /api/v1/revenues
router.get('/', revenueController.getAllRevenues);

// POST /api/v1/revenues
router.post('/', revenueController.createRevenue);

// THÊM DÒNG NÀY (Nhớ đặt TRƯỚC các route có /:id nếu có để tránh xung đột)
router.get('/export', revenueController.exportExcel);

// --- ROUTES CHO YÊU CẦU ĐIỀU CHỈNH DOANH THU ---
// Lấy danh sách yêu cầu điều chỉnh
router.get('/adjustments', revenueController.getAdjustments);

// Gửi yêu cầu điều chỉnh mới
router.post('/adjustments', revenueController.requestAdjustment);

// Duyệt / Từ chối yêu cầu điều chỉnh
router.put('/adjustments/:id', revenueController.processAdjustment);
// ----------------------------------------------

// PUT /api/v1/revenues/:id
router.put('/:id', revenueController.updateRevenue);

// API MỚI: Route import phải đặt dòng upload.single('file') để báo nó nhận file từ field tên là 'file'
router.post('/import', upload.single('file'), revenueController.importExcel);


module.exports = router;