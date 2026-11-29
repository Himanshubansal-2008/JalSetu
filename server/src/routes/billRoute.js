const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');
const { idempotencyMiddleware } = require('../middleware/idempotencyMiddleware');
const {
  listBills,
  getDuesSummary,
  getBill,
  generateBills,
  payBill,
  unpayBill,
  editBill,
  cancelBill,
  waiveBill,
  reopenBill,
} = require('../controllers/billController');

const router = express.Router();

// All bill routes require authentication and GP ADMIN role
router.use(authenticate);
router.use(requireAdmin);

// Dues Summary: GET /api/bills/summary (must be before /:id)
router.get('/summary', getDuesSummary);

// List Bills: GET /api/bills
router.get('/', listBills);

// Generate Monthly Bills: POST /api/bills/generate
router.post('/generate', generateBills);

// Single Bill Detail: GET /api/bills/:id
router.get('/:id', getBill);

// Edit Pending Bill: PATCH /api/bills/:id
router.patch('/:id', editBill);

// Cancel / Waive Pending Bill: POST /api/bills/:id/cancel & /api/bills/:id/waive
router.post('/:id/cancel', cancelBill);
router.post('/:id/waive', waiveBill);

// Reopen Cancelled/Waived Bill: POST /api/bills/:id/reopen
router.post('/:id/reopen', reopenBill);

// Atomic Bill Payment: POST /api/bills/:id/pay
router.post('/:id/pay', idempotencyMiddleware, payBill);

// Reverse Bill Payment: POST /api/bills/:id/unpay (or /reverse)
router.post('/:id/unpay', unpayBill);
router.post('/:id/reverse', unpayBill);

module.exports = router;
