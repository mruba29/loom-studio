-- Loom Studio — Part 3: SQL Validation Functions

-- 1. Email validation
CREATE OR REPLACE FUNCTION public.fn_validate_email(p_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_email IS NULL OR LENGTH(BTRIM(p_email)) = 0 THEN
    RETURN FALSE;
  END IF;
  RETURN BTRIM(LOWER(p_email)) ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$';
END;
$$;

-- 2. User validation
CREATE OR REPLACE FUNCTION public.fn_validate_user(p_user_id TEXT)
RETURNS TABLE(is_valid BOOLEAN, reason TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_user public.users%ROWTYPE;
BEGIN
  SELECT * INTO v_user FROM public.users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'User does not exist';
    RETURN;
  END IF;
  IF NOT public.fn_validate_email(v_user.email) THEN
    RETURN QUERY SELECT FALSE, 'User email format is invalid';
    RETURN;
  END IF;
  IF v_user.account_status <> 'active' THEN
    RETURN QUERY SELECT FALSE, 'User account is suspended';
    RETURN;
  END IF;
  IF v_user.password_hash IS NULL OR LENGTH(v_user.password_hash) < 10 THEN
    RETURN QUERY SELECT FALSE, 'Missing valid hashed password';
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'OK';
END;
$$;

-- 3. Organization validation
CREATE OR REPLACE FUNCTION public.fn_validate_organization(p_org_id TEXT)
RETURNS TABLE(is_valid BOOLEAN, reason TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_org public.organizations%ROWTYPE;
BEGIN
  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Organization does not exist';
    RETURN;
  END IF;
  IF v_org.subscription_status NOT IN ('active', 'trial') THEN
    RETURN QUERY SELECT FALSE, 'Organization subscription is not active';
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'OK';
END;
$$;

-- 4. Duplicate checking (safely whitelisted tables & columns)
CREATE OR REPLACE FUNCTION public.fn_check_duplicate_record(
  p_entity TEXT,
  p_value TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_exists BOOLEAN := FALSE;
BEGIN
  IF p_entity = 'users.email' THEN
    SELECT EXISTS(SELECT 1 FROM public.users WHERE LOWER(email) = LOWER(BTRIM(p_value))) INTO v_exists;
  ELSIF p_entity = 'organizations.name' THEN
    SELECT EXISTS(SELECT 1 FROM public.organizations WHERE LOWER(name) = LOWER(BTRIM(p_value))) INTO v_exists;
  ELSIF p_entity = 'videos.storage_key' THEN
    SELECT EXISTS(SELECT 1 FROM public.videos WHERE storage_key = BTRIM(p_value)) INTO v_exists;
  ELSIF p_entity = 'tags.tag_name' THEN
    SELECT EXISTS(SELECT 1 FROM public.tags WHERE LOWER(tag_name) = LOWER(BTRIM(p_value))) INTO v_exists;
  ELSIF p_entity = 'categories.category_name' THEN
    SELECT EXISTS(SELECT 1 FROM public.categories WHERE LOWER(category_name) = LOWER(BTRIM(p_value))) INTO v_exists;
  END IF;
  RETURN v_exists;
END;
$$;

-- 5. Role validation
CREATE OR REPLACE FUNCTION public.fn_validate_role(
  p_user_id TEXT,
  p_org_id TEXT,
  p_required_roles TEXT[]
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_has_role BOOLEAN := FALSE;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.users u
    WHERE u.id = p_user_id
      AND (u.user_category = 'super_admin' OR u.id IN (
        SELECT ur.user_id FROM public.user_roles ur
        WHERE ur.user_id = p_user_id
          AND (p_org_id IS NULL OR ur.organization_id = p_org_id OR ur.role = 'super_admin')
          AND ur.role = ANY(p_required_roles)
      ))
  ) INTO v_has_role;

  IF NOT v_has_role AND p_org_id IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM public.organization_members m
      WHERE m.user_id = p_user_id
        AND m.organization_id = p_org_id
        AND m.status = 'active'
        AND m.role = ANY(p_required_roles)
    ) INTO v_has_role;
  END IF;

  RETURN v_has_role;
END;
$$;

-- 6. Enrollment validation (org active + seat limit + duplicate check)
CREATE OR REPLACE FUNCTION public.fn_validate_enrollment(
  p_org_id TEXT,
  p_email TEXT
)
RETURNS TABLE(is_valid BOOLEAN, reason TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_org public.organizations%ROWTYPE;
  v_used INTEGER;
BEGIN
  IF NOT public.fn_validate_email(p_email) THEN
    RETURN QUERY SELECT FALSE, 'Invalid enrollment email format';
    RETURN;
  END IF;
  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Organization not found';
    RETURN;
  END IF;
  IF v_org.subscription_status NOT IN ('active', 'trial') THEN
    RETURN QUERY SELECT FALSE, 'Organization subscription is inactive';
    RETURN;
  END IF;
  SELECT COUNT(*) INTO v_used FROM public.organization_members WHERE organization_id = p_org_id AND status = 'active';
  IF v_used >= v_org.seat_limit THEN
    RETURN QUERY SELECT FALSE, 'Organization seat limit reached';
    RETURN;
  END IF;
  IF EXISTS(SELECT 1 FROM public.users WHERE LOWER(email) = LOWER(BTRIM(p_email))) THEN
    RETURN QUERY SELECT FALSE, 'Email is already registered';
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'OK';
END;
$$;

-- 7. Session validation
CREATE OR REPLACE FUNCTION public.fn_validate_session(p_session_token_hash TEXT)
RETURNS TABLE(is_valid BOOLEAN, user_id TEXT, organization_id TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_sess public.sessions%ROWTYPE;
BEGIN
  SELECT * INTO v_sess FROM public.sessions WHERE session_token_hash = p_session_token_hash;
  IF NOT FOUND OR v_sess.status <> 'active' OR v_sess.expires_at <= NOW() THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT, NULL::TEXT;
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, v_sess.user_id, v_sess.organization_id;
END;
$$;

-- 8. Token validation
CREATE OR REPLACE FUNCTION public.fn_validate_token(
  p_token_hash TEXT,
  p_required_scope TEXT DEFAULT 'read'
)
RETURNS TABLE(is_valid BOOLEAN, user_id TEXT, organization_id TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_tok public.access_tokens%ROWTYPE;
BEGIN
  SELECT * INTO v_tok FROM public.access_tokens WHERE token_hash = p_token_hash;
  IF NOT FOUND OR v_tok.revoked OR v_tok.expires_at <= NOW() THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT, NULL::TEXT;
    RETURN;
  END IF;
  IF v_tok.scope <> 'admin' AND v_tok.scope <> p_required_scope THEN
    RETURN QUERY SELECT FALSE, v_tok.user_id, v_tok.organization_id;
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, v_tok.user_id, v_tok.organization_id;
END;
$$;

-- 9. IP access validation
CREATE OR REPLACE FUNCTION public.fn_validate_ip_access(
  p_org_id TEXT,
  p_ip INET
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_has_allow_rules BOOLEAN;
  v_explicit_deny BOOLEAN;
  v_explicit_allow BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.ip_access_rules
    WHERE organization_id = p_org_id AND enabled = TRUE AND action = 'deny' AND p_ip << cidr_or_ip
  ) INTO v_explicit_deny;

  IF v_explicit_deny THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.ip_access_rules
    WHERE organization_id = p_org_id AND enabled = TRUE AND action = 'allow'
  ) INTO v_has_allow_rules;

  IF NOT v_has_allow_rules THEN
    RETURN TRUE;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.ip_access_rules
    WHERE organization_id = p_org_id AND enabled = TRUE AND action = 'allow' AND p_ip << cidr_or_ip
  ) INTO v_explicit_allow;

  RETURN v_explicit_allow;
END;
$$;

-- 10. Time-based access validation
CREATE OR REPLACE FUNCTION public.fn_validate_time_access(
  p_org_id TEXT,
  p_check_time TIMESTAMPTZ DEFAULT NOW()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_has_rules BOOLEAN;
  v_dow INTEGER;
  v_time TIME;
  v_allowed BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.time_access_rules WHERE organization_id = p_org_id AND enabled = TRUE
  ) INTO v_has_rules;

  IF NOT v_has_rules THEN
    RETURN TRUE;
  END IF;

  v_dow := EXTRACT(DOW FROM (p_check_time AT TIME ZONE 'UTC'))::INTEGER;
  v_time := (p_check_time AT TIME ZONE 'UTC')::TIME;

  SELECT EXISTS(
    SELECT 1 FROM public.time_access_rules
    WHERE organization_id = p_org_id
      AND enabled = TRUE
      AND v_dow = ANY(allowed_days)
      AND v_time BETWEEN start_time_utc AND end_time_utc
  ) INTO v_allowed;

  RETURN v_allowed;
END;
$$;

-- 11. Extraction validation
CREATE OR REPLACE FUNCTION public.fn_validate_extraction(p_extraction_id TEXT)
RETURNS TABLE(is_valid BOOLEAN, reason TEXT)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_rec public.extraction_records%ROWTYPE;
BEGIN
  SELECT * INTO v_rec FROM public.extraction_records WHERE id = p_extraction_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Extraction record not found';
    RETURN;
  END IF;
  IF v_rec.confidence_score < 0 OR v_rec.confidence_score > 1 THEN
    RETURN QUERY SELECT FALSE, 'Confidence score out of [0, 1] bounds';
    RETURN;
  END IF;
  IF v_rec.content_json IS NULL OR v_rec.content_json = '{}'::jsonb THEN
    RETURN QUERY SELECT FALSE, 'Extraction content_json cannot be empty';
    RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'OK';
END;
$$;
