const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const { getAlerts } = require('../controllers/alertController');

const router = express.Router();

router.use(authenticate);

// GET /api/alerts - Live operational alerts
router.get('/', getAlerts);

module.exports = router;
