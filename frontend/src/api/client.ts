import axios from 'axios';
import { useAuthStore } from '@/src/store/authStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL + '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

// Auth
export const register = (data: { email: string; password: string; name: string }) =>
  api.post('/auth/register', data);

export const login = (data: { email: string; password: string }) =>
  api.post('/auth/login', data);

export const getMe = () => api.get('/auth/me');

// Profile
export const updateProfile = (data: any) => api.put('/profile', data);

export const getProfile = (userId: string) => api.get(`/profile/${userId}`);

// Discover
export const getDiscoverUsers = () => api.get('/discover');

export const swipeUser = (data: { target_user_id: string; action: string }) =>
  api.post('/swipe', data);

// Matches
export const getMatches = () => api.get('/matches');

// Messages
export const getMessages = (matchId: string) => api.get(`/messages/${matchId}`);

export const sendMessage = (data: { receiver_id: string; content: string }) =>
  api.post('/messages', data);

// Compatibility
export const calculateCompatibility = (targetUserId: string) =>
  api.post('/compatibility', { target_user_id: targetUserId });

// Report/Block
export const reportUser = (data: { reported_user_id: string; reason: string; description?: string }) =>
  api.post('/report', data);

export const blockUser = (userId: string) => api.post(`/block/${userId}`);

// Premium
export const upgradePremium = () => api.post('/upgrade-premium');

export default api;
