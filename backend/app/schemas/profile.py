from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=64)
    preferred_theme: str | None = Field(default=None, max_length=16)
    headline: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    biography: str | None = None
    linkedin_url: str | None = Field(default=None, max_length=512)
    portfolio_url: str | None = Field(default=None, max_length=512)
    website_url: str | None = Field(default=None, max_length=512)
    skills: list[str] | None = None
    experience: list[dict] | None = None
    education: list[dict] | None = None
    certifications: list[str] | None = None
    languages: list[str] | None = None
    company_name: str | None = Field(default=None, max_length=255)
    company_description: str | None = None
    company_website: str | None = Field(default=None, max_length=512)
    industry: str | None = Field(default=None, max_length=255)
    company_size: str | None = Field(default=None, max_length=64)
    company_location: str | None = Field(default=None, max_length=255)
    notification_preferences: dict | None = None


class ProfileRead(BaseModel):
    id: str
    role: str
    full_name: str = ""
    email: str | None = None
    phone: str = ""
    avatar_path: str | None = None
    preferred_theme: str = "system"
    headline: str = ""
    location: str = ""
    biography: str = ""
    linkedin_url: str = ""
    portfolio_url: str = ""
    website_url: str = ""
    skills: list[str] = Field(default_factory=list)
    experience: list[dict] = Field(default_factory=list)
    education: list[dict] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    languages: list[str] = Field(default_factory=list)
    company_name: str = ""
    company_description: str = ""
    company_website: str = ""
    industry: str = ""
    company_size: str = ""
    company_location: str = ""
    notification_preferences: dict = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
