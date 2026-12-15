import api, { downloadBlob, unwrapData } from './api';

export async function getOverview(params = {}) {
  const response = await api.get('/reports/overview', { params });
  return unwrapData(response);
}

export async function getCategoryReport(params = {}) {
  const response = await api.get('/reports/categories', { params });
  return unwrapData(response);
}

export async function getTeamReport(params = {}) {
  const response = await api.get('/reports/teams', { params });
  return unwrapData(response);
}

export async function getTrendReport(params = {}) {
  const response = await api.get('/reports/trends', { params });
  return unwrapData(response);
}

export async function exportReport(params = {}, format = 'csv') {
  return downloadBlob('/reports/export', {
    params: { ...params, format },
    fallbackName: `inu-campserve-service-report.${format}`,
  });
}
