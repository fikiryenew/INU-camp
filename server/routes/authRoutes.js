const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { loginLimiter, registerLimiter, recoveryLimiter } = require('../middleware/rateLimiter');
const { REQUESTER_ROLES } = require('../config/constants');

const router = express.Router();

const passwordRule = (field, { optional = false } = {}) => {
  const chain = optional
    ? body(field).optional({ values: 'undefined' })
    : body(field).exists({ checkFalsy: true });
  return chain
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must contain between 8 and 72 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .matches(/\d/)
    .withMessage('Password must contain at least one number.');
};

router.post(
  '/register',
  registerLimiter,
  body('universityId')
    .trim()
    .isLength({ min: 3, max: 40 })
    .withMessage('University identifier must contain between 3 and 40 characters.')
    .matches(/^[A-Za-z0-9/_-]+$/)
    .withMessage('University identifier may contain letters, numbers, dashes, underscores and slashes only.'),
  body('fullName')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name must contain between 2 and 120 characters.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.').isLength({ max: 150 }),
  body('password').custom((value) => {
    if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
      throw new Error('Password must contain between 8 and 72 characters.');
    }
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
      throw new Error('Password must contain at least one letter and one number.');
    }
    return true;
  }),
  body('role')
    .optional()
    .isIn(REQUESTER_ROLES)
    .withMessage(
      `Self-registration is limited to: ${REQUESTER_ROLES.join(', ')}. Staff accounts are created by the system administrator.`
    ),
  body('phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 7, max: 30 })
    .withMessage('Phone number must contain between 7 and 30 characters.'),
  body('department')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Department must not exceed 120 characters.'),
  validate,
  authController.register
);

router.post(
  '/login',
  loginLimiter,
  body('identifier')
    .optional({ values: 'undefined' })
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Enter your university email address or university identifier.'),
  body('email')
    .optional({ values: 'undefined' })
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Enter your university email address.'),
  body().custom((value) => {
    if (!value.identifier && !value.email) {
      throw new Error('Provide your university email address or university identifier.');
    }
    return true;
  }),
  body('password').exists({ checkFalsy: true }).withMessage('Password is required.'),
  validate,
  authController.login
);

router.post('/logout', authenticate, authController.logout);

router.get('/me', authenticate, authController.me);

router.patch(
  '/me',
  authenticate,
  body('email').optional().trim().isEmail().withMessage('Enter a valid email address.').isLength({ max: 150 }),
  body('phone')
    .optional({ nullable: true })
    .custom((value) => value === null || (typeof value === 'string' && value.trim().length >= 7 && value.trim().length <= 30))
    .withMessage('Phone number must contain between 7 and 30 characters or be null.'),
  body('department')
    .optional({ nullable: true })
    .custom((value) => value === null || (typeof value === 'string' && value.trim().length <= 120))
    .withMessage('Department must not exceed 120 characters or be null.'),
  validate,
  authController.updateMe
);

router.patch(
  '/password',
  authenticate,
  body('currentPassword').exists({ checkFalsy: true }).withMessage('Current password is required.'),
  passwordRule('newPassword'),
  validate,
  authController.changePassword
);

router.post(
  '/forgot-password',
  recoveryLimiter,
  body('email').trim().isEmail().withMessage('Enter the email address linked to your account.'),
  validate,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  recoveryLimiter,
  body('token').trim().isLength({ min: 32, max: 128 }).withMessage('The reset token is required.'),
  passwordRule('newPassword'),
  validate,
  authController.resetPassword
);

module.exports = router;
