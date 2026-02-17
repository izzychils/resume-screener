from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status, Header
from pydantic import BaseModel
from typing import List, Optional
import os
import uuid
import json
import warnings
from datetime import datetime, timedelta, timezone

from .core.config import settings
from .core.appwrite import appwrite_service
from .core.auth import get_current_user, require_recruiter
from .schemas import Job, JobCreate, Candidate, CandidateCreate, Application, ApplicationCreate
from .worker import queue, parse_resume_and_index
from .services.vector_store import vector_store
from .services.embeddings import embedding_service
from .services.scorer import scoring_service
from appwrite.id import ID
from appwrite.query import Query
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

# Suppress Appwrite SDK deprecation warnings globally (SDK v15 deprecated
# document methods in favour of TablesDB, but TablesDB isn't stable yet).
warnings.filterwarnings("ignore", category=DeprecationWarning)

# Maximum number of resumes that can be analysed in one batch
MAX_ANALYSE_BATCH_SIZE = 50


def safe_get_document(db, database_id: str, collection_id: str, document_id: str):
    """Thin wrapper around db.get_document (deprecation warnings suppressed globally)."""
    return db.get_document(
        database_id=database_id,
        collection_id=collection_id,
        document_id=document_id
    )

# --- Auth / Role Assignment ---

class SetRoleRequest(BaseModel):
    role: str  # "candidate" or "recruiter"

@router.post("/auth/set-role")
def set_user_role(body: SetRoleRequest, user: dict = Depends(get_current_user)):
    """
    Assign a role to the current user (one-time only).
    Sets an Appwrite label on the user via the server-side Users API.
    """
    allowed_roles = ["candidate", "recruiter"]
    if body.role not in allowed_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {allowed_roles}")

    # Check if user already has a role label — roles are immutable
    existing_labels = user.get('labels', [])
    if any(lbl in allowed_roles for lbl in existing_labels):
        raise HTTPException(status_code=400, detail="Role has already been assigned and cannot be changed.")

    # Set the label via server-side API key
    users_service = appwrite_service.get_users()
    try:
        new_labels = existing_labels + [body.role]
        users_service.update_labels(user['$id'], new_labels)
    except Exception as e:
        logger.error(f"Failed to set role for user {user['$id']}: {e}")
        raise HTTPException(status_code=500, detail="Failed to assign role")

    return {"message": "Role assigned successfully", "role": body.role}

# --- Jobs ---

@router.post("/jobs/", response_model=Job)
def create_job(job: JobCreate, user: dict = Depends(require_recruiter)):
    db = appwrite_service.get_database()
    
    job_data = job.dict()
    job_data['recruiter_id'] = user['$id']
    
    doc = db.create_document(
        database_id=settings.DATABASE_ID,
        collection_id=settings.JOBS_COLLECTION_ID,
        document_id=ID.unique(),
        data=job_data
    )
    return doc

@router.get("/jobs/", response_model=List[Job])
def read_jobs(user: dict = Depends(get_current_user)):
    db = appwrite_service.get_database()
    result = db.list_documents(
        database_id=settings.DATABASE_ID,
        collection_id=settings.JOBS_COLLECTION_ID
    )
    return result['documents']

@router.get("/jobs/{job_id}", response_model=Job)
def read_job(job_id: str, user: dict = Depends(get_current_user)):
    db = appwrite_service.get_database()
    try:
        doc = safe_get_document(
            db,
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            document_id=job_id
        )
        return doc
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

@router.delete("/jobs/{job_id}")
def delete_job(job_id: str, user: dict = Depends(require_recruiter)):
    """Delete a job posting. Recruiter-only."""
    db = appwrite_service.get_database()
    try:
        db.delete_document(
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            document_id=job_id
        )
        return {"message": "Job deleted successfully"}
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

# --- Applications ---

@router.post("/jobs/{job_id}/apply")
async def apply_to_job_endpoint(
    job_id: str,
    file: UploadFile = File(...),
    name: Optional[str] = None,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """
    Apply to a job with a resume file.
    Requires authentication — no guest applications.
    Resume is stored but NOT auto-analysed — the recruiter triggers analysis.
    """
    user_id = user['$id']

    db = appwrite_service.get_database()
    storage = appwrite_service.get_storage()

    # 1. Verify the job exists
    try:
        job_doc = safe_get_document(
            db,
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            document_id=job_id
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    # 2. Upload Resume to Appwrite Storage
    file_content = await file.read()
    from appwrite.input_file import InputFile
    
    input_file = InputFile.from_bytes(file_content, filename=file.filename, mime_type=file.content_type)
    
    uploaded_file = storage.create_file(
        bucket_id=settings.RESUMES_BUCKET_ID,
        file_id=ID.unique(),
        file=input_file
    )
    file_id = uploaded_file['$id']

    # 3. Create Candidate Document
    candidate_data = {
        "email": email or user.get('email', 'pending@parsing'),
        "name": name or user.get('name', file.filename),
        "phone": phone,
        "experience_years": 0.0,
        "skills": []
    }
    
    candidate_doc = db.create_document(
        database_id=settings.DATABASE_ID,
        collection_id=settings.CANDIDATES_COLLECTION_ID,
        document_id=ID.unique(),
        data=candidate_data
    )
    candidate_id = candidate_doc['$id']

    # 4. Create Application — linked to the authenticated user, stays "pending"
    app_data = {
        "job_id": job_id,
        "candidate_id": candidate_id,
        "resume_file_id": file_id,
        "applicant_user_id": user_id,
        "status": "pending"
    }
    
    application_doc = db.create_document(
        database_id=settings.DATABASE_ID,
        collection_id=settings.APPLICATIONS_COLLECTION_ID,
        document_id=ID.unique(),
        data=app_data
    )

    # NOTE: Resume is NOT auto-processed. Recruiter must trigger analysis.

    return {
        "message": "Application received — pending recruiter review",
        "application_id": application_doc['$id'],
        "candidate_id": candidate_id,
        "recruiter_id": job_doc.get('recruiter_id')
    }

# --- Candidates by Job ---

@router.get("/jobs/{job_id}/candidates")
def get_candidates_for_job(job_id: str, user: dict = Depends(require_recruiter)):
    """
    Get all candidates who applied for a specific job.
    Returns candidate details with application status and match scores.
    Only the recruiter who owns the job can view its candidates.
    """
    db = appwrite_service.get_database()
    
    # 1. Verify job exists and belongs to this recruiter
    try:
        job = safe_get_document(
            db,
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            document_id=job_id
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    if job.get('recruiter_id') != user['$id']:
        raise HTTPException(status_code=403, detail="Access denied: You do not own this job posting")

    # 2. Get all applications for this job
    try:
        apps_result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.APPLICATIONS_COLLECTION_ID,
            queries=[Query.equal("job_id", job_id)]
        )
    except Exception as e:
        logger.error(f"Failed to query applications: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch applications")

    # 3. Fetch candidate details for each application
    candidates = []
    for app_doc in apps_result['documents']:
        try:
            candidate_doc = safe_get_document(
                db,
                database_id=settings.DATABASE_ID,
                collection_id=settings.CANDIDATES_COLLECTION_ID,
                document_id=app_doc['candidate_id']
            )
            candidate_doc['application_status'] = app_doc.get('status', 'pending')
            candidate_doc['application_id'] = app_doc['$id']
            candidate_doc['match_score'] = app_doc.get('match_score')
            candidate_doc['resume_file_id'] = app_doc.get('resume_file_id')
            candidates.append(candidate_doc)
        except Exception as e:
            logger.warning(f"Could not fetch candidate {app_doc.get('candidate_id')}: {e}")
            continue

    return candidates

# --- Match / Search ---

class AnalyseRequest(BaseModel):
    application_ids: List[str] = []  # Specific IDs, or empty = all pending for the job

@router.post("/jobs/{job_id}/analyse")
def analyse_resumes(job_id: str, body: AnalyseRequest = AnalyseRequest(), user: dict = Depends(require_recruiter)):
    """
    Recruiter-triggered resume analysis.
    Queues selected (or all pending) applications for parsing + embedding.
    Enforces a maximum batch size.
    """
    db = appwrite_service.get_database()

    # Verify job exists and belongs to this recruiter
    try:
        job = safe_get_document(db, settings.DATABASE_ID, settings.JOBS_COLLECTION_ID, job_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    if job.get('recruiter_id') != user['$id']:
        raise HTTPException(status_code=403, detail="Access denied")

    if body.application_ids:
        # Validate that all provided IDs belong to this job and are pending
        to_process = []
        for app_id in body.application_ids:
            try:
                app_doc = safe_get_document(db, settings.DATABASE_ID, settings.APPLICATIONS_COLLECTION_ID, app_id)
                if app_doc.get('job_id') != job_id:
                    continue
                if app_doc.get('status') not in ('pending', 'failed', 'error'):
                    continue  # Already processed
                to_process.append(app_doc)
            except Exception:
                continue
    else:
        # Get ALL pending applications for this job
        try:
            result = db.list_documents(
                database_id=settings.DATABASE_ID,
                collection_id=settings.APPLICATIONS_COLLECTION_ID,
                queries=[Query.equal("job_id", job_id), Query.limit(100)]
            )
            to_process = [doc for doc in result['documents'] if doc.get('status') in ('pending', 'failed', 'error')]
        except Exception as e:
            logger.error(f"Failed to fetch applications for analysis: {e}")
            raise HTTPException(status_code=500, detail="Failed to fetch applications")

    if len(to_process) > MAX_ANALYSE_BATCH_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"Too many resumes selected ({len(to_process)}). Maximum is {MAX_ANALYSE_BATCH_SIZE} per batch."
        )

    if not to_process:
        return {"message": "No pending resumes to analyse", "queued": 0}

    batch_id = str(uuid.uuid4())
    queued = 0
    for app_doc in to_process:
        try:
            # Tag with batch_id and mark as queued
            db.update_document(
                database_id=settings.DATABASE_ID,
                collection_id=settings.APPLICATIONS_COLLECTION_ID,
                document_id=app_doc['$id'],
                data={"batch_id": batch_id, "status": "processing"}
            )
            # Try Redis queue first; fall back to synchronous processing
            try:
                queue.enqueue(parse_resume_and_index, app_doc['$id'])
            except Exception as redis_err:
                logger.warning(f"Redis unavailable, processing synchronously: {redis_err}")
                parse_resume_and_index(app_doc['$id'])
            queued += 1
        except Exception as e:
            logger.error(f"Failed to queue application {app_doc['$id']}: {e}")

    return {"message": f"Queued {queued} resume(s) for analysis", "queued": queued, "batch_id": batch_id}


@router.post("/jobs/{job_id}/match")
def match_candidates(job_id: str, user: dict = Depends(require_recruiter)):
    """
    Match candidates to a job using vector similarity + multi-factor scoring.
    Returns ranked candidates with score breakdown.
    """
    db = appwrite_service.get_database()
    
    # Get Job Description
    try:
        job = safe_get_document(
            db,
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            document_id=job_id
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Build a rich query from all available job fields
    query_parts = [job.get('title', ''), job.get('description', ''), job.get('requirements', '')]
    if job.get('experience_level'):
        query_parts.append(f"Experience level: {job['experience_level']}")
    if job.get('key_skills'):
        query_parts.append(f"Key skills: {', '.join(job['key_skills'])}")
    if job.get('location'):
        query_parts.append(f"Location: {job['location']}")
    query_text = " ".join(query_parts)
    
    query_vec = embedding_service.generate_embedding(query_text)
    
    if not query_vec:
        raise HTTPException(status_code=500, detail="Failed to generate job embedding")
    
    # Also generate a requirements-only embedding for the scorer
    requirements_text = job.get('requirements', '')
    if job.get('key_skills'):
        requirements_text += " " + " ".join(job['key_skills'])
    requirements_vec = embedding_service.generate_embedding(requirements_text)
    
    # Parse job skills for keyword matching
    job_skills = [s.strip() for s in job.get('requirements', '').split(',') if s.strip()]
    if job.get('key_skills'):
        job_skills.extend(job['key_skills'])
    job_skills = list(set(job_skills))
    
    # Search Qdrant for similar candidate embeddings
    results = vector_store.search_vectors(
        query_embedding=query_vec,
        top_k=MAX_ANALYSE_BATCH_SIZE,
        filter_metadata={"job_id": job_id}
    )
    
    # Build response with enriched scoring
    response = []
    for hit in results:
        candidate_id = hit['metadata'].get('candidate_id', '')
        application_id = hit['metadata'].get('application_id', '')
        
        # Fetch candidate data for keyword scoring
        candidate_text = ""
        candidate_name = "Unknown"
        candidate_skills_text = ""
        try:
            cand_doc = safe_get_document(db, settings.DATABASE_ID, settings.CANDIDATES_COLLECTION_ID, candidate_id)
            candidate_name = cand_doc.get('name', 'Unknown')
            candidate_text = cand_doc.get('summary', '') or ''
            cand_skills = cand_doc.get('skills', []) or []
            candidate_skills_text = " ".join(cand_skills)
        except Exception:
            pass
        
        # Generate candidate skills embedding for the scorer
        candidate_skills_vec = embedding_service.generate_embedding(candidate_skills_text) if candidate_skills_text else []
        
        # Use the full scorer for multi-factor ranking
        score_result = scoring_service.calculate_match(
            job_embedding=query_vec,
            candidate_embedding=hit.get('metadata', {}).get('embedding', []) or [],
            job_requirements_embedding=requirements_vec,
            candidate_skills_embedding=candidate_skills_vec,
            job_skills=job_skills,
            candidate_text=candidate_text + " " + candidate_skills_text
        )
        
        # Persist match score on the application
        if application_id:
            try:
                db.update_document(
                    database_id=settings.DATABASE_ID,
                    collection_id=settings.APPLICATIONS_COLLECTION_ID,
                    document_id=application_id,
                    data={
                        "match_score": score_result['total_score'],
                    }
                )
            except Exception as e:
                logger.warning(f"Could not update match score for app {application_id}: {e}")
        
        response.append({
            "candidate_id": candidate_id,
            "candidate_name": candidate_name,
            "score": score_result['total_score'],
            "match_percentage": round(score_result['total_score'] * 100, 2),
            "score_breakdown": score_result,
        })
    
    # Sort by total score descending
    response.sort(key=lambda x: x['score'], reverse=True)
        
    return response

# --- Batch Status ---

@router.get("/recruiter/batch/{batch_id}")
def get_batch_status(batch_id: str, user: dict = Depends(require_recruiter)):
    """Get processing status for a batch of resumes."""
    db = appwrite_service.get_database()
    
    try:
        result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.APPLICATIONS_COLLECTION_ID,
            queries=[Query.equal("batch_id", batch_id), Query.limit(100)]
        )
    except Exception as e:
        logger.error(f"Failed to fetch batch status: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch batch status")
    
    docs = result.get('documents', [])
    total = len(docs)
    processed = sum(1 for d in docs if d.get('status') == 'processed')
    pending = sum(1 for d in docs if d.get('status') in ('pending', 'processing'))
    failed = sum(1 for d in docs if d.get('status') in ('failed', 'error'))
    
    return {
        "batch_id": batch_id,
        "total": total,
        "processed": processed,
        "pending": pending,
        "failed": failed,
    }

# --- My Applications (Candidate view) ---

@router.get("/applications/my")
def get_my_applications(user: dict = Depends(get_current_user)):
    """Get applications for the currently authenticated user (candidate view)."""
    db = appwrite_service.get_database()
    
    try:
        # Find candidate by user email
        candidates_result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.CANDIDATES_COLLECTION_ID,
            queries=[Query.equal("email", user.get('email', ''))]
        )
        
        if not candidates_result['documents']:
            return []
        
        # Get all applications for this candidate
        candidate_ids = [c['$id'] for c in candidates_result['documents']]
        all_applications = []
        
        for cand_id in candidate_ids:
            apps_result = db.list_documents(
                database_id=settings.DATABASE_ID,
                collection_id=settings.APPLICATIONS_COLLECTION_ID,
                queries=[Query.equal("candidate_id", cand_id)]
            )
            for app_doc in apps_result['documents']:
                # Fetch job title for display
                try:
                    job_doc = safe_get_document(
                        db,
                        database_id=settings.DATABASE_ID,
                        collection_id=settings.JOBS_COLLECTION_ID,
                        document_id=app_doc['job_id']
                    )
                    app_doc['job_title'] = job_doc.get('title', 'Unknown')
                except Exception:
                    app_doc['job_title'] = 'Unknown'
                all_applications.append(app_doc)
        
        return all_applications
        
    except Exception as e:
        logger.error(f"Failed to fetch my applications: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch applications")

# --- Batch Upload ---

@router.post("/recruiter/jobs/{job_id}/batch-upload")
async def batch_upload(
    job_id: str,
    files: List[UploadFile] = File(...),
    user: dict = Depends(require_recruiter)
):
    """
    Upload multiple resumes for a job at once. Recruiter-only.
    Resumes are stored as pending — NOT auto-processed.
    Use the /analyse endpoint to trigger processing.
    """
    if len(files) > MAX_ANALYSE_BATCH_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"Too many files ({len(files)}). Maximum is {MAX_ANALYSE_BATCH_SIZE} per upload."
        )

    count = 0
    batch_id = str(uuid.uuid4())
    
    db = appwrite_service.get_database()
    storage = appwrite_service.get_storage()
    from appwrite.input_file import InputFile

    for file in files:
        file_content = await file.read()
        input_file = InputFile.from_bytes(file_content, filename=file.filename, mime_type=file.content_type)
        
        uploaded = storage.create_file(
            bucket_id=settings.RESUMES_BUCKET_ID,
            file_id=ID.unique(),
            file=input_file
        )
        
        # Create Candidate & Application (stays pending)
        cand = db.create_document(
            database_id=settings.DATABASE_ID,
            collection_id=settings.CANDIDATES_COLLECTION_ID,
            document_id=ID.unique(),
            data={
                "name": file.filename,
                "email": "batch@pending",
                "experience_years": 0.0,
                "skills": []
            }
        )
        
        app = db.create_document(
            database_id=settings.DATABASE_ID,
            collection_id=settings.APPLICATIONS_COLLECTION_ID,
            document_id=ID.unique(),
            data={
                "job_id": job_id,
                "candidate_id": cand['$id'],
                "resume_file_id": uploaded['$id'],
                "applicant_user_id": user['$id'],
                "status": "pending",
                "batch_id": batch_id
            }
        )
        
        # NOTE: NOT auto-processing — recruiter triggers via /analyse
        count += 1

    return {"message": f"Uploaded {count} resume(s) — pending analysis", "batch_id": batch_id, "count": count}

# --- Analytics ---

@router.get("/analytics/dashboard")
def get_dashboard_analytics(user: dict = Depends(require_recruiter)):
    """
    Get aggregated analytics for the recruiter dashboard.
    Returns job counts, candidate/application counts, and status breakdown.
    """
    db = appwrite_service.get_database()
    recruiter_id = user['$id']

    # 1. Jobs — only this recruiter's jobs
    try:
        jobs_result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.JOBS_COLLECTION_ID,
            queries=[Query.equal("recruiter_id", recruiter_id), Query.limit(100)]
        )
        jobs = jobs_result['documents']
        total_jobs = jobs_result['total']
        active_jobs = sum(1 for j in jobs if j.get('is_active'))
    except Exception as e:
        logger.error(f"Analytics: failed to fetch jobs: {e}")
        jobs = []
        total_jobs = 0
        active_jobs = 0

    # 2. Applications — filter to only this recruiter's jobs
    job_ids = [j['$id'] for j in jobs]
    applications = []
    total_applications = 0
    if job_ids:
        try:
            apps_result = db.list_documents(
                database_id=settings.DATABASE_ID,
                collection_id=settings.APPLICATIONS_COLLECTION_ID,
                queries=[Query.equal("job_id", job_ids), Query.limit(100)]
            )
            applications = apps_result['documents']
            total_applications = apps_result['total']
        except Exception as e:
            logger.error(f"Analytics: failed to fetch applications: {e}")

    # 3. Candidates (unique candidates who applied to this recruiter's jobs)
    candidate_ids_set = set(a.get('candidate_id') for a in applications if a.get('candidate_id'))
    total_candidates = len(candidate_ids_set)

    # 4. Application status breakdown
    status_breakdown = {
        "pending": 0,
        "processed": 0,
        "failed": 0,
        "error": 0
    }
    for app_doc in applications:
        s = app_doc.get('status', 'pending')
        if s in status_breakdown:
            status_breakdown[s] += 1
        else:
            status_breakdown[s] = 1

    # 4b. New applications in the last 7 days
    now = datetime.now(timezone.utc)
    seven_days_ago = now - timedelta(days=7)
    new_applications_count = 0
    for app_doc in applications:
        created = app_doc.get('$createdAt', '')
        if created:
            try:
                created_dt = datetime.fromisoformat(created.replace('Z', '+00:00'))
                if created_dt >= seven_days_ago:
                    new_applications_count += 1
            except (ValueError, TypeError):
                pass

    # 5. Recent applications (last 10)
    recent_applications = []
    for app_doc in applications[:10]:
        try:
            cand = safe_get_document(
                db,
                database_id=settings.DATABASE_ID,
                collection_id=settings.CANDIDATES_COLLECTION_ID,
                document_id=app_doc['candidate_id']
            )
            candidate_name = cand.get('name', 'Unknown')
        except Exception:
            candidate_name = 'Unknown'

        try:
            job_doc = safe_get_document(
                db,
                database_id=settings.DATABASE_ID,
                collection_id=settings.JOBS_COLLECTION_ID,
                document_id=app_doc['job_id']
            )
            job_title = job_doc.get('title', 'Unknown')
        except Exception:
            job_title = 'Unknown'

        recent_applications.append({
            "application_id": app_doc['$id'],
            "candidate_name": candidate_name,
            "job_title": job_title,
            "status": app_doc.get('status', 'pending'),
            "created_at": app_doc.get('$createdAt', ''),
        })

    # 6. Per-job candidate counts (for top 10 jobs)
    jobs_with_counts = []
    for job_doc in jobs[:10]:
        job_id = job_doc['$id']
        count = sum(1 for a in applications if a.get('job_id') == job_id)
        jobs_with_counts.append({
            "job_id": job_id,
            "title": job_doc.get('title', ''),
            "is_active": job_doc.get('is_active', True),
            "candidate_count": count,
        })

    return {
        "total_jobs": total_jobs,
        "active_jobs": active_jobs,
        "total_candidates": total_candidates,
        "total_applications": total_applications,
        "new_applications_count": new_applications_count,
        "status_breakdown": status_breakdown,
        "recent_applications": recent_applications,
        "jobs_with_counts": jobs_with_counts,
    }

@router.get("/recruiter/batch/{batch_id}")
def get_batch_status(batch_id: str, user: dict = Depends(require_recruiter)):
    """Get processing status of a batch upload."""
    db = appwrite_service.get_database()

    try:
        result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.APPLICATIONS_COLLECTION_ID,
            queries=[Query.equal("batch_id", batch_id)]
        )
    except Exception as e:
        logger.warning(f"Batch query failed (index missing?): {e}")
        return {"error": "Could not query batch status. Ensure index on batch_id exists."}

    total = result['total']
    documents = result['documents']
    
    processed = sum(1 for doc in documents if doc.get('status') == 'processed')
    pending = sum(1 for doc in documents if doc.get('status') == 'pending')
    errors = sum(1 for doc in documents if doc.get('status') in ('error', 'failed'))
    
    error_samples = [
        doc.get('parsed_summary') for doc in documents 
        if doc.get('status') == 'failed' and doc.get('parsed_summary')
    ][:5]

    return {
        "batch_id": batch_id,
        "total": total,
        "processed": processed,
        "pending": pending,
        "errors": errors,
        "error_samples": error_samples
    }

# --- Candidate Analytics ---

@router.get("/analytics/candidate")
def get_candidate_analytics(user: dict = Depends(get_current_user)):
    """
    Get analytics for the currently authenticated candidate.
    Returns application counts, status breakdown, and timeline.
    """
    db = appwrite_service.get_database()
    user_email = user.get('email', '')

    try:
        # Find candidate records by email
        candidates_result = db.list_documents(
            database_id=settings.DATABASE_ID,
            collection_id=settings.CANDIDATES_COLLECTION_ID,
            queries=[Query.equal("email", user_email)]
        )

        if not candidates_result['documents']:
            return {
                "total_applied": 0,
                "total_approved": 0,
                "total_pending": 0,
                "total_rejected": 0,
                "last_application_date": None,
                "application_timeline": [],
                "status_breakdown": {}
            }

        candidate_ids = [c['$id'] for c in candidates_result['documents']]

        # Get all applications for these candidates
        all_applications = []
        for cand_id in candidate_ids:
            apps_result = db.list_documents(
                database_id=settings.DATABASE_ID,
                collection_id=settings.APPLICATIONS_COLLECTION_ID,
                queries=[Query.equal("candidate_id", cand_id), Query.limit(100)]
            )
            all_applications.extend(apps_result['documents'])

        total_applied = len(all_applications)

        # Status counts
        status_counts = {}
        for app_doc in all_applications:
            s = app_doc.get('status', 'pending')
            status_counts[s] = status_counts.get(s, 0) + 1

        total_approved = status_counts.get('processed', 0) + status_counts.get('shortlisted', 0)
        total_pending = status_counts.get('pending', 0)
        total_rejected = status_counts.get('rejected', 0) + status_counts.get('failed', 0)

        # Last application date
        last_date = None
        if all_applications:
            dates = [a.get('$createdAt', '') for a in all_applications if a.get('$createdAt')]
            if dates:
                last_date = max(dates)

        # Application timeline (group by month)
        timeline = {}
        for app_doc in all_applications:
            created = app_doc.get('$createdAt', '')
            if created:
                month_key = created[:7]  # "YYYY-MM"
                timeline[month_key] = timeline.get(month_key, 0) + 1

        application_timeline = [
            {"month": k, "count": v}
            for k, v in sorted(timeline.items())
        ]

        return {
            "total_applied": total_applied,
            "total_approved": total_approved,
            "total_pending": total_pending,
            "total_rejected": total_rejected,
            "last_application_date": last_date,
            "application_timeline": application_timeline,
            "status_breakdown": status_counts
        }

    except Exception as e:
        logger.error(f"Failed to fetch candidate analytics: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch analytics")
