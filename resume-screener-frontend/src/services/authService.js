/**
 * Auth Service — uses Appwrite SDK directly for authentication.
 * 
 * Auth flow:
 * 1. register() → account.create() (creates Appwrite user)
 * 2. login() → account.createEmailPasswordSession() (creates browser session)
 * 3. getJWT() → account.createJWT() (gets JWT for backend API calls)
 * 4. getCurrentUser() → account.get() (gets user profile with labels)
 * 5. logout() → account.deleteSession('current') (destroys session)
 */
import { account, ID } from '../config/appwrite';

export const authService = {
    /**
     * Register a new user via Appwrite
     * @param {string} email 
     * @param {string} password 
     * @param {string} name 
     * @returns {Promise} Created user object
     */
    register: async (email, password, name) => {
        const user = await account.create(ID.unique(), email, password, name);
        return user;
    },

    /**
     * Login via Appwrite (creates a session)
     * @param {string} email 
     * @param {string} password 
     * @returns {Promise} Session object
     */
    login: async (email, password) => {
        const session = await account.createEmailPasswordSession(email, password);
        return session;
    },

    /**
     * Get a JWT token for backend API calls.
     * Must be called after login (active session required).
     * JWTs are valid for 15 minutes.
     * @returns {Promise<string>} JWT string
     */
    getJWT: async () => {
        const { jwt } = await account.createJWT();
        return jwt;
    },

    /**
     * Get the current logged-in user's profile.
     * Returns user object with labels (roles).
     * @returns {Promise} User object
     */
    getCurrentUser: async () => {
        const user = await account.get();
        return user;
    },

    /**
     * Logout — destroys the current session
     */
    logout: async () => {
        await account.deleteSession('current');
    },

    /**
     * Extract role from user labels.
     * Appwrite labels are set server-side (e.g., "recruiter", "candidate").
     * @param {Object} user - Appwrite user object
     * @returns {string} Role string
     */
    getUserRole: (user) => {
        if (!user || !user.labels) return 'candidate'; // default
        if (user.labels.includes('admin')) return 'admin';
        if (user.labels.includes('recruiter')) return 'recruiter';
        return 'candidate';
    },

    /**
     * Check if a JWT is still valid (basic expiry check)
     * @param {string} jwt 
     * @returns {boolean}
     */
    isJWTValid: (jwt) => {
        if (!jwt) return false;
        try {
            const payload = JSON.parse(atob(jwt.split('.')[1]));
            return payload.exp * 1000 > Date.now();
        } catch {
            return false;
        }
    },
};

export default authService;
