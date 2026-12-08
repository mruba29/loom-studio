-- Loom Studio — Part 3: Core Relational Schema (Non-Destructive / Idempotent)
-- IMPORTANT: Uses CREATE TABLE IF NOT EXISTS so existing data is never reset.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. organizations
CREATE TABLE IF NOT EXISTS public.organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN ('company', 'college', 'university', 'firm')),
  domain TEXT DEFAULT '',
  industry TEXT DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'pro' CHECK (plan IN ('free', 'pro', 'enterprise', 'campus')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'trial', 'past_due', 'suspended')),
  seat_limit INTEGER NOT NULL DEFAULT 50 CHECK (seat_limit >= 1),
  storage_limit_gb INTEGER NOT NULL DEFAULT 100 CHECK (storage_limit_gb >= 1),
  admin_user_id TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_organizations_type ON public.organizations (org_type);
CREATE INDEX IF NOT EXISTS idx_organizations_domain ON public.organizations (domain);

-- 2. users (credentials stored ONLY as password_hash; never plaintext)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  organization_name TEXT DEFAULT 'Personal Workspace',
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE SET NULL,
  designation TEXT DEFAULT 'Member',
  user_category TEXT NOT NULL DEFAULT 'direct_user' CHECK (user_category IN ('super_admin', 'organization', 'direct_user')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  password_hash TEXT NOT NULL,
  supabase_auth_uid UUID UNIQUE,
  timezone TEXT DEFAULT 'UTC',
  bio TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_org ON public.users (organization_id);
CREATE INDEX IF NOT EXISTS idx_users_category ON public.users (user_category);

-- 3. organization_members
CREATE TABLE IF NOT EXISTS public.organization_members (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  member_kind TEXT NOT NULL DEFAULT 'employee' CHECK (member_kind IN ('employee', 'student', 'faculty', 'member')),
  role TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('org_admin', 'creator', 'moderator', 'viewer')),
  designation TEXT DEFAULT 'Member',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members (organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members (user_id);

-- 4. user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'org_admin', 'admin', 'creator', 'moderator', 'viewer')),
  granted_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON public.user_roles (user_id);

-- 5. organization_enrollments
CREATE TABLE IF NOT EXISTS public.organization_enrollments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  designation TEXT DEFAULT 'Employee',
  member_kind TEXT NOT NULL DEFAULT 'employee' CHECK (member_kind IN ('employee', 'student', 'faculty', 'member')),
  role TEXT NOT NULL DEFAULT 'creator',
  invite_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  invited_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_enrollments_org_email ON public.organization_enrollments (organization_id, email);

-- 6. direct_users
CREATE TABLE IF NOT EXISTS public.direct_users (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  workspace_name TEXT NOT NULL DEFAULT 'Personal Workspace',
  personal_quota_gb INTEGER NOT NULL DEFAULT 10 CHECK (personal_quota_gb >= 1),
  ai_credits_remaining INTEGER NOT NULL DEFAULT 100 CHECK (ai_credits_remaining >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. categories
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_categories_name ON public.categories (category_name);

-- 11. tags
CREATE TABLE IF NOT EXISTS public.tags (
  id TEXT PRIMARY KEY,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  tag_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tags_name ON public.tags (tag_name);

-- 13. channels
CREATE TABLE IF NOT EXISTS public.channels (
  id TEXT PRIMARY KEY,
  channel_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'internal', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_channels_org ON public.channels (organization_id);

-- 14. groups
CREATE TABLE IF NOT EXISTS public.groups (
  id TEXT PRIMARY KEY,
  group_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_groups_org ON public.groups (organization_id);

-- 15. folders
CREATE TABLE IF NOT EXISTS public.folders (
  id TEXT PRIMARY KEY,
  folder_name TEXT NOT NULL,
  parent_folder_id TEXT REFERENCES public.folders(id) ON DELETE SET NULL,
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_folders_org_parent ON public.folders (organization_id, parent_folder_id);

-- 7. videos
CREATE TABLE IF NOT EXISTS public.videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'loom-videos',
  file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  mime_type TEXT NOT NULL DEFAULT 'video/webm',
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  folder_id TEXT REFERENCES public.folders(id) ON DELETE SET NULL,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted', 'private')),
  status TEXT NOT NULL DEFAULT 'Published',
  moderation_status TEXT NOT NULL DEFAULT 'Approved',
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_videos_owner ON public.videos (owner_id);
CREATE INDEX IF NOT EXISTS idx_videos_org ON public.videos (organization_id);
CREATE INDEX IF NOT EXISTS idx_videos_visibility ON public.videos (visibility);

-- 8. video_projects
CREATE TABLE IF NOT EXISTS public.video_projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_video_id TEXT REFERENCES public.videos(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'editor' CHECK (project_type IN ('recording', 'editor', 'merge', 'ai_generated')),
  timeline_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'rendering', 'completed', 'failed')),
  exported_video_id TEXT REFERENCES public.videos(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_video_projects_owner ON public.video_projects (owner_id);

-- 9. video_assets
CREATE TABLE IF NOT EXISTS public.video_assets (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES public.video_projects(id) ON DELETE CASCADE,
  owner_id TEXT REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('video', 'audio', 'image', 'subtitle', 'voiceover')),
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. video_tags
CREATE TABLE IF NOT EXISTS public.video_tags (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (video_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_video_tags_video ON public.video_tags (video_id);

-- 16. transcripts
CREATE TABLE IF NOT EXISTS public.transcripts (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL UNIQUE REFERENCES public.videos(id) ON DELETE CASCADE,
  transcript_text TEXT DEFAULT '',
  segments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  language TEXT NOT NULL DEFAULT 'en',
  transcription_status TEXT NOT NULL DEFAULT 'Not Started' CHECK (transcription_status IN ('Not Started', 'Queued', 'Processing', 'Completed', 'Failed')),
  provider TEXT,
  no_speech BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. analytics_reports
CREATE TABLE IF NOT EXISTS public.analytics_reports (
  id TEXT PRIMARY KEY,
  video_id TEXT REFERENCES public.videos(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  report_scope TEXT NOT NULL DEFAULT 'video' CHECK (report_scope IN ('platform', 'organization', 'direct_personal', 'video')),
  views_count INTEGER NOT NULL DEFAULT 0,
  avg_watch_sec NUMERIC(10, 2) NOT NULL DEFAULT 0,
  completion_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  engagement_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
  insights_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. avatar_profiles
CREATE TABLE IF NOT EXISTS public.avatar_profiles (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  avatar_name TEXT NOT NULL,
  avatar_style TEXT NOT NULL DEFAULT 'studio',
  voice_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'suspended')),
  preview_storage_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. avatar_consents
CREATE TABLE IF NOT EXISTS public.avatar_consents (
  id TEXT PRIMARY KEY,
  avatar_id TEXT NOT NULL REFERENCES public.avatar_profiles(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_version TEXT NOT NULL DEFAULT '1.0',
  verification_method TEXT NOT NULL DEFAULT 'video_liveness',
  ip_address INET,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

-- 20. sessions
CREATE TABLE IF NOT EXISTS public.sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT DEFAULT '',
  ip_address INET,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  expires_at TIMESTAMPTZ NOT NULL,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON public.sessions (user_id);

-- 21. controller_sessions
CREATE TABLE IF NOT EXISTS public.controller_sessions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  controller_user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  control_mode TEXT NOT NULL DEFAULT 'orchestrator',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'closed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- 22. worker_sessions
CREATE TABLE IF NOT EXISTS public.worker_sessions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  controller_session_id TEXT REFERENCES public.controller_sessions(id) ON DELETE CASCADE,
  worker_type TEXT NOT NULL,
  node_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('idle', 'running', 'completed', 'failed')),
  heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- 23. access_tokens
CREATE TABLE IF NOT EXISTS public.access_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  scope TEXT NOT NULL DEFAULT 'read',
  label TEXT DEFAULT '',
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. ip_access_rules
CREATE TABLE IF NOT EXISTS public.ip_access_rules (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cidr_or_ip CIDR NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('allow', 'deny')),
  description TEXT DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. time_access_rules
CREATE TABLE IF NOT EXISTS public.time_access_rules (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  allowed_days INTEGER[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6],
  start_time_utc TIME NOT NULL DEFAULT '00:00:00',
  end_time_utc TIME NOT NULL DEFAULT '23:59:59',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 26. agentic_jobs
CREATE TABLE IF NOT EXISTS public.agentic_jobs (
  id TEXT PRIMARY KEY,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  owner_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  video_id TEXT REFERENCES public.videos(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. extraction_records
CREATE TABLE IF NOT EXISTS public.extraction_records (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES public.agentic_jobs(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  extraction_type TEXT NOT NULL,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence_score NUMERIC(4, 3) NOT NULL DEFAULT 0.0 CHECK (confidence_score >= 0 AND confidence_score <= 1),
  source_timestamp_sec INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 28. validation_results
CREATE TABLE IF NOT EXISTS public.validation_results (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  is_valid BOOLEAN NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'error')),
  details TEXT DEFAULT '',
  validated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 29. activity_logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_name TEXT DEFAULT '',
  actor_email TEXT DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT DEFAULT '',
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_logs_org ON public.activity_logs (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON public.activity_logs (user_id, created_at DESC);
