import axios from 'axios';
import { clearSession, readSession } from './tokenStore';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5050/api/v1').replace(
  /\/+$/,
  ''
);

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const session = readSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isLoginRequest = url.includes('/auth/login');
    if (status === 401 && !isLoginRequest) {
      clearSession();
      window.dispatchEvent(new Event('inu:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function unwrapData(response) {
  return response?.data?.data;
}

export function unwrapList(response) {
  return {
    items: response?.data?.data ?? [],
    meta: response?.data?.meta ?? null,
    message: response?.data?.message,
  };
}

export async function downloadBlob(url, { params, fallbackName = 'download' } = {}) {
  const response = await api.get(url, { params, responseType: 'blob' });
  const disposition = response.headers?.['content-disposition'] || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] || fallbackName;
  const blobUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
  return filename;
}

export default api;
