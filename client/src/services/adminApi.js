import api, { unwrapData, unwrapList } from './api';

// Accounts and roles
export async function listRoles() {
  const response = await api.get('/admin/roles');
  return unwrapData(response) ?? [];
}

export async function listUsers(params = {}) {
  const response = await api.get('/admin/users', { params });
  return unwrapList(response);
}

export async function getUser(id) {
  const response = await api.get(`/admin/users/${id}`);
  return unwrapData(response);
}

export async function createUser(payload) {
  const response = await api.post('/admin/users', payload);
  return unwrapData(response);
}

export async function updateUser(id, payload) {
  const response = await api.patch(`/admin/users/${id}`, payload);
  return unwrapData(response);
}

export async function setUserStatus(id, status) {
  const response = await api.patch(`/admin/users/${id}/status`, { status });
  return unwrapData(response);
}

export async function setUserRole(id, role) {
  const response = await api.patch(`/admin/users/${id}/role`, { role });
  return unwrapData(response);
}

export async function resetUserPassword(id, newPassword) {
  const response = await api.patch(`/admin/users/${id}/password`, { newPassword });
  return unwrapData(response);
}

// Service categories
export async function listAllCategories() {
  const response = await api.get('/admin/categories');
  return unwrapData(response) ?? [];
}

export async function createCategory(payload) {
  const response = await api.post('/admin/categories', payload);
  return unwrapData(response);
}

export async function updateCategory(id, payload) {
  const response = await api.patch(`/admin/categories/${id}`, payload);
  return unwrapData(response);
}

export async function setCategoryStatus(id, isActive) {
  const response = await api.patch(`/admin/categories/${id}/status`, { isActive });
  return unwrapData(response);
}

// Service teams
export async function listAllTeams(params = {}) {
  const response = await api.get('/admin/teams', { params });
  return unwrapData(response) ?? [];
}

export async function createTeam(payload) {
  const response = await api.post('/admin/teams', payload);
  return unwrapData(response);
}

export async function updateTeam(id, payload) {
  const response = await api.patch(`/admin/teams/${id}`, payload);
  return unwrapData(response);
}

export async function setTeamStatus(id, isActive) {
  const response = await api.patch(`/admin/teams/${id}/status`, { isActive });
  return unwrapData(response);
}

// Campus locations
export async function listAllLocations(params = {}) {
  const response = await api.get('/admin/locations', { params });
  return unwrapData(response) ?? [];
}

export async function createLocation(payload) {
  const response = await api.post('/admin/locations', payload);
  return unwrapData(response);
}

export async function updateLocation(id, payload) {
  const response = await api.patch(`/admin/locations/${id}`, payload);
  return unwrapData(response);
}

export async function setLocationStatus(id, isActive) {
  const response = await api.patch(`/admin/locations/${id}/status`, { isActive });
  return unwrapData(response);
}

// Settings, audit logs and health
export async function listSettings() {
  const response = await api.get('/admin/settings');
  return unwrapData(response) ?? [];
}

export async function updateSetting(key, value) {
  const response = await api.patch(`/admin/settings/${encodeURIComponent(key)}`, { value });
  return unwrapData(response);
}

export async function listAuditLogs(params = {}) {
  const response = await api.get('/admin/audit-logs', { params });
  return unwrapList(response);
}

export async function getSystemHealth() {
  const response = await api.get('/admin/system-health');
  return unwrapData(response);
}
