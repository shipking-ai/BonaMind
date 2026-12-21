-- Schoology import, done on the server (issue #244).
--
-- Two tables that only the API server (service role) reads or writes. Row
-- level security is on with no policies and the client roles' grants are
-- revoked, so the app's own Supabase client can't see either table. The
-- Schoology tokens used to be meant for user_metadata, which every user can
-- read and edit; they live here instead.
--
--   schoology_oauth_requests  a sign-in in progress: the request-token secret
--                             kept between "Connect" and Schoology sending the
--                             user back. The API drops rows older than 15
--                             minutes.
--   schoology_connections     one row per BonaMind user who connected
--                             Schoology: their access token and secret.
--
-- Deleting the account deletes both (ON DELETE CASCADE).
--
-- IDEMPOTENT: IF NOT EXISTS, and ENABLE/REVOKE are safe to repeat.

CREATE TABLE IF NOT EXISTS public.schoology_oauth_requests (
  oauth_token  TEXT PRIMARY KEY,
  token_secret TEXT NOT NULL,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS schoology_oauth_requests_user_id_idx
  ON public.schoology_oauth_requests (user_id);
CREATE INDEX IF NOT EXISTS schoology_oauth_requests_created_at_idx
  ON public.schoology_oauth_requests (created_at);

CREATE TABLE IF NOT EXISTS public.schoology_connections (
  user_id             UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  schoology_uid       TEXT NOT NULL,
  access_token        TEXT NOT NULL,
  access_token_secret TEXT NOT NULL,
  connected_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.schoology_oauth_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schoology_connections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.schoology_oauth_requests FROM anon, authenticated;
REVOKE ALL ON public.schoology_connections FROM anon, authenticated;

INSERT INTO schema_migrations (version, description)
VALUES (
  '20261221000000_schoology_connections',
  'schoology_oauth_requests and schoology_connections: server-only Schoology tokens'
)
ON CONFLICT (version) DO NOTHING;
