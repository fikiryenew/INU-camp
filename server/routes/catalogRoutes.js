const express = require('express');
const catalogReportController = require('../controllers/catalogReportController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/categories', catalogReportController.listCategories);
router.get('/locations', catalogReportController.listLocations);
router.get('/teams', catalogReportController.listTeams);

router.get(
  '/technicians',
  authorize(ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR, ROLES.SYSTEM_ADMINISTRATOR),
  catalogReportController.listTechnicians
);

module.exports = router;
