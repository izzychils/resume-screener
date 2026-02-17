# Resume Screener Integration Guide

This document outlines how the Frontend (React + Appwrite SDK) integrates with the Backend (FastAPI + Appwrite SDK).

## Authentication Flow

### 1. Frontend (Client-Side)
- **Library**: `appwrite` (npm package)
- **Configuration**: `src/config/appwrite.js` initializes the Client with Endpoint and Project ID.
- **Login**: `authService.login(email, password)` calls `account.createEmailPasswordSession()`. This creates a session cookie in the browser.
- **JWT**: `authService.getJWT()` calls `account.createJWT()`. This returns a JWT string valid for 15 minutes.
- **Requests**: All requests to the Backend include this JWT in the `x-appwrite-jwt` header (handled by `apiClient` interceptor in `src/services/api.js`).

### 2. Backend (Server-Side)
- **Library**: `appwrite` (Python package)
- **Verification**: `core.auth.get_current_user` extracts the JWT from `x-appwrite-jwt` header.
- **Client**: It uses `Client().set_jwt(token)` to impersonate the user and verify the session via `Account.get()`.
- **Role Check**: User roles are determined by Appwrite **Labels** (e.g., `recruiter`, `admin`, `candidate`).

## Role Management

- **Frontend**: `useAuthStore` checks `user.labels` to determine if a user is a Recruiter or Candidate.
  - `isRecruiter`: User has `recruiter` or `admin` label.
  - `isCandidate`: User has `candidate` label (or no label).
- **Backend**: `require_recruiter` dependency checks if the authenticated user has the `recruiter` label.

## API Endpoints

### Jobs
| Method | Endpoint | Access | Description |
|r---|---|---|---|
| GET | `/jobs/` | Public/Auth | List all active jobs |
| POST | `/jobs/` | Recruiter | Create a new job |
| DELETE | `/jobs/{job_id}` | Recruiter | Delete a job |
| GET | `/jobs/{job_id}/candidates` | Recruiter | Get all candidates for a job |

### Candidates & Applications
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/jobs/{job_id}/apply` | Candidate/Guest | Apply with resume (file upload) |
| GET | `/applications/my` | Candidate | Get own application status |
| POST | `/jobs/{job_id}/match` | Recruiter | AI-match candidates to job |

## Environment Variables

### Frontend (`.env`)
```
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
VITE_APPWRITE_PROJECT_ID=your_project_id
```

### Backend (`.env`)
```
APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your_project_id
APPWRITE_API_KEY=your_server_api_key
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```
