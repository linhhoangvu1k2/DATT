const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoice.controller');
const { checkRole } = require('../middlewares/auth.middleware');

// Cả 3 (Admin, Kế toán, Franchisee) cùng được xem danh sách hóa đơn
router.get('/', invoiceController.getAllInvoices); 

// Chỉ Admin/Kế toán mới có quyền bấm Chốt sổ
router.post('/generate', checkRole(['admin', 'accountant']), invoiceController.generateInvoice); 

// Chỉ Admin/Kế toán mới có quyền Gạch nợ (Xác nhận thu tiền)
router.put('/:id/status', checkRole(['admin', 'accountant']), invoiceController.updateInvoiceStatus); 

module.exports = router;