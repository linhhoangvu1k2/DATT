const express = require('express');
const router = express.Router();
const storeController = require('../controllers/store.controller');
const { checkRole } = require('../middlewares/auth.middleware');

// GET /api/v1/stores
router.get('/', storeController.getAllStores);

// POST /api/v1/stores
router.post('/', storeController.createStore);

router.put('/:id/status', checkRole(['admin']), storeController.updateStoreStatus);

// PUT /api/v1/stores/:id (Sửa cửa hàng)
router.put('/:id', checkRole(['admin']), storeController.updateStore);

module.exports = router;