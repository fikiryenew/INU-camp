import api, { unwrapData, unwrapList } from './api';

export async function listNotifications(params = {}) {
  const response = await api.get('/notifications', { params });
  return unwrapList(response);
}

export async function getUnreadCount() {
  const response = await api.get('/notifications/unread-count');
  return unwrapData(response)?.unread ?? 0;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return unwrapData(response);
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all');
  return unwrapData(response);
}
