import axios from 'axios';
import { idempotencyHeader } from '@/utils/idempotency';
import { getAccessToken, renewOrEnd } from './session';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 20000,
  withCredentials: true, // login sets the refresh cookie
});

// Attach the access token to every request.
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Unwrap { success, data } and turn every failure into an Error with a readable message.
api.interceptors.response.use(
  (response) => (response.config.responseType === 'blob' ? response.data : response.data.data),
  async (error) => {
    const status = error.response?.status;

    // Access token expired: get a new one with the refresh cookie and repeat the request once.
    const { config } = error;
    if (status === 401 && config.headers.Authorization && !config.retried) {
      // Another request may have renewed it already while this one was on its way.
      if (config.headers.Authorization === `Bearer ${getAccessToken()}`) await renewOrEnd();
      return api({ ...config, retried: true });
    }

    let message = error.response?.data?.message;

    // Blob requests (photos, PDF) return their error JSON as a Blob.
    if (!message && error.response?.data instanceof Blob) {
      try {
        message = JSON.parse(await error.response.data.text()).message;
      } catch {
        /* not JSON */
      }
    }
    if (!message) {
      message = error.request && !error.response ? 'Cannot reach the server' : error.message;
    }

    return Promise.reject(Object.assign(new Error(message), { status }));
  },
);

/** Standard list/get/create/update/delete calls for an admin resource. */
export function crud(path) {
  return {
    list: (params) => api.get(path, { params }),
    get: (id) => api.get(`${path}/${id}`),
    /** key: optional idempotency key, so a repeated submit can't create two records */
    create: (data, key) => api.post(path, data, idempotencyHeader(key)),
    update: (id, data) => api.put(`${path}/${id}`, data),
    remove: (id) => api.delete(`${path}/${id}`),
  };
}

export function uploadPhoto(path, file) {
  const form = new FormData();
  form.append('photo', file);
  return api.post(path, form);
}

export function checkHealth() {
  return api.get('/health');
}

export default api;
