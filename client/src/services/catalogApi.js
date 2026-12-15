import api, { unwrapData } from './api';

export async function listCategories() {
  const response = await api.get('/catalog/categories');
  return unwrapData(response) ?? [];
}

export async function listLocations(params = {}) {
  const response = await api.get('/catalog/locations', { params });
  return unwrapData(response) ?? [];
}

export async function listTeams(params = {}) {
  const response = await api.get('/catalog/teams', { params });
  return unwrapData(response) ?? [];
}

export async function listTechnicians(params = {}) {
  const response = await api.get('/catalog/technicians', { params });
  return unwrapData(response) ?? [];
}
