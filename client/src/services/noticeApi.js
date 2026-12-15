import api, { unwrapData, unwrapList } from './api';

export async function listNotices(params = {}) {
  const response = await api.get('/notices', { params });
  return unwrapList(response);
}

export async function getNotice(id) {
  const response = await api.get(`/notices/${id}`);
  return unwrapData(response);
}

export async function createNotice(payload) {
  const response = await api.post('/notices', payload);
  return unwrapData(response);
}

export async function updateNotice(id, payload) {
  const response = await api.patch(`/notices/${id}`, payload);
  return unwrapData(response);
}

export async function deleteNotice(id) {
  const response = await api.delete(`/notices/${id}`);
  return unwrapData(response);
}
