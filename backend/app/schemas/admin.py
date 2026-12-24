from datetime import datetime

from pydantic import BaseModel, Field


class AdminAccountRead(BaseModel):
    id: str
    email: str | None = None
    full_name: str = ""
    phone: str = ""
    company_name: str = ""
    industry: str = ""
    company_website: str = ""
    role: str
    request_status: str | None = None
    email_confirmed: bool
    is_active: bool
    created_at: str | None = None
    last_sign_in_at: str | None = None


class AdminJobSummary(BaseModel):
    id: str
    title: str
    organization: str
    status: str
    candidate_count: int
    created_at: datetime


class AdminApplicationSummary(BaseModel):
    id: str
    candidate_reference: str
    display_name: str | None = None
    job_id: str
    job_title: str
    job_organization: str
    application_status: str
    document_count: int
    created_at: datetime
    submitted_at: datetime | None = None


class AdminOverviewRead(BaseModel):
    accounts_total: int
    candidate_accounts: int
    recruiter_accounts: int
    admin_accounts: int
    suspended_accounts: int
    pending_recruiter_requests: int
    total_jobs: int
    total_applications: int
    recent_jobs: list[AdminJobSummary] = Field(default_factory=list)
    recent_applications: list[AdminApplicationSummary] = Field(default_factory=list)


class AdminAccountStatusUpdate(BaseModel):
    is_active: bool


class RecruiterRequestDecision(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)
