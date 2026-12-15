import api, { downloadBlob, unwrapData, unwrapList } from './api';

export async function listRequests(params = {}) {
  const response = await api.get('/requests', { params });
  return unwrapList(response);
}

export async function getRequest(id) {
  const response = await api.get(`/requests/${id}`);
  return unwrapData(response);
}

export async function createRequest(payload) {
  const formData = new FormData();
  formData.append('categoryId', payload.categoryId);
  formData.append('title', payload.title);
  formData.append('description', payload.description);
  if (payload.locationId) formData.append('locationId', payload.locationId);
  if (payload.locationText) formData.append('locationText', payload.locationText);
  if (payload.priority) formData.append('priority', payload.priority);
  if (payload.attachment) formData.append('attachment', payload.attachment);

  const response = await api.post('/requests', formData);
  return unwrapData(response);
}

export async function getRequestHistory(id) {
  const response = await api.get(`/requests/${id}/history`);
  return unwrapData(response);
}

export async function updatePriority(id, payload) {
  const response = await api.patch(`/requests/${id}/priority`, payload);
  return unwrapData(response);
}

export async function changeStatus(id, payload) {
  const response = await api.patch(`/requests/${id}/status`, payload);
  return unwrapData(response);
}

export async function assignRequest(id, payload) {
  const response = await api.post(`/requests/${id}/assignments`, payload);
  return unwrapData(response);
}

export async function listAssignments(id) {
  const response = await api.get(`/requests/${id}/assignments`);
  return unwrapData(response);
}

export async function createWorkUpdate(id, payload) {
  const response = await api.post(`/requests/${id}/work-updates`, payload);
  return unwrapData(response);
}

export async function listWorkUpdates(id) {
  const response = await api.get(`/requests/${id}/work-updates`);
  return unwrapData(response);
}

export async function requestClarification(id, payload) {
  const response = await api.post(`/requests/${id}/clarifications`, payload);
  return unwrapData(response);
}

export async function respondToClarification(id, clarificationId, payload) {
  const response = await api.post(`/requests/${id}/clarifications/${clarificationId}/responses`, payload);
  return unwrapData(response);
}

export async function listMessages(id) {
  const response = await api.get(`/requests/${id}/messages`);
  return unwrapData(response);
}

export async function uploadAttachment(id, file) {
  const formData = new FormData();
  formData.append('attachment', file);
  const response = await api.post(`/requests/${id}/attachments`, formData);
  return unwrapData(response);
}

export async function listAttachments(id) {
  const response = await api.get(`/requests/${id}/attachments`);
  return unwrapData(response);
}

export async function downloadAttachment(id, attachment) {
  return downloadBlob(`/requests/${id}/attachments/${attachment.id}/download`, {
    fallbackName: attachment.originalName || `request-${id}-attachment`,
  });
}

export async function deleteAttachment(id, attachmentId) {
  const response = await api.delete(`/requests/${id}/attachments/${attachmentId}`);
  return unwrapData(response);
}

export async function submitFeedback(id, payload) {
  const response = await api.post(`/requests/${id}/feedback`, payload);
  return unwrapData(response);
}

export async function getFeedback(id) {
  const response = await api.get(`/requests/${id}/feedback`);
  return unwrapData(response);
}
