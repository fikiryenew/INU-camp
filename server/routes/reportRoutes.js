const express = require('express');
const { query } = require('express-validator');
const catalogReportController = require('../controllers/catalogReportController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { REPORT_ROLES } = require('../services/reportService');

const router = express.Router();

router.use(authenticate, authorize(REPORT_ROLES));

router.get('/overview', catalogReportController.overview);
router.get('/categories', catalogReportController.categories);
router.get('/teams', catalogReportController.teams);
router.get('/trends', catalogReportController.trends);

router.get(
  '/export',
  query('format').optional().isIn(['csv', 'pdf']).withMessage('Export format must be csv or pdf.'),
  validate,
  catalogReportController.exportReport
);

module.exports = router;
