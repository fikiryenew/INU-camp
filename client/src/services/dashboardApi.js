import api, { unwrapData } from './api';

export async function getDashboard() {
  const response = await api.get('/dashboard');
  return unwrapData(response);
}
