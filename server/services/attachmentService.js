const fs = require('fs');
const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const { ROLES, REQUEST_STATUSES, AUDIT_ACTIONS } = require('../config/constants');
const requestModel = require('../models/requestModel');
const attachmentModel = require('../models/attachmentModel');
const auditService = require('./auditService');
const accessService = require('./accessService');
const { absoluteUploadPath, removeStoredFileQuietly } = require('../utils/file');

const LOCKED_STATUSES = [REQUEST_STATUSES.CLOSED, REQUEST_STATUSES.REJECTED];

function canAddEvidence(user, request) {
  if (user.roleName === ROLES.REQUEST_COORDINATOR || user.roleName === ROLES.SERVICE_SUPERVISOR) {
    return true;
  }
  if (accessService.isRequester(user)) {
    return Number(request.requesterId) === Number(user.id);
  }
  if (user.roleName === ROLES.SERVICE_TECHNICIAN) {
    return Number(request.assignedTechnicianId) === Number(user.id);
  }
  return false;
}

function canDeleteEvidence(user, attachment) {
  if ([ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR].includes(user.roleName)) {
    return true;
  }
  return Number(attachment.uploadedBy) === Number(user.id);
}

async function uploadAttachment(user, requestId, file, meta = {}) {
  if (!file) {
    throw ApiError.badRequest('Select an evidence file to upload.');
  }

  try {
    return await withTransaction(async (connection) => {
      const request = await requestModel.findByIdForUpdate(requestId, connection);
      if (!request) {
        throw ApiError.notFound('The service request was not found.');
      }
      if (!canAddEvidence(user, request)) {
        throw ApiError.forbidden(
          'You do not have permission to add evidence to this service request.',
          'ATTACHMENT_NOT_PERMITTED'
        );
      }
      if (LOCKED_STATUSES.includes(request.status)) {
        throw ApiError.conflict('Evidence cannot be added to a closed or rejected request.');
      }

      const attachmentId = await attachmentModel.create(
        {
          requestId,
          uploadedBy: user.id,
          originalName: file.originalname,
          storedName: file.filename,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        },
        connection
      );

      await auditService.record(
        {
          actorId: user.id,
          action: AUDIT_ACTIONS.ATTACHMENT_UPLOADED,
          entityType: 'SERVICE_REQUEST',
          entityId: requestId,
          newValues: {
            attachmentId,
            originalName: file.originalname,
            mimeType: file.mimetype,
            sizeBytes: file.size,
          },
          ...meta,
        },
        connection
      );

      const attachments = await attachmentModel.listByRequest(requestId, connection);
      return attachments.find((item) => Number(item.id) === Number(attachmentId)) || null;
    });
  } catch (error) {
    // The upload is written before the transaction starts; remove the orphaned
    // file if any validation or database step fails.
    if (file && file.filename) {
      removeStoredFileQuietly(file.filename);
    }
    throw error;
  }
}

async function listAttachments(user, requestId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);
  return attachmentModel.listByRequest(requestId);
}

async function getAttachmentForDownload(user, requestId, attachmentId) {
  const request = await requestModel.findById(requestId);
  if (!request) {
    throw ApiError.notFound('The service request was not found.');
  }
  accessService.assertCanViewRequest(user, request);

  const attachment = await attachmentModel.findById(attachmentId);
  if (!attachment || Number(attachment.requestId) !== Number(requestId)) {
    throw ApiError.notFound('The evidence file was not found on this service request.');
  }

  const absolutePath = absoluteUploadPath(attachment.storedName);
  if (!fs.existsSync(absolutePath)) {
    throw ApiError.notFound('The evidence file is no longer available on the server.');
  }

  return { attachment, absolutePath };
}

async function deleteAttachment(user, requestId, attachmentId, meta = {}) {
  const result = await withTransaction(async (connection) => {
    const request = await requestModel.findByIdForUpdate(requestId, connection);
    if (!request) {
      throw ApiError.notFound('The service request was not found.');
    }
    accessService.assertCanViewRequest(user, request);

    const attachment = await attachmentModel.findById(attachmentId, connection);
    if (!attachment || Number(attachment.requestId) !== Number(requestId)) {
      throw ApiError.notFound('The evidence file was not found on this service request.');
    }
    if (!canDeleteEvidence(user, attachment)) {
      throw ApiError.forbidden('Only the uploader or a coordinator/supervisor can remove this evidence file.');
    }
    if (LOCKED_STATUSES.includes(request.status) && Number(attachment.uploadedBy) === Number(user.id)) {
      throw ApiError.conflict('Evidence cannot be removed from a closed or rejected request.');
    }

    await attachmentModel.remove(attachmentId, connection);
    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.ATTACHMENT_DELETED,
        entityType: 'SERVICE_REQUEST',
        entityId: requestId,
        oldValues: {
          attachmentId: attachment.id,
          originalName: attachment.originalName,
        },
        ...meta,
      },
      connection
    );

    return attachment;
  });

  removeStoredFileQuietly(result.storedName);
  return { id: Number(attachmentId), removed: true };
}

module.exports = {
  uploadAttachment,
  listAttachments,
  getAttachmentForDownload,
  deleteAttachment,
};
