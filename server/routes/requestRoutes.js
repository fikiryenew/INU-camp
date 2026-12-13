const express = require('express');
const { body } = require('express-validator');
const requestController = require('../controllers/requestController');
const workflowController = require('../controllers/workflowController');
const evidenceController = require('../controllers/evidenceController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadRequestAttachment } = require('../middleware/upload');
const { positiveIntBody } = require('../utils/validationChains');
const { ROLES, REQUESTER_ROLES, PRIORITIES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// ---------------------------------------------------------------------------
// Request submission and reading
// ---------------------------------------------------------------------------
router.post(
  '/',
  authorize(REQUESTER_ROLES),
  uploadRequestAttachment,
  positiveIntBody('categoryId', 'Select a service category.'),
  body('title')
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage('Title must contain between 5 and 150 characters.'),
  body('description')
    .trim()
    .isLength({ min: 20, max: 5000 })
    .withMessage('Description must contain between 20 and 5000 characters.'),
  positiveIntBody('locationId', 'Location is invalid.', { optional: true }),
  body('locationText')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 220 })
    .withMessage('Location detail must not exceed 220 characters.'),
  body('priority').optional().isIn(PRIORITIES).withMessage('Priority must be low, medium or high.'),
  body().custom((value) => {
    if (!value.locationId && (!value.locationText || !value.locationText.trim())) {
      throw new Error('Provide a campus location or location description.');
    }
    return true;
  }),
  validate,
  requestController.create
);

router.get('/', requestController.list);

router.get('/:id', requestController.detail);
router.get('/:id/history', requestController.history);

// ---------------------------------------------------------------------------
// Coordinator review and workflow status
// ---------------------------------------------------------------------------
router.patch(
  '/:id/priority',
  authorize(ROLES.REQUEST_COORDINATOR),
  body('priority').isIn(PRIORITIES).withMessage('Priority must be low, medium or high.'),
  body('reason')
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage('Provide a reason of between 5 and 500 characters for the priority change.'),
  validate,
  requestController.updatePriority
);

router.patch(
  '/:id/status',
  authorize(ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR),
  body('status').trim().notEmpty().withMessage('Select the new status.').isLength({ max: 40 }),
  body('note')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('The status note must not exceed 1000 characters.'),
  validate,
  requestController.changeStatus
);

// ---------------------------------------------------------------------------
// Assignment
// ---------------------------------------------------------------------------
router.post(
  '/:id/assignments',
  authorize(ROLES.REQUEST_COORDINATOR),
  positiveIntBody('teamId', 'Select a service team.'),
  positiveIntBody('technicianId', 'Select a valid service technician.', { optional: true }),
  body('reason')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('The reassignment reason must not exceed 500 characters.'),
  validate,
  workflowController.assign
);

router.get('/:id/assignments', workflowController.listAssignments);

// ---------------------------------------------------------------------------
// Technician work updates
// ---------------------------------------------------------------------------
router.post(
  '/:id/work-updates',
  authorize(ROLES.SERVICE_TECHNICIAN),
  body('progressStatus')
    .isIn(['IN_PROGRESS', 'ESCALATED', 'RESOLVED'])
    .withMessage('Choose In Progress, Escalated or Resolved.'),
  body('workLog')
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage('Work details must contain between 5 and 2000 characters.'),
  body('resolutionDetails')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 10, max: 3000 })
    .withMessage('Resolution details must contain between 10 and 3000 characters.'),
  validate,
  workflowController.createWorkUpdate
);

router.get('/:id/work-updates', workflowController.listWorkUpdates);

// ---------------------------------------------------------------------------
// Clarification thread
// ---------------------------------------------------------------------------
router.post(
  '/:id/clarifications',
  authorize(ROLES.REQUEST_COORDINATOR),
  body('message')
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage('The clarification message must contain between 5 and 2000 characters.'),
  validate,
  workflowController.requestClarification
);

router.post(
  '/:id/clarifications/:clarificationId/responses',
  body('message')
    .trim()
    .isLength({ min: 2, max: 2000 })
    .withMessage('The response must contain between 2 and 2000 characters.'),
  validate,
  workflowController.respondToClarification
);

router.get('/:id/messages', workflowController.listMessages);

// ---------------------------------------------------------------------------
// Evidence attachments
// ---------------------------------------------------------------------------
router.post('/:id/attachments', uploadRequestAttachment, evidenceController.upload);
router.get('/:id/attachments', evidenceController.list);
router.get('/:id/attachments/:attachmentId/download', evidenceController.download);
router.delete('/:id/attachments/:attachmentId', evidenceController.remove);

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
router.post(
  '/:id/feedback',
  body('rating')
    .custom((value) => {
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
        throw new Error('Rating must be a whole number from 1 to 5.');
      }
      return true;
    })
    .customSanitizer((value) => Number(value)),  body('comment')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Feedback comment must not exceed 1000 characters.'),
  validate,
  evidenceController.submitFeedback
);

router.get('/:id/feedback', evidenceController.getFeedback);

module.exports = router;
