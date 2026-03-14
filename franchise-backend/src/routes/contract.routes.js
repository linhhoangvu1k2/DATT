const express = require('express');
const router = express.Router();
const contractController = require('../controllers/contract.controller');
const { checkRole } = require('../middlewares/auth.middleware');

// GET /api/v1/contracts (Lấy danh sách)
router.get('/', contractController.getAllContracts);

// POST /api/v1/contracts (Tạo mới)
router.post('/', checkRole(['admin', 'accountant']), contractController.createContract);

// PUT /api/v1/contracts/:id/status (Chuyển trạng thái Duyệt/Thanh lý)
router.put('/:id/status', checkRole(['admin', 'accountant']), contractController.updateContractStatus);

// MỚI: API Sửa toàn bộ thông tin bản nháp
router.put('/:id', checkRole(['admin', 'accountant']), contractController.updateContract);

// MỚI: API Xóa bản nháp
router.delete('/:id', checkRole(['admin', 'accountant']), contractController.deleteContract);

module.exports = router;