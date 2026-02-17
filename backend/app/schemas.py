from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Any
from datetime import datetime

# Job Schemas
class JobBase(BaseModel):
    title: str
    description: str
    requirements: str
    is_active: bool = True
    # Enriched fields for better AI matching
    experience_level: Optional[str] = None   # Entry, Mid, Senior, Lead, Principal
    job_type: Optional[str] = None           # Full-time, Part-time, Contract, Internship
    location: Optional[str] = None
    salary_range: Optional[str] = None
    key_skills: List[str] = []               # Structured skill tags

class JobCreate(JobBase):
    """Client sends this — recruiter_id is set server-side from the JWT."""
    pass

class Job(JobBase):
    """Read model — includes server-set fields."""
    id: str = Field(alias="$id")
    recruiter_id: Optional[str] = None
    created_at: str = Field(alias="$createdAt")
    updated_at: str = Field(alias="$updatedAt")

    class Config:
        populate_by_name = True

# Candidate Schemas
class CandidateBase(BaseModel):
    name: Optional[str] = None
    email: str
    phone: Optional[str] = None
    skills: List[str] = []
    experience_years: float = 0.0
    summary: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None

class CandidateCreate(CandidateBase):
    pass

class Candidate(CandidateBase):
    id: str = Field(alias="$id")
    created_at: str = Field(alias="$createdAt")
    updated_at: str = Field(alias="$updatedAt")
    
    class Config:
        populate_by_name = True

# Application Schemas
class ApplicationBase(BaseModel):
    job_id: str
    candidate_id: str
    resume_file_id: str
    applicant_user_id: Optional[str] = None  # Links to the auth'd user who applied
    status: str = "pending" # pending, processed, failed, error

class ApplicationCreate(ApplicationBase):
    pass

class Application(ApplicationBase):
    id: str = Field(alias="$id")
    created_at: str = Field(alias="$createdAt")
    updated_at: str = Field(alias="$updatedAt")
    parsed_summary: Optional[str] = None
    embedding_id: Optional[str] = None
    batch_id: Optional[str] = None
    match_score: Optional[float] = None
    score_breakdown: Optional[dict] = None
    
    class Config:
        populate_by_name = True
