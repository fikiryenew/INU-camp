const notificationModel = require('../models/notificationModel');
const userModel = require('../models/userModel');

async function create(recipientId, payload, connection = null) {
  if (!recipientId) {
    return null;
  }
  return notificationModel.create(
    {
      recipientId,
      requestId: payload.requestId || null,
      type: payload.type,
      title: payload.title,
      message: payload.message,
    },
    connection
  );
}

/**
 * Create the same in-app notification for every active account in the listed
 * roles. Recipients are de-duplicated and the acting user is excluded.
 */
async function notifyRoles(roleNames, payload, { excludeUserId = null } = {}, connection = null) {
  const recipientIds = await userModel.findActiveIdsByRoles(roleNames, connection);
  const uniqueIds = [...new Set(recipientIds.map(Number))].filter(
    (id) => !excludeUserId || id !== Number(excludeUserId)
  );

  if (!uniqueIds.length) {
    return 0;
  }

  return notificationModel.createMany(
    uniqueIds.map((recipientId) => ({
      recipientId,
      requestId: payload.requestId || null,
      type: payload.type,
      title: payload.title,
      message: payload.message,
    })),
    connection
  );
}

async function createForUsers(userIds, payload, { excludeUserId = null } = {}, connection = null) {
  const uniqueIds = [...new Set(userIds.map(Number).filter(Boolean))].filter(
    (id) => !excludeUserId || id !== Number(excludeUserId)
  );
  if (!uniqueIds.length) {
    return 0;
  }
  return notificationModel.createMany(
    uniqueIds.map((recipientId) => ({
      recipientId,
      requestId: payload.requestId || null,
      type: payload.type,
      title: payload.title,
      message: payload.message,
    })),
    connection
  );
}

async function listForUser(userId, options = {}, connection = null) {
  return notificationModel.listByRecipient(userId, options, connection);
}

async function unreadCount(userId, connection = null) {
  return notificationModel.unreadCount(userId, connection);
}

async function markRead(userId, id, connection = null) {
  const notification = await notificationModel.markRead(id, userId, connection);
  return notification;
}

async function markAllRead(userId, connection = null) {
  return notificationModel.markAllRead(userId, connection);
}

module.exports = {
  create,
  createForUsers,
  notifyRoles,
  listForUser,
  unreadCount,
  markRead,
  markAllRead,
};
