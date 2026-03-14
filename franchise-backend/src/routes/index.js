const express = require('express');
const router = express.Router();
const { verifyToken, checkRole } = require('../middlewares/auth.middleware');



const authRoutes = require('./auth.routes');
const storeRoutes = require('./store.routes');
const contractRoutes = require('./contract.routes');
const revenueRoutes = require('./revenue.routes');
const invoiceRoutes = require('./invoice.routes');
const dashboardRoutes = require('./dashboard.routes');
const userRoutes = require('./user.routes');


// API Public (Không cần đăng nhập)
router.use('/auth', authRoutes);

// API Private (Phải có Token mới được vào)
router.use(verifyToken);
// Định nghĩa base path cho từng module
router.use('/stores', storeRoutes);

router.use('/contracts', checkRole(['admin', 'franchisee']), contractRoutes);

// Dashboard: Kế toán cũng được xem tổng quan như Admin
router.use('/dashboard', checkRole(['admin', 'franchisee', 'accountant']), dashboardRoutes);

// Doanh thu: Kế toán được vào xem bảng đối soát
router.use('/revenues', checkRole(['admin', 'franchisee', 'accountant']), revenueRoutes);

// Hóa đơn: Mảnh đất dụng võ chính của Kế toán
router.use('/invoices', checkRole(['admin', 'franchisee', 'accountant']), invoiceRoutes);

// Thêm 'accountant' vào mảng checkRole
router.use('/contracts', checkRole(['admin', 'franchisee', 'accountant']), contractRoutes);

router.use('/users', userRoutes);
module.exports = router;