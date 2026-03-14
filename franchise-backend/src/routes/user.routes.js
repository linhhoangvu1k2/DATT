const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { checkRole } = require('../middlewares/auth.middleware');

// Chỉ admin mới có quyền quản lý tài khoản
router.get('/', checkRole(['admin']), userController.getAllUsers);
router.post('/', checkRole(['admin']), userController.createUser);
router.put('/:id/status', checkRole(['admin']), userController.updateUserStatus);

module.exports = router;