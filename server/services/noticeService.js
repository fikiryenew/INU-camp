const ApiError = require('../utils/ApiError');
const { withTransaction } = require('../config/database');
const { ROLES, NOTICE_STATUS, AUDIT_ACTIONS } = require('../config/constants');
const noticeModel = require('../models/noticeModel');
const auditService = require('./auditService');
const { getPagination, paginationMeta } = require('../utils/pagination');

const NOTICE_MANAGER_ROLES = [ROLES.SYSTEM_ADMINISTRATOR, ROLES.SERVICE_SUPERVISOR];

function todayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function withComputedStatus(notice) {
  if (!notice) {
    return notice;
  }
  const today = todayString();
  let status = NOTICE_STATUS.EXPIRED;
  if (!notice.isPublished) {
    status = 'Unpublished';
  } else if (notice.postedDate > today) {
    status = NOTICE_STATUS.SCHEDULED;
  } else if (notice.expiryDate >= today) {
    status = NOTICE_STATUS.ACTIVE;
  }
  return { ...notice, isPublished: Boolean(notice.isPublished), status };
}

async function listNotices(user, query = {}) {
  const pagination = getPagination(query, {
    allowedSort: ['postedDate', 'expiryDate', 'createdAt'],
    defaultSort: 'postedDate',
  });

  const includeUnpublished =
    String(query.includeUnpublished || '').toLowerCase() === 'true' &&
    NOTICE_MANAGER_ROLES.includes(user.roleName);

  const { rows, total } = await noticeModel.list(
    {
      activeOnly: !includeUnpublished && !NOTICE_MANAGER_ROLES.includes(user.roleName),
      includeUnpublished,
      limit: pagination.limit,
      offset: pagination.offset,
      today: todayString(),
    }
  );

  return {
    items: rows.map(withComputedStatus),
    meta: paginationMeta(total, pagination.page, pagination.limit),
  };
}

async function getNotice(user, noticeId) {
  const notice = await noticeModel.findById(noticeId);
  if (!notice) {
    throw ApiError.notFound('The campus notice was not found.');
  }
  if (!notice.isPublished && !NOTICE_MANAGER_ROLES.includes(user.roleName)) {
    throw ApiError.notFound('The campus notice was not found.');
  }
  return withComputedStatus(notice);
}

function assertNoticeManager(user) {
  if (!NOTICE_MANAGER_ROLES.includes(user.roleName)) {
    throw ApiError.forbidden(
      'Only a service supervisor or system administrator can manage campus notices.',
      'NOTICE_MANAGEMENT_NOT_PERMITTED'
    );
  }
}

async function createNotice(user, data, meta = {}) {
  assertNoticeManager(user);

  if (data.expiryDate < data.postedDate) {
    throw ApiError.unprocessable('The expiry date must be on or after the posting date.');
  }

  const notice = await withTransaction(async (connection) => {
    const row = await noticeModel.create(
      {
        title: data.title.trim(),
        description: data.description.trim(),
        postedBy: user.id,
        postedDate: data.postedDate,
        expiryDate: data.expiryDate,
        isPublished: data.isPublished !== false,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.NOTICE_CREATED,
        entityType: 'SERVICE_NOTICE',
        entityId: row.id,
        newValues: { title: row.title, postedDate: row.postedDate, expiryDate: row.expiryDate },
        ...meta,
      },
      connection
    );

    return row;
  });

  return withComputedStatus(notice);
}

async function updateNotice(user, noticeId, data, meta = {}) {
  assertNoticeManager(user);

  const existing = await noticeModel.findById(noticeId);
  if (!existing) {
    throw ApiError.notFound('The campus notice was not found.');
  }

  const postedDate = data.postedDate || existing.postedDate;
  const expiryDate = data.expiryDate || existing.expiryDate;
  if (expiryDate < postedDate) {
    throw ApiError.unprocessable('The expiry date must be on or after the posting date.');
  }

  const notice = await withTransaction(async (connection) => {
    const row = await noticeModel.update(
      noticeId,
      {
        title: data.title ? data.title.trim() : undefined,
        description: data.description !== undefined ? data.description.trim() : undefined,
        postedDate: data.postedDate,
        expiryDate: data.expiryDate,
        isPublished: data.isPublished,
      },
      connection
    );

    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.NOTICE_UPDATED,
        entityType: 'SERVICE_NOTICE',
        entityId: noticeId,
        oldValues: { title: existing.title, postedDate: existing.postedDate, expiryDate: existing.expiryDate },
        newValues: {
          title: row.title,
          postedDate: row.postedDate,
          expiryDate: row.expiryDate,
          isPublished: Boolean(row.isPublished),
        },
        ...meta,
      },
      connection
    );

    return row;
  });

  return withComputedStatus(notice);
}

async function deactivateNotice(user, noticeId, meta = {}) {
  assertNoticeManager(user);

  const existing = await noticeModel.findById(noticeId);
  if (!existing) {
    throw ApiError.notFound('The campus notice was not found.');
  }
  if (!existing.isPublished) {
    return withComputedStatus(existing);
  }

  const notice = await withTransaction(async (connection) => {
    const row = await noticeModel.deactivate(noticeId, connection);
    await auditService.record(
      {
        actorId: user.id,
        action: AUDIT_ACTIONS.NOTICE_DEACTIVATED,
        entityType: 'SERVICE_NOTICE',
        entityId: noticeId,
        oldValues: { title: existing.title, isPublished: true },
        ...meta,
      },
      connection
    );
    return row;
  });

  return withComputedStatus(notice);
}

module.exports = {
  listNotices,
  getNotice,
  createNotice,
  updateNotice,
  deactivateNotice,
  todayString,
};
