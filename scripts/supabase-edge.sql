-- Install only on the Supabase migration target; do not apply to Neon.
BEGIN;
CREATE SCHEMA IF NOT EXISTS workboard_edge;
REVOKE ALL ON SCHEMA workboard_edge FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA workboard_edge TO service_role;

CREATE OR REPLACE FUNCTION workboard_edge.csp_ready(p_hash text, p_id text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_array(
   a."reviewedAt" IS NOT NULL AND
   a."startedAt" <= CURRENT_TIMESTAMP - INTERVAL '7 days' AND
   a."lastSeenAt" > CURRENT_TIMESTAMP - INTERVAL '10 minutes' AND
   NOT EXISTS (SELECT 1 FROM public."CspViolation" v
     WHERE v."policyHash"=p_hash AND v."reviewedAt" IS NULL AND v."lastSeenAt">=a."startedAt")
 )), '[]'::jsonb)
 FROM public."CspAudit" a WHERE a.id=p_id
$$;

CREATE OR REPLACE FUNCTION workboard_edge.csp_observe(p_id text,p_environment text,p_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 INSERT INTO public."CspAudit" (id,environment,"policyHash") VALUES (p_id,p_environment,p_hash)
 ON CONFLICT (id) DO UPDATE SET
   "lastSeenAt"=CURRENT_TIMESTAMP,
   "startedAt"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN CURRENT_TIMESTAMP ELSE "CspAudit"."startedAt" END,
   "reviewedAt"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewedAt" END,
   "reviewedBy"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewedBy" END,
   "reviewNote"=CASE WHEN CURRENT_TIMESTAMP-"CspAudit"."lastSeenAt">INTERVAL '10 minutes' THEN NULL ELSE "CspAudit"."reviewNote" END;
 RETURN '[]'::jsonb;
END
$$;

CREATE OR REPLACE FUNCTION workboard_edge.traffic_record(p_key text,p_kind text,p_path text,p_status int,p_target text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF p_kind NOT IN ('NOT_FOUND','REDIRECT') OR p_status NOT IN (301,404)
    OR p_path !~ '^/[a-zA-Z0-9_./%-]*$' OR length(p_path)>200 THEN
   RAISE EXCEPTION 'Invalid traffic event';
 END IF;
 INSERT INTO public."TrafficEvent" (key,kind,path,status,target)
 VALUES(p_key,p_kind,p_path,p_status,p_target)
 ON CONFLICT (key) DO UPDATE SET hits="TrafficEvent".hits+1, "lastSeenAt"=CURRENT_TIMESTAMP;
 RETURN '[]'::jsonb;
END
$$;

CREATE OR REPLACE FUNCTION workboard_edge.slug_lookup(p_path text,p_slug text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
SELECT jsonb_build_array(jsonb_build_array(
 (SELECT to_path FROM public."Redirect" WHERE from_path=p_path),
 EXISTS (SELECT 1 FROM public."Post" WHERE slug=p_slug AND status='PUBLISHED'
 AND deleted_at IS NULL AND published_at<=CURRENT_TIMESTAMP)
 OR EXISTS (SELECT 1 FROM public."Page" WHERE slug=p_slug AND status='PUBLISHED')
))
$$;

CREATE OR REPLACE FUNCTION workboard_edge.category_exists(p_slug text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_array(jsonb_build_array(EXISTS(SELECT 1 FROM public."Category" WHERE slug=p_slug)))
$$;
CREATE OR REPLACE FUNCTION workboard_edge.tag_exists(p_slug text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_array(jsonb_build_array(EXISTS(SELECT 1 FROM public."Tag" WHERE slug=p_slug)))
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA workboard_edge FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA workboard_edge TO service_role;
-- Application uses direct Postgres. Do not expose its public tables via Data API.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated, service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, service_role;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, service_role;
COMMIT;
NOTIFY pgrst,'reload schema';
