import axios from 'axios';

// Prefer Vite env var if available, fallback to localhost:5001
const API_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL)
  ? import.meta.env.VITE_API_URL
  : 'http://localhost:5001';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token') || localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize API errors so callers can show meaningful messages
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      'Request failed';
    return Promise.reject(new Error(message));
  }
);

// Auth functions
export const login = async (credentials) => {
  const response = await api.post('/auth/login', credentials);
  return response.data;
};

export const signup = async (userData) => {
  const response = await api.post('/auth/signup', userData);
  return response.data;
};

export const resendVerification = async (email) => {
  const response = await api.post('/auth/resend-verification', { email });
  return response.data;
};

// Transaction functions
export const getTransactions = async () => {
  const response = await api.get('/transactions');
  return Array.isArray(response.data)
    ? response.data.map(d => ({ ...d, id: d.id || d._id }))
    : [];
};

export const addTransaction = async (transaction) => {
  const response = await api.post('/transactions', transaction);
  const d = response.data;
  return { ...d, id: d.id || d._id };
};

export const updateTransaction = async (id, transaction) => {
  const response = await api.put(`/transactions/${id}`, transaction);
  const d = response.data;
  return { ...d, id: d.id || d._id };
};

export const deleteTransaction = async (id) => {
  const response = await api.delete(`/transactions/${id}`);
  return response.data;
};

// Budget functions
export const getBudgets = async () => {
  const response = await api.get('/budgets');
  return Array.isArray(response.data)
    ? response.data.map(d => ({ ...d, id: d.id || d._id }))
    : [];
};

export const addBudget = async (budget) => {
  const response = await api.post('/budgets', budget);
  const d = response.data;
  return { ...d, id: d.id || d._id };
};

export const updateBudget = async (id, budget) => {
  const response = await api.put(`/budgets/${id}`, budget);
  const d = response.data;
  return { ...d, id: d.id || d._id };
};

export const deleteBudget = async (id) => {
  const response = await api.delete(`/budgets/${id}`);
  return response.data;
};

// User profile function
export const getCurrentUser = async () => {
  const response = await api.get('/me');
  return response.data;
};

// Email alert function
export const sendAlertEmail = async (alertData) => {
  const response = await api.post('/alerts/email', alertData);
  return response.data;
};

export default api;
