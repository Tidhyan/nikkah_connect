import { create } from 'zustand';
import storage from '@/src/utils/storage';

interface User {
  user_id: string;
  email: string;
  name: string;
  profile_completed: boolean;
  is_premium: boolean;
  verified?: boolean;
  profile?: any;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => Promise<void>;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,

  setUser: (user) => set({ user }),

  setToken: async (token) => {
    if (token) {
      await storage.setItem('token', token);
    } else {
      await storage.removeItem('token');
    }
    set({ token });
  },

  logout: async () => {
    await storage.removeItem('token');
    set({ user: null, token: null });
  },

  initialize: async () => {
    try {
      const token = await storage.getItem('token');
      if (token) {
        set({ token, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      console.error('Failed to initialize auth:', error);
      set({ isLoading: false });
    }
  },
}));
