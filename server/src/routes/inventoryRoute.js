const express = require('express');
const { authenticate, requireRole, requireAdmin } = require('../middleware/authMiddleware');
const { idempotencyMiddleware } = require('../middleware/idempotencyMiddleware');
const {
  listInventoryItems,
  getInventoryItem,
  getInventoryForecast,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  stockIn,
  stockOut,
} = require('../controllers/inventoryController');

const router = express.Router();

// All inventory operations require authentication and either GP ADMIN or WORKER role
router.use(authenticate);
router.use(requireRole('ADMIN', 'WORKER'));

// List items: accessible to both ADMIN and WORKER
router.get('/', listInventoryItems);

// Item forecast: accessible to both ADMIN and WORKER
router.get('/:id/forecast', getInventoryForecast);

// Get single item: accessible to both ADMIN and WORKER
router.get('/:id', getInventoryItem);

// Create item: ADMIN only
router.post('/', requireAdmin, createInventoryItem);

// Unified transactions endpoint: POST /api/inventory/transactions
router.post('/transactions', idempotencyMiddleware, async (req, res, next) => {
  const { type, itemId, id } = req.body || {};
  req.params.id = itemId || id;
  if (type === 'IN') {
    return requireAdmin(req, res, () => stockIn(req, res, next));
  }
  return stockOut(req, res, next);
});

// Stock IN: ADMIN only
router.post('/:id/in', requireAdmin, idempotencyMiddleware, stockIn);

// Stock OUT: accessible to both ADMIN and WORKER
router.post('/:id/out', idempotencyMiddleware, stockOut);

// Update item: ADMIN only (supports both PUT and PATCH)
router.put('/:id', requireAdmin, updateInventoryItem);
router.patch('/:id', requireAdmin, updateInventoryItem);

// Delete item: ADMIN only
router.delete('/:id', requireAdmin, deleteInventoryItem);

module.exports = router;
