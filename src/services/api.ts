import axios from 'axios';

/**
 * Shared Axios HTTP client instance.
 * Set `baseURL` or add auth interceptors here as your backend API grows.
 */
export const apiClient = axios.create({
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});
