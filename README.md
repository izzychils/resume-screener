<<<<<<< HEAD
# Resume Screening MVP (Backend v2)

This backend facilitates Resume Screening using **Appwrite** for data/auth and **Qdrant** for vector search.

## Features

-   **Resume Parsing**: Automatically extracts skills, experience, and contact info from PDF/DOCX resumes.
-   **Vector Search**: Embeds resume text and allows semantic search for candidates matching job descriptions.
-   **Batch Processing**: Recruiter can upload zip archives or multiple resumes for batch processing.
-   **RBAC**: Role-based access control (Recruiter vs Candidate).

## Tech Stack

-   **Framework**: FastAPI
-   **Database & Auth**: Appwrite Cloud
-   **Vector Store**: Qdrant (local via Docker)
-   **Background Tasks**: RQ (Redis Queue)
-   **Embeddings**: OpenAI (default) or Local (SentenceTransformers)

## Setup

1.  **Prerequisites**:
    -   Docker & Docker Compose
    -   Python 3.10+
    -   Appwrite Cloud Account (Project ID, API Key)

2.  **Environment Variables**:
    rename `.env.example` to `env` and fill in the details.
    
    ```bash
    cp .env.example env
    ```

3.  **Start Services**:
    ```bash
    docker-compose up -d
    ```
    This starts Qdrant and Redis.

4.  **Install Dependencies**:
    ```bash
    pip install -r backend/requirements.txt
    ```

5.  **Initialize Appwrite**:
    Run the setup script to create collections and attributes.
    ```bash
    python scripts/setup_appwrite.py
    ```

6.  **Run Backend**:
    ```bash
    uvicorn backend.app.main:app --reload
    ```

7.  **Run Worker**:
    ```bash
    # Linux/Mac
    rq worker resumes --url redis://localhost:6379/0

    # Windows
    rq worker resumes --worker-class rq.SimpleWorker --url redis://localhost:6379/0
    ```

## API Documentation

Access the Swagger UI at `http://localhost:8000/docs`.

## Testing

Run tests using pytest:

```bash
# Run v2 API tests
python -m pytest backend/tests/test_api_v2.py
```
=======
# 📄 AI-Powered Resume Screening System

An intelligent resume screening platform that uses **Google Gemini AI** for parsing, scoring, and ranking job candidates. Built with a **React** frontend and **FastAPI** backend, integrated with **Appwrite** for authentication & storage, **Qdrant** for vector similarity search, and **Google Gemini** for AI-powered analysis.

---

## 🎯 What Does This System Do?

This application automates the resume screening process for recruiters while providing a seamless job application experience for candidates.

### For Recruiters
- **Create & Manage Jobs** — Post job listings with titles, descriptions, and requirements
- **Batch Upload Resumes** — Upload up to 50 resumes at once (PDF, DOCX, TXT)
- **AI-Powered Analysis** — Automatically parse resumes using Google Gemini to extract skills, experience, education, and summaries
- **Smart Candidate Ranking** — AI scores each candidate against the job description and displays a ranked leaderboard with match percentages
- **PDF Report Export** — Download candidate ranking reports as professional PDFs
- **Analytics Dashboard** — View hiring metrics: total jobs, applications, status breakdowns, and trends

### For Candidates
- **Browse Jobs** — View all active job postings
- **Apply with Resume** — Upload a resume directly to a specific job
- **Track Applications** — See application statuses (pending, processed, approved, rejected)
- **Personal Analytics** — View application history, approval rates, and timelines

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                     │
│  Vite + React 19 + TailwindCSS 4 + Framer Motion       │
│  Pages: Home, Login, Register, Dashboard, BatchUpload,  │
│         JobBrowse, Apply, Analytics, Profile            │
│  State: Zustand  |  Auth: Appwrite SDK  |  HTTP: Axios  │
└────────────────────────┬────────────────────────────────┘
                         │ REST API (JSON)
                         ▼
┌─────────────────────────────────────────────────────────┐
│                   BACKEND (FastAPI)                      │
│  api.py — All REST endpoints                            │
│  worker.py — Resume processing pipeline                 │
│  Services:                                              │
│    ├── gpt_parser.py — Gemini-based resume parsing      │
│    ├── embeddings.py — Google text-embedding-004         │
│    ├── vector_store.py — Qdrant vector search           │
│    ├── scorer.py — AI candidate-job scoring             │
│    └── llm.py — Gemini LLM service                     │
└───────┬──────────┬──────────┬───────────────────────────┘
        │          │          │
        ▼          ▼          ▼
   ┌─────────┐ ┌────────┐ ┌──────────────┐
   │ Appwrite │ │ Qdrant │ │ Google       │
   │ Cloud    │ │ Cloud  │ │ Gemini API   │
   │ (Auth,   │ │(Vector │ │ (Parsing,    │
   │  DB,     │ │ Search)│ │  Embeddings, │
   │  Storage)│ │        │ │  Scoring)    │
   └─────────┘ └────────┘ └──────────────┘
```

---

## 📂 Project Structure

```
resume-screener/
├── resume-screener-frontend/        # React Frontend
│   ├── src/
│   │   ├── components/              # Reusable UI components
│   │   │   ├── analytics/           # Chart components
│   │   │   ├── application/         # Application-related UI
│   │   │   ├── candidates/          # Candidate details/cards
│   │   │   ├── common/              # Button, Card, Modal, Toast, etc.
│   │   │   ├── jobs/                # Job cards and forms
│   │   │   └── layout/              # Navbar, DashboardLayout
│   │   ├── config/                  # Appwrite config, env, theme
│   │   ├── hooks/                   # Custom React hooks
│   │   ├── pages/
│   │   │   ├── auth/                # Login, Register
│   │   │   ├── candidate/           # JobBrowse, Apply, MyApplications
│   │   │   ├── recruiter/           # Dashboard, BatchUpload, Analytics
│   │   │   ├── public/              # Home page
│   │   │   └── error/               # 404 page
│   │   ├── routes/                  # ProtectedRoute, RoleBasedRoute
│   │   ├── services/                # API client, auth service
│   │   ├── store/                   # Zustand state stores
│   │   └── utils/                   # Helpers, formatters, validators
│   ├── package.json
│   └── vite.config.js
│
├── Resume_Screener/                 # Python Backend
│   ├── backend/
│   │   └── app/
│   │       ├── api.py               # All FastAPI route handlers
│   │       ├── main.py              # App entry point & middleware
│   │       ├── models.py            # Pydantic models
│   │       ├── schemas.py           # Request/response schemas
│   │       ├── worker.py            # Resume processing pipeline
│   │       ├── core/
│   │       │   ├── config.py        # Environment settings
│   │       │   └── appwrite.py      # Appwrite client singleton
│   │       └── services/
│   │           ├── embeddings.py    # Google embedding service
│   │           ├── gpt_parser.py    # Gemini resume parser
│   │           ├── llm.py           # Gemini LLM service
│   │           ├── scorer.py        # Candidate-job scoring
│   │           ├── vector_store.py  # Qdrant vector DB client
│   │           └── util.py          # Shared utilities
│   ├── .env                         # Environment variables (DO NOT COMMIT)
│   ├── .env.example                 # Template for .env
│   └── backend/requirements.txt     # Python dependencies
│
└── README.md                        # This file
```

---

## 🔧 Prerequisites

Before setting up, make sure you have:

| Tool | Version | Download |
|------|---------|----------|
| **Node.js** | 18+ | [nodejs.org](https://nodejs.org/) |
| **Python** | 3.11+ | [python.org](https://www.python.org/) |
| **Git** | Latest | [git-scm.com](https://git-scm.com/) |

### Cloud Services (Free Tier)

| Service | Purpose | Sign Up |
|---------|---------|---------|
| **Appwrite Cloud** | Auth, Database, File Storage | [cloud.appwrite.io](https://cloud.appwrite.io) |
| **Google AI Studio** | Gemini API Key | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **Qdrant Cloud** | Vector Similarity Search | [cloud.qdrant.io](https://cloud.qdrant.io) |

---

## 🚀 Setup Guide

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/resume-screener.git
cd resume-screener
```

---

### 2. Backend Setup

```bash
# Navigate to backend
cd Resume_Screener

# Create virtual environment
python -m venv .venv

# Activate it
# Windows:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt
```

#### Configure Environment

Copy the example env file and fill in your credentials:

```bash
copy .env.example .env     # Windows
# cp .env.example .env     # macOS/Linux
```

Edit `.env` with your API keys:

```env
# Appwrite Configuration
APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your_appwrite_project_id
APPWRITE_API_KEY=your_appwrite_api_key

# Google / Gemini (get from aistudio.google.com/apikey)
GOOGLE_API_KEY=your_google_api_key

# Qdrant Cloud (get from cloud.qdrant.io)
QDRANT_URL=https://your-cluster.region.cloud.qdrant.io:6333
QDRANT_API_KEY=your_qdrant_api_key

# Redis (optional — app falls back to synchronous processing if unavailable)
REDIS_URL=redis://localhost:6379/0

# Embedding Provider
EMBEDDING_PROVIDER=google

# Worker & Upload Config
WORKER_CONCURRENCY=4
MAX_RESUME_FILE_SIZE_MB=10
ALLOWED_RESUME_TYPES=pdf,docx,txt
```

#### Appwrite Setup

In your Appwrite Console, create:

1. **Database** named `default` with collections:
   - `jobs` — fields: `title`, `description`, `requirements`, `is_active`, `owner_id`
   - `candidates` — fields: `user_id`, `name`, `email`, `skills`, `experience`, `education`, `summary`
   - `applications` — fields: `job_id`, `candidate_id`, `resume_file_id`, `status`, `parsed_summary`, `embedding_id`, `match_score`, `batch_id`
2. **Storage Bucket** named `resumes` for resume file uploads

#### Run the Backend

```bash
uvicorn backend.app.main:app --reload
```

The API will be available at `http://127.0.0.1:8000`

---

### 3. Frontend Setup


```bash
#Ensure you have node.js downloaded if not nothing would work
search up node.js on google to download it 

# Navigate to frontend (from project root)
cd resume-screener-frontend

# Install dependencies
npm install

# Configure environment
# Create .env file in the frontend folder:
echo VITE_API_BASE_URL=http://127.0.0.1:8000 > .env
```

#### Appwrite Frontend Config

Edit `src/config/appwrite.js` with your Appwrite project details:
- `endpoint`: Your Appwrite endpoint (e.g., `https://cloud.appwrite.io/v1`)
- `projectId`: Your Appwrite project ID

#### Run the Frontend

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

---

## 📦 Dependencies

### Backend (Python)

| Package | Purpose |
|---------|---------|
| `fastapi` | Web framework for REST API |
| `uvicorn` | ASGI server |
| `python-multipart` | File upload handling |
| `appwrite` | Appwrite SDK for auth, DB, storage |
| `google-generativeai` | Google Gemini AI (parsing, embeddings, scoring) |
| `qdrant-client` | Vector database client |
| `redis` / `rq` | Background job queue (optional) |
| `pydantic` / `pydantic-settings` | Data validation |
| `python-dotenv` | Environment variable loading |
| `pypdf` | PDF text extraction |
| `python-docx` | DOCX text extraction |
| `tenacity` | Retry logic for API calls |
| `requests` | HTTP client |
| `httpx` | Async HTTP client (testing) |
| `pytest` | Testing framework |

### Frontend (JavaScript)

| Package | Purpose |
|---------|---------|
| `react` / `react-dom` | UI library (v19) |
| `react-router-dom` | Client-side routing |
| `axios` | HTTP client for API calls |
| `appwrite` | Appwrite SDK for authentication |
| `zustand` | Lightweight state management |
| `framer-motion` | Animations and transitions |
| `tailwindcss` | Utility-first CSS framework (v4) |
| `lucide-react` | Icon library |
| `recharts` | Data visualization charts |
| `jspdf` / `jspdf-autotable` | PDF report generation |
| `react-dropzone` | Drag-and-drop file uploads |
| `date-fns` | Date formatting utilities |
| `clsx` / `tailwind-merge` | Dynamic class utilities |

---

## 🔑 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/set-role` | Set user role (candidate/recruiter) |

### Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/jobs/` | Create a new job posting |
| GET | `/jobs/` | List all jobs |
| GET | `/jobs/{job_id}` | Get job details |
| DELETE | `/jobs/{job_id}` | Delete a job |

### Applications & Candidates
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/jobs/{job_id}/apply` | Apply to a job with resume |
| GET | `/jobs/{job_id}/candidates` | Get candidates for a job |
| POST | `/recruiter/jobs/{job_id}/batch-upload` | Batch upload resumes |
| GET | `/recruiter/batch/{batch_id}` | Get batch processing status |

### AI Analysis
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/jobs/{job_id}/analyse` | Parse & embed resumes with AI |
| POST | `/jobs/{job_id}/match` | Score & rank candidates |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/analytics/dashboard` | Recruiter dashboard stats |
| GET | `/analytics/candidate` | Candidate application stats |
| GET | `/applications/my` | Current user's applications |

---

## 🔄 How the AI Pipeline Works

```
Resume Upload → Text Extraction → Gemini Parsing → Embedding → Qdrant Storage → AI Scoring → Ranked Leaderboard
```

1. **Upload** — Recruiter uploads resumes (PDF/DOCX/TXT) via batch upload
2. **Extract** — `pypdf` / `python-docx` extracts raw text from files
3. **Parse** — Google Gemini (`gemini-2.5-flash`) intelligently extracts structured data: name, email, skills, experience, education, summary
4. **Embed** — Google's `text-embedding-004` model generates 768-dimensional vectors from the parsed resume text
5. **Store** — Vectors are stored in Qdrant Cloud for fast similarity search
6. **Score** — When matching, the AI scores each candidate against the job requirements
7. **Rank** — Candidates are sorted by match percentage and displayed in a leaderboard with 🥇🥈🥉 medals

---

## 🖥️ Key Frontend Pages

| Page | Route | Description |
|------|-------|-------------|
| Home | `/` | Landing page |
| Login | `/login` | Appwrite authentication |
| Register | `/register` | Account creation with role selection |
| **Recruiter Dashboard** | `/recruiter/dashboard` | Hiring overview & metrics |
| **Jobs Management** | `/recruiter/jobs` | Create, view, delete jobs |
| **Batch Upload** | `/recruiter/batch-upload` | Upload resumes → Analyse → Match → Leaderboard |
| **Recruiter Analytics** | `/recruiter/analytics` | Charts and hiring data |
| **Job Browse** | `/candidate/browse` | View available jobs |
| **Apply** | `/candidate/apply/:jobId` | Submit resume to a job |
| **My Applications** | `/candidate/applications` | Track application statuses |
| **Candidate Analytics** | `/candidate/analytics` | Personal application stats |
| Profile | `/profile` | User profile management |

---

## ⚠️ Notes

- **Redis is optional** — If Redis is not running, the app processes resumes synchronously (slower but functional)
- **SSL Errors** — If you encounter intermittent SSL errors connecting to Appwrite Cloud, try disabling VPN or antivirus SSL inspection
- **Free Tier Limits** — Google Gemini free tier: 15 requests/min, 1500/day. Qdrant free tier: 1GB storage. Both are sufficient for development

---

## 📝 License

This project is for educational purposes.
>>>>>>> 6e59b0a15b2a9633b8bc1e9917a8f661f920c7e4
