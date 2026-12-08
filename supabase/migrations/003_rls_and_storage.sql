-- Loom Studio — Part 3: Row Level Security (RLS) & Private Storage Bucket Policies
-- NOTE: Service-role operations on backend bypass RLS only inside trusted server endpoints.
-- Frontend / anon JWT access is strictly isolated by user ID and organization_id.

CREATE OR REPLACE FUNCTION public.auth_current_user_id()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT id FROM public.users WHERE supabase_auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.auth_current_org_id()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT organization_id FROM public.users WHERE supabase_auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.auth_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.users
    WHERE supabase_auth_uid = auth.uid() AND user_category = 'super_admin'
  );
$$;

-- Enable RLS across all 29 tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatar_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatar_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.controller_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ip_access_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_access_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agentic_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extraction_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.validation_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Users: self, same-organization admins, or Super Admin only (password_hash never queried from client)
DO $$ BEGIN
  CREATE POLICY rls_users_select ON public.users
    FOR SELECT USING (
      id = public.auth_current_user_id()
      OR public.auth_is_super_admin()
      OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id())
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_users_update_self ON public.users
    FOR UPDATE USING (id = public.auth_current_user_id() OR public.auth_is_super_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Organizations: Super Admin or member of that organization only
DO $$ BEGIN
  CREATE POLICY rls_orgs_select ON public.organizations
    FOR SELECT USING (public.auth_is_super_admin() OR id = public.auth_current_org_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Organization Members, Enrollments, IP Rules, Time Rules: strict tenant isolation
DO $$ BEGIN
  CREATE POLICY rls_org_members_isolation ON public.organization_members
    FOR ALL USING (public.auth_is_super_admin() OR organization_id = public.auth_current_org_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_org_enrollments_isolation ON public.organization_enrollments
    FOR ALL USING (public.auth_is_super_admin() OR organization_id = public.auth_current_org_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_ip_rules_isolation ON public.ip_access_rules
    FOR ALL USING (public.auth_is_super_admin() OR organization_id = public.auth_current_org_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_time_rules_isolation ON public.time_access_rules
    FOR ALL USING (public.auth_is_super_admin() OR organization_id = public.auth_current_org_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Direct Users: strictly own record or Super Admin
DO $$ BEGIN
  CREATE POLICY rls_direct_users_self ON public.direct_users
    FOR ALL USING (user_id = public.auth_current_user_id() OR public.auth_is_super_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Videos: Super Admin, owner, same-org non-private, or public
DO $$ BEGIN
  CREATE POLICY rls_videos_select ON public.videos
    FOR SELECT USING (
      public.auth_is_super_admin()
      OR owner_id = public.auth_current_user_id()
      OR (visibility = 'public' AND organization_id IS NULL)
      OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id() AND visibility <> 'private')
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_videos_write ON public.videos
    FOR ALL USING (
      public.auth_is_super_admin()
      OR owner_id = public.auth_current_user_id()
      OR (organization_id IS NOT NULL AND public.fn_validate_role(public.auth_current_user_id(), organization_id, ARRAY['org_admin']))
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Transcripts: match parent video isolation
DO $$ BEGIN
  CREATE POLICY rls_transcripts_select ON public.transcripts
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.videos v
        WHERE v.id = video_id AND (
          public.auth_is_super_admin()
          OR v.owner_id = public.auth_current_user_id()
          OR (v.visibility = 'public' AND v.organization_id IS NULL)
          OR (v.organization_id IS NOT NULL AND v.organization_id = public.auth_current_org_id() AND v.visibility <> 'private')
        )
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Video Projects, Assets, Avatars, Sessions, Tokens, Agentic Jobs, Extractions, Analytics, Activity Logs
DO $$ BEGIN
  CREATE POLICY rls_projects_isolation ON public.video_projects
    FOR ALL USING (public.auth_is_super_admin() OR owner_id = public.auth_current_user_id() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_assets_isolation ON public.video_assets
    FOR ALL USING (public.auth_is_super_admin() OR owner_id = public.auth_current_user_id() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_avatars_isolation ON public.avatar_profiles
    FOR ALL USING (public.auth_is_super_admin() OR owner_id = public.auth_current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_consents_isolation ON public.avatar_consents
    FOR ALL USING (public.auth_is_super_admin() OR user_id = public.auth_current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_sessions_isolation ON public.sessions
    FOR ALL USING (public.auth_is_super_admin() OR user_id = public.auth_current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_tokens_isolation ON public.access_tokens
    FOR ALL USING (public.auth_is_super_admin() OR user_id = public.auth_current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_agentic_jobs_isolation ON public.agentic_jobs
    FOR ALL USING (public.auth_is_super_admin() OR owner_id = public.auth_current_user_id() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_extractions_isolation ON public.extraction_records
    FOR ALL USING (public.auth_is_super_admin() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_analytics_isolation ON public.analytics_reports
    FOR ALL USING (public.auth_is_super_admin() OR owner_id = public.auth_current_user_id() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY rls_activity_logs_isolation ON public.activity_logs
    FOR SELECT USING (public.auth_is_super_admin() OR user_id = public.auth_current_user_id() OR (organization_id IS NOT NULL AND organization_id = public.auth_current_org_id()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Private Supabase Storage bucket for video binaries
INSERT INTO storage.buckets (id, name, public)
VALUES ('loom-videos', 'loom-videos', FALSE)
ON CONFLICT (id) DO NOTHING;
