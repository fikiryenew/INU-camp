const notificationService = require('../services/notificationService');
const { success } = require('../utils/response');
const { getPagination, paginationMeta } = require('../utils/pagination');
const { parseIdParam } = require('../utils/params');
const ApiError = require('../utils/ApiError');

async function list(req, res, next) {
  try {
    const pagination = getPagination(req.query, {
      allowedSort: ['createdAt'],
      defaultSort: 'createdAt',
    });
    const unreadOnly = String(req.query.unreadOnly || '').toLowerCase() === 'true';

    const { rows, total } = await notificationService.listForUser(req.user.id, {
      unreadOnly,
      limit: pagination.limit,
      offset: pagination.offset,
    });

    return success(
      res,
      rows.map((row) => ({ ...row, isRead: Boolean(row.isRead) })),
      'Notifications loaded.',
      200,
      paginationMeta(total, pagination.page, pagination.limit)
    );
  } catch (error) {
    return next(error);
  }
}

async function unreadCount(req, res, next) {
  try {
    const count = await notificationService.unreadCount(req.user.id);
    return success(res, { unread: count }, 'Unread notification count loaded.');
  } catch (error) {
    return next(error);
  }
}

async function markRead(req, res, next) {
  try {
    const notificationId = parseIdParam(req.params.id, 'notification identifier');
    const notification = await notificationService.markRead(req.user.id, notificationId);
    if (!notification) {
      throw ApiError.notFound('The notification was not found.');
    }
    return success(res, { ...notification, isRead: Boolean(notification.isRead) }, 'Notification marked as read.');
  } catch (error) {
    return next(error);
  }
}

async function markAllRead(req, res, next) {
  try {
    const updated = await notificationService.markAllRead(req.user.id);
    return success(res, { updated }, 'All notifications marked as read.');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  list,
  unreadCount,
  markRead,
  markAllRead,
};
