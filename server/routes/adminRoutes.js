const express = require('express');
const { body, query } = require('express-validator');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { positiveIntBody, booleanBody } = require('../utils/validationChains');
const { ROLES, ALL_ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.SYSTEM_ADMINISTRATOR));

const passwordRule = (field) =>
  body(field)
    .exists({ checkFalsy: true })
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must contain between 8 and 72 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .matches(/\d/)
    .withMessage('Password must contain at least one number.');

const profileRules = (required) => {
  const build = (field) => (required ? body(field).exists({ checkFalsy: true }) : body(field).optional());
  return [
    build('fullName')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Full name must contain between 2 and 120 characters.'),
    build('email').trim().isEmail().withMessage('Enter a valid email address.').isLength({ max: 150 }),
    body('phone')
      .optional({ values: 'falsy', nullable: true })
      .trim()
      .isLength({ min: 7, max: 30 })
      .withMessage('Phone number must contain between 7 and 30 characters.'),
    body('department')
      .optional({ values: 'falsy', nullable: true })
      .trim()
      .isLength({ max: 120 })
      .withMessage('Department must not exceed 120 characters.'),
  ];
};

// ---------------------------------------------------------------------------
// Accounts and roles
// ---------------------------------------------------------------------------
router.get('/roles', adminController.roles);

router.get(
  '/users',
  query('role').optional().isIn(ALL_ROLES).withMessage('Unknown role filter.'),
  query('status').optional().isIn(['active', 'inactive']).withMessage('Status filter must be active or inactive.'),
  validate,
  adminController.listUsers
);

router.post(
  '/users',
  body('universityId')
    .trim()
    .isLength({ min: 3, max: 40 })
    .withMessage('University identifier must contain between 3 and 40 characters.')
    .matches(/^[A-Za-z0-9/_-]+$/)
    .withMessage('University identifier may contain letters, numbers, dashes, underscores and slashes only.'),
  ...profileRules(true),
  passwordRule('password'),
  body('role').isIn(ALL_ROLES).withMessage('Select a valid role.'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive.'),
  validate,
  adminController.createUser
);

router.get('/users/:id', adminController.getUser);

router.patch('/users/:id', ...profileRules(false), validate, adminController.updateUser);

router.patch(
  '/users/:id/status',
  body('status').isIn(['active', 'inactive']).withMessage('Status must be active or inactive.'),
  validate,
  adminController.setUserStatus
);

router.patch(
  '/users/:id/role',
  body('role').isIn(ALL_ROLES).withMessage('Select a valid role.'),
  validate,
  adminController.setUserRole
);

router.patch('/users/:id/password', passwordRule('newPassword'), validate, adminController.resetUserPassword);

// ---------------------------------------------------------------------------
// Service categories
// ---------------------------------------------------------------------------
router.get('/categories', adminController.listCategories);

router.post(
  '/categories',
  body('code')
    .trim()
    .matches(/^[A-Za-z0-9_]{2,40}$/)
    .withMessage('Category code must contain 2-40 letters, numbers or underscores.'),
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Category name is required.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  body('responsibleDepartment').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  booleanBody('isActive'),
  validate,
  adminController.createCategory
);

router.patch(
  '/categories/:id',
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('responsibleDepartment').optional({ nullable: true }).isString().isLength({ max: 150 }),
  booleanBody('isActive'),
  validate,
  adminController.updateCategory
);

router.patch(
  '/categories/:id/status',
  booleanBody('isActive', { required: true, message: 'Provide isActive as true or false.' }),
  validate,
  adminController.setCategoryStatus
);

// ---------------------------------------------------------------------------
// Service teams
// ---------------------------------------------------------------------------
router.get('/teams', adminController.listTeams);

router.post(
  '/teams',
  positiveIntBody('categoryId', 'Select a service category.'),
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Team name is required.'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  body('contactEmail').optional({ values: 'falsy' }).trim().isEmail().withMessage('Enter a valid contact email.'),
  booleanBody('isActive'),
  validate,
  adminController.createTeam
);

router.patch(
  '/teams/:id',
  positiveIntBody('categoryId', 'Select a service category.', { optional: true }),
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('contactEmail').optional({ values: 'falsy', nullable: true }).trim().isEmail().withMessage('Enter a valid contact email.'),
  booleanBody('isActive'),
  validate,
  adminController.updateTeam
);

router.patch(
  '/teams/:id/status',
  booleanBody('isActive', { required: true, message: 'Provide isActive as true or false.' }),
  validate,
  adminController.setTeamStatus
);

// ---------------------------------------------------------------------------
// Campus locations
// ---------------------------------------------------------------------------
router.get('/locations', adminController.listLocations);

router.post(
  '/locations',
  body('building').trim().isLength({ min: 2, max: 120 }).withMessage('Building name is required.'),
  body('roomArea').optional({ values: 'falsy', nullable: true }).trim().isLength({ max: 120 }),
  body('description').optional({ values: 'falsy', nullable: true }).trim().isLength({ max: 255 }),
  booleanBody('isActive'),
  validate,
  adminController.createLocation
);

router.patch(
  '/locations/:id',
  body('building').optional().trim().isLength({ min: 2, max: 120 }),
  body('roomArea').optional({ nullable: true }).isString().isLength({ max: 120 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 255 }),
  booleanBody('isActive'),
  validate,
  adminController.updateLocation
);

router.patch(
  '/locations/:id/status',
  booleanBody('isActive', { required: true, message: 'Provide isActive as true or false.' }),
  validate,
  adminController.setLocationStatus
);

// ---------------------------------------------------------------------------
// Settings, audit and health
// ---------------------------------------------------------------------------
router.get('/settings', adminController.listSettings);

router.patch(
  '/settings/:key',
  body('value').exists().withMessage('Provide a setting value.').isString().isLength({ max: 2000 }),
  validate,
  adminController.updateSetting
);

router.get(
  '/audit-logs',
  query('dateFrom')
    .optional()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('dateFrom must use the YYYY-MM-DD format.'),
  query('dateTo')
    .optional()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('dateTo must use the YYYY-MM-DD format.'),
  validate,
  adminController.listAuditLogs
);

router.get('/system-health', adminController.systemHealth);

module.exports = router;
