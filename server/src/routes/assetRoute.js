const express = require('express');
const { authenticate, requireRole, requireAdmin } = require('../middleware/authMiddleware');
const { idempotencyMiddleware } = require('../middleware/idempotencyMiddleware');
const {
  createAsset,
  listAssets,
  getAsset,
  updateAsset,
  deleteAsset,
  addAssetEvent,
} = require('../controllers/assetController');

const router = express.Router();

// Asset routes require authentication and GP operational role (ADMIN or WORKER)
router.use(authenticate);
router.use(requireRole('ADMIN', 'WORKER'));

// Asset routes open to both ADMIN and WORKER
router.post('/', idempotencyMiddleware, createAsset);
router.get('/', listAssets);
router.get('/:id', getAsset);
router.patch('/:id', updateAsset);
router.post('/:id/events', idempotencyMiddleware, addAssetEvent);

// Admin-only delete endpoint
router.delete('/:id', requireAdmin, deleteAsset);

module.exports = router;
