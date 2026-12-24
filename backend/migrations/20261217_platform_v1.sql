-- ResponsibleRecruit AI platform schema migration
-- Apply this migration before/after Base.metadata.create_all only where columns/tables are absent.
-- Existing Candidate/application IDs and document relationships are preserved.

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS responsibilities TEXT NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS department VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS category VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS location VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS workplace_type VARCHAR(32) NOT NULL DEFAULT 'on_site';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS employment_type VARCHAR(32) NOT NULL DEFAULT 'full_time';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS experience_level VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_min DOUBLE PRECISION;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_max DOUBLE PRECISION;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(8) NOT NULL DEFAULT 'EUR';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS positions INTEGER NOT NULL DEFAULT 1;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS application_deadline TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS application_questions TEXT NOT NULL DEFAULT '[]';

ALTER TABLE candidates ADD COLUMN IF NOT EXISTS application_answers TEXT NOT NULL DEFAULT '{}';
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS profiles (
    id VARCHAR(36) PRIMARY KEY,
    role VARCHAR(32) NOT NULL DEFAULT 'candidate',
    full_name VARCHAR(255) NOT NULL DEFAULT '',
    email VARCHAR(255),
    phone VARCHAR(64) NOT NULL DEFAULT '',
    avatar_path VARCHAR(512),
    preferred_theme VARCHAR(16) NOT NULL DEFAULT 'system',
    headline VARCHAR(255) NOT NULL DEFAULT '',
    location VARCHAR(255) NOT NULL DEFAULT '',
    biography TEXT NOT NULL DEFAULT '',
    linkedin_url VARCHAR(512) NOT NULL DEFAULT '',
    portfolio_url VARCHAR(512) NOT NULL DEFAULT '',
    website_url VARCHAR(512) NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '[]',
    experience TEXT NOT NULL DEFAULT '[]',
    education TEXT NOT NULL DEFAULT '[]',
    certifications TEXT NOT NULL DEFAULT '[]',
    languages TEXT NOT NULL DEFAULT '[]',
    company_name VARCHAR(255) NOT NULL DEFAULT '',
    company_description TEXT NOT NULL DEFAULT '',
    company_website VARCHAR(512) NOT NULL DEFAULT '',
    industry VARCHAR(255) NOT NULL DEFAULT '',
    company_size VARCHAR(64) NOT NULL DEFAULT '',
    company_location VARCHAR(255) NOT NULL DEFAULT '',
    notification_preferences TEXT NOT NULL DEFAULT '{"application_updates":true}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    recipient_id VARCHAR(36) NOT NULL,
    actor_id VARCHAR(36),
    application_id VARCHAR(36) REFERENCES candidates(id) ON DELETE CASCADE,
    job_id VARCHAR(36),
    notification_type VARCHAR(32) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_notifications_recipient_created ON notifications(recipient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS application_status_history (
    id VARCHAR(36) PRIMARY KEY,
    application_id VARCHAR(36) NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    actor_id VARCHAR(36),
    previous_status VARCHAR(32) NOT NULL,
    new_status VARCHAR(32) NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_application_status_history_application ON application_status_history(application_id, created_at DESC);
