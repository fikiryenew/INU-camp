const express = require('express');
const { body } = require('express-validator');
const noticeController = require('../controllers/noticeController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { booleanBody } = require('../utils/validationChains');
const { ROLES } = require('../config/constants');

const router = express.Router();

const noticeManagers = [ROLES.SYSTEM_ADMINISTRATOR, ROLES.SERVICE_SUPERVISOR];

const dateRule = (field) =>
  body(field)
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage(`${field} must use the YYYY-MM-DD format.`);

router.use(authenticate);

router.get('/', noticeController.list);
router.get('/:id', noticeController.detail);

router.post(
  '/',
  authorize(noticeManagers),
  body('title').trim().isLength({ min: 5, max: 160 }).withMessage('Title must contain between 5 and 160 characters.'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must contain between 10 and 5000 characters.'),
  dateRule('postedDate'),
  dateRule('expiryDate'),
  booleanBody('isPublished'),
  validate,
  noticeController.create
);

router.patch(
  '/:id',
  authorize(noticeManagers),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 5, max: 160 })
    .withMessage('Title must contain between 5 and 160 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must contain between 10 and 5000 characters.'),
  body('postedDate')
    .optional()
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('postedDate must use the YYYY-MM-DD format.'),
  body('expiryDate')
    .optional()
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('expiryDate must use the YYYY-MM-DD format.'),
  booleanBody('isPublished'),
  validate,
  noticeController.update
);

router.delete('/:id', authorize(noticeManagers), noticeController.remove);

module.exports = router;
