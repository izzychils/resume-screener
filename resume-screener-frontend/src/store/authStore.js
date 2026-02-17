import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import authService from '../services/authService';
import { setUserRole } from '../services/api';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      jwt: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      /**
       * Register a new user via Appwrite SDK.
       * After registration, automatically logs them in.
       */
      register: async (email, password, name, role = 'candidate') => {
        set({ isLoading: true, error: null });
        try {
          await authService.register(email, password, name);
          // Auto-login after registration
          const result = await get().login(email, password);

          if (result?.success) {
            // Assign role via backend (sets Appwrite label)
            try {
              await setUserRole(role);
              // Re-fetch user so labels are updated
              const user = await authService.getCurrentUser();
              const updatedRole = authService.getUserRole(user);
              set({ user: { ...user, role: updatedRole } });
            } catch (roleErr) {
              console.error('Failed to set role:', roleErr);
              // Registration succeeded but role setting failed — user can still use the app
            }
          }

          return { ...result, role };
        } catch (error) {
          const message = error.message || 'Registration failed';
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      /**
       * Login via Appwrite SDK.
       * Creates session → fetches JWT → fetches user profile.
       */
      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          // 1. Create Appwrite session
          await authService.login(email, password);

          // 2. Get JWT for backend API calls
          const jwt = await authService.getJWT();

          // 3. Get user profile (includes labels for role)
          const user = await authService.getCurrentUser();
          const role = authService.getUserRole(user);

          set({
            user: { ...user, role },
            jwt,
            isAuthenticated: true,
            isLoading: false,
          });
          return { success: true, role };
        } catch (error) {
          const message = error.message || 'Login failed';
          set({
            error: message,
            isLoading: false,
          });
          return { success: false, error: message };
        }
      },

      /**
       * Logout — destroys Appwrite session and clears state.
       */
      logout: async () => {
        try {
          await authService.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          // Explicitly clear persisted auth state from localStorage
          localStorage.removeItem('auth-storage');
          set({
            user: null,
            jwt: null,
            isAuthenticated: false,
            error: null,
          });
        }
      },

      /**
       * Initialize auth — checks for existing Appwrite session on app startup.
       * Called once in App.jsx useEffect.
       */
      initAuth: async () => {
        set({ isLoading: true });
        try {
          const user = await authService.getCurrentUser();
          const role = authService.getUserRole(user);

          // Refresh JWT if needed
          let jwt = get().jwt;
          if (!jwt || !authService.isJWTValid(jwt)) {
            jwt = await authService.getJWT();
          }

          set({
            user: { ...user, role },
            jwt,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          // No active session
          set({
            user: null,
            jwt: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      /**
       * Refresh JWT — call this when the JWT expires (every 15 min).
       */
      refreshJWT: async () => {
        try {
          const jwt = await authService.getJWT();
          set({ jwt });
          return jwt;
        } catch (error) {
          console.error('JWT refresh failed:', error);
          // Session may have expired — force logout
          await get().logout();
          return null;
        }
      },

      /**
       * Fetch current user profile from Appwrite.
       */
      fetchUser: async () => {
        set({ isLoading: true });
        try {
          const user = await authService.getCurrentUser();
          const role = authService.getUserRole(user);
          set({
            user: { ...user, role },
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: error.message,
          });
        }
      },

      // Clear error
      clearError: () => set({ error: null }),

      // Role checks (read from Appwrite labels stored on user object)
      isRecruiter: () => {
        const user = get().user;
        return user?.role === 'recruiter' || user?.role === 'admin';
      },

      isCandidate: () => {
        const user = get().user;
        return user?.role === 'candidate' || !user?.role;
      },
    }),
    {
      name: 'auth-storage',
      getStorage: () => localStorage,
      partialize: (state) => ({
        user: state.user,
        jwt: state.jwt,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

export default useAuthStore;