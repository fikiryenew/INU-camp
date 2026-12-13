const express = require('express');
const authRoutes = require('./authRoutes');
const requestRoutes = require('./requestRoutes');
const notificationRoutes = require('./notificationRoutes');
const noticeRoutes = require('./noticeRoutes');
const reportRoutes = require('./reportRoutes');
const adminRoutes = require('./adminRoutes');
const catalogRoutes = require('./catalogRoutes');
const catalogReportController = require('../controllers/catalogReportController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authenticate, catalogReportController.dashboard);

router.use('/auth', authRoutes);
router.use('/requests', requestRoutes);
router.use('/notifications', notificationRoutes);
router.use('/notices', noticeRoutes);
router.use('/catalog', catalogRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
