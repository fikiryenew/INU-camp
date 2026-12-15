import api, { unwrapData } from './api';

export async function login({ identifier, password }) {
  const response = await api.post('/auth/login', { identifier, password });
  return unwrapData(response);
}

export async function register(payload) {
  const response = await api.post('/auth/register', payload);
  return unwrapData(response);
}

export async function me() {
  const response = await api.get('/auth/me');
  return unwrapData(response);
}

export async function updateProfile(payload) {
  const response = await api.patch('/auth/me', payload);
  return unwrapData(response);
}

export async function changePassword(payload) {
  const response = await api.patch('/auth/password', payload);
  return unwrapData(response);
}

export async function logout() {
  const response = await api.post('/auth/logout');
  return unwrapData(response);
}
