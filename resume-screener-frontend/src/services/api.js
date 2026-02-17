import axios from 'axios';
import useAuthStore from '../store/authStore';
import authService from './authService';

// Base URL for the API
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 120000, // 2 minutes default
});

/**
 * Request interceptor — attaches Appwrite JWT as x-appwrite-jwt header.
 * If JWT is expired, attempts to refresh it before sending the request.
 */
apiClient.interceptors.request.use(
  async (config) => {
    let jwt = useAuthStore.getState().jwt;

    // If JWT exists but is expired, try to refresh
    if (jwt && !authService.isJWTValid(jwt)) {
      try {
        jwt = await useAuthStore.getState().refreshJWT();
      } catch {
        jwt = null;
      }
    }

    if (jwt) {
      config.headers['x-appwrite-jwt'] = jwt;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Session expired — clear auth state and redirect
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============================================
// JOB ENDPOINTS
// ============================================

/**
 * Create a new job posting (Recruiter only)
 * @param {Object} jobData - { title, description, requirements, is_active }
 * @returns {Promise} Created job object
 */
export const createJob = async (jobData) => {
  try {
    const response = await apiClient.post('/jobs/', jobData);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get all jobs
 * @returns {Promise} Array of job objects
 */
export const getAllJobs = async () => {
  try {
    const response = await apiClient.get('/jobs/');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get a specific job by ID
 * @param {string} jobId - Job ID (Appwrite document ID)
 * @returns {Promise} Job object
 */
export const getJobById = async (jobId) => {
  try {
    const response = await apiClient.get(`/jobs/${jobId}`);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Delete a job posting (Recruiter only)
 * @param {string} jobId - Job ID
 * @returns {Promise} Success message
 */
export const deleteJob = async (jobId) => {
  try {
    const response = await apiClient.delete(`/jobs/${jobId}`);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

// ============================================
// APPLICATION / CANDIDATE ENDPOINTS
// ============================================

/**
 * Apply to a specific job with a resume file.
 * @param {string} jobId - Job ID
 * @param {FormData} formData - Must contain 'file' field with resume
 * @returns {Promise} { message, application_id, candidate_id }
 */
export const applyToJob = async (jobId, formData) => {
  try {
    const response = await apiClient.post(`/jobs/${jobId}/apply`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get all candidates for a specific job (Recruiter only)
 * @param {string} jobId - Job ID
 * @returns {Promise} Array of candidate objects
 */
export const getCandidatesByJob = async (jobId) => {
  try {
    const response = await apiClient.get(`/jobs/${jobId}/candidates`);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Match candidates to a job using AI scoring (Recruiter only)
 * @param {string} jobId - Job ID
 * @returns {Promise} Array of { candidate_id, score, match_percentage }
 */
export const matchCandidates = async (jobId) => {
  try {
    const response = await apiClient.post(`/jobs/${jobId}/match`, {}, { timeout: 300000 }); // 5 min
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get applications for the current candidate
 * @returns {Promise} Array of application objects
 */
export const getMyApplications = async () => {
  try {
    const response = await apiClient.get('/applications/my');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Batch upload resumes for a job (Recruiter only)
 * @param {string} jobId - Job ID
 * @param {File[]} files - Array of resume files
 * @returns {Promise} { message, batch_id }
 */
export const batchUpload = async (jobId, files) => {
  try {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));

    const response = await apiClient.post(`/recruiter/jobs/${jobId}/batch-upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get batch upload processing status (Recruiter only)
 * @param {string} batchId - Batch ID
 * @returns {Promise} { batch_id, total, processed, pending, errors }
 */
export const getBatchStatus = async (batchId) => {
  try {
    const response = await apiClient.get(`/recruiter/batch/${batchId}`);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Trigger resume analysis for a job (Recruiter only).
 * Queues selected (or all pending) applications for AI parsing + embedding.
 * @param {string} jobId - Job ID
 * @param {string[]} applicationIds - Specific IDs to analyse, or empty for all pending
 * @returns {Promise} { message, queued, batch_id }
 */
export const analyseResumes = async (jobId, applicationIds = []) => {
  try {
    const response = await apiClient.post(`/jobs/${jobId}/analyse`, {
      application_ids: applicationIds,
    }, { timeout: 300000 }); // 5 min — synchronous processing can be slow
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

// ============================================
// ANALYTICS ENDPOINTS
// ============================================

/**
 * Get aggregated dashboard analytics (Recruiter only)
 * @returns {Promise} { total_jobs, active_jobs, total_candidates, total_applications, status_breakdown, recent_applications, jobs_with_counts }
 */
export const getDashboardAnalytics = async () => {
  try {
    const response = await apiClient.get('/analytics/dashboard');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * Get analytics for the current candidate
 * @returns {Promise} { total_applied, total_approved, total_pending, total_rejected, last_application_date, application_timeline, status_breakdown }
 */
export const getCandidateAnalytics = async () => {
  try {
    const response = await apiClient.get('/analytics/candidate');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

// ============================================
// HEALTH CHECK
// ============================================

/**
 * Check if API is reachable
 * @returns {Promise<boolean>} True if API is reachable
 */
export const checkApiHealth = async () => {
  try {
    const response = await apiClient.get('/health');
    return response.status === 200;
  } catch (error) {
    return false;
  }
};

/**
 * Set the user's role after registration (one-time)
 * @param {string} role - 'candidate' or 'recruiter'
 * @returns {Promise} { message, role }
 */
export const setUserRole = async (role) => {
  try {
    const response = await apiClient.post('/auth/set-role', { role });
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Handle API errors and format them consistently
 */
const handleApiError = (error) => {
  if (error.response) {
    return {
      message: error.response.data.message || error.response.data.detail || 'An error occurred',
      status: error.response.status,
      data: error.response.data,
    };
  } else if (error.request) {
    return {
      message: 'No response from server. Please check your internet connection.',
      status: 0,
    };
  } else {
    return {
      message: error.message || 'An unexpected error occurred',
      status: -1,
    };
  }
};

/**
 * Create FormData with a file for resume uploads.
 * Note: backend expects the field name 'file' (not 'resume').
 */
export const createFormDataWithFile = (file, additionalData = {}) => {
  const formData = new FormData();
  formData.append('file', file);

  Object.keys(additionalData).forEach((key) => {
    formData.append(key, additionalData[key]);
  });

  return formData;
};

// Export the configured axios instance for custom requests
export default apiClient;