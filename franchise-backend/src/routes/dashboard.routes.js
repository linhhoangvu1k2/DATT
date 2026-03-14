const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const { checkRole } = require('../middlewares/auth.middleware');

// GET /api/v1/dashboard/summary
router.get('/summary', dashboardController.getSummary);

// GET /api/v1/dashboard/top-stores
router.get('/top-stores', dashboardController.getTopStores);

// THÊM DÒNG NÀY: GET /api/v1/dashboard/missing-reports?date=2026-02-26
router.get('/missing-reports', checkRole(['admin', 'accountant']), dashboardController.getMissingReports);

router.post('/remind', checkRole(['admin', 'accountant']), dashboardController.sendReminder);

// THÊM 2 DÒNG NÀY (Ai cũng có hòm thư nên checkRole cả 3 quyền)
router.get('/notifications', checkRole(['admin', 'accountant', 'franchisee']), dashboardController.getMyNotifications);
router.put('/notifications/:id/read', checkRole(['admin', 'accountant', 'franchisee']), dashboardController.markNotificationRead);

// ĐÃ SỬA LỖI Ở DÒNG NÀY: Chỉ giữ lại checkRole giống hệt các API phía trên
router.get('/detailed-missing', checkRole(['admin', 'accountant']), dashboardController.getDetailedMissingReports);

module.exports = router;