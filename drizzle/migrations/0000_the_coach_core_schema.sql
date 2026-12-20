
-- ---------- helpers ----------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ---------- profiles ----------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  locale text NOT NULL DEFAULT 'pt-BR',
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, NULLIF(left(COALESCE(NEW.raw_user_meta_data->>'display_name', ''), 60), ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- player_accounts ----------
CREATE TABLE public.player_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  riot_name text NOT NULL CHECK (char_length(riot_name) BETWEEN 3 AND 16),
  riot_tag text NOT NULL CHECK (riot_tag ~ '^[A-Za-z0-9]{3,5}$'),
  region text NOT NULL,
  current_rank text,
  rank_source text NOT NULL DEFAULT 'user_reported' CHECK (rank_source IN ('user_reported','riot_api')),
  main_agent text NOT NULL,
  preferred_agents text[] NOT NULL DEFAULT '{}',
  preferred_role text NOT NULL CHECK (preferred_role IN ('duelist','initiator','controller','sentinel')),
  improvement_goal text NOT NULL CHECK (char_length(improvement_goal) BETWEEN 3 AND 500),
  experience text NOT NULL,
  riot_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_accounts TO authenticated;
GRANT ALL ON public.player_accounts TO service_role;
ALTER TABLE public.player_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "player_accounts_own" ON public.player_accounts FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER player_accounts_updated_at BEFORE UPDATE ON public.player_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Players can never mark their own Riot ID as verified or claim a Riot-sourced rank.
CREATE OR REPLACE FUNCTION public.protect_riot_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    NEW.riot_verified := false;
    NEW.rank_source := 'user_reported';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER player_accounts_protect_verification BEFORE INSERT OR UPDATE ON public.player_accounts
  FOR EACH ROW EXECUTE FUNCTION public.protect_riot_verification();

-- ---------- import_batches ----------
CREATE TABLE public.import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('csv','json')),
  total_rows integer NOT NULL DEFAULT 0,
  imported_rows integer NOT NULL DEFAULT 0,
  skipped_rows integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX import_batches_user_idx ON public.import_batches (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.import_batches TO authenticated;
GRANT ALL ON public.import_batches TO service_role;
ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "import_batches_own" ON public.import_batches FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER import_batches_updated_at BEFORE UPDATE ON public.import_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- matches ----------
CREATE TABLE public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  played_at timestamptz NOT NULL,
  map text NOT NULL,
  agent text NOT NULL,
  role text NOT NULL CHECK (role IN ('duelist','initiator','controller','sentinel')),
  game_mode text NOT NULL,
  result text NOT NULL CHECK (result IN ('win','loss','draw')),
  kills integer NOT NULL CHECK (kills BETWEEN 0 AND 150),
  deaths integer NOT NULL CHECK (deaths BETWEEN 0 AND 150),
  assists integer NOT NULL CHECK (assists BETWEEN 0 AND 150),
  kd numeric(6,2) GENERATED ALWAYS AS (
    CASE WHEN deaths = 0 THEN kills::numeric ELSE round(kills::numeric / deaths, 2) END
  ) STORED,
  headshot_pct numeric(5,2) CHECK (headshot_pct BETWEEN 0 AND 100),
  acs numeric(6,1) CHECK (acs BETWEEN 0 AND 1000),
  adr numeric(6,1) CHECK (adr BETWEEN 0 AND 1000),
  notes text CHECK (char_length(notes) <= 2000),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','csv','json')),
  import_batch_id uuid REFERENCES public.import_batches(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX matches_user_played_idx ON public.matches (user_id, played_at DESC, id);
CREATE INDEX matches_import_batch_idx ON public.matches (import_batch_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "matches_own" ON public.matches FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER matches_updated_at BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- performance_snapshots (career-level, typed in from Tracker.gg) ----------
CREATE TABLE public.performance_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  captured_on date NOT NULL,
  source text NOT NULL DEFAULT 'tracker_manual' CHECK (source IN ('tracker_manual','riot_api')),
  rank text,
  matches_played integer CHECK (matches_played >= 0),
  win_rate numeric(5,2) CHECK (win_rate BETWEEN 0 AND 100),
  kd numeric(6,2) CHECK (kd BETWEEN 0 AND 50),
  headshot_pct numeric(5,2) CHECK (headshot_pct BETWEEN 0 AND 100),
  acs numeric(6,1) CHECK (acs BETWEEN 0 AND 1000),
  adr numeric(6,1) CHECK (adr BETWEEN 0 AND 1000),
  notes text CHECK (char_length(notes) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX performance_snapshots_user_idx ON public.performance_snapshots (user_id, captured_on DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_snapshots TO authenticated;
GRANT ALL ON public.performance_snapshots TO service_role;
ALTER TABLE public.performance_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "performance_snapshots_own" ON public.performance_snapshots FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER performance_snapshots_updated_at BEFORE UPDATE ON public.performance_snapshots FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- ai_reports ----------
CREATE TABLE public.ai_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  report jsonb NOT NULL,
  stats jsonb NOT NULL,
  match_count integer NOT NULL,
  period_from timestamptz,
  period_to timestamptz,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_reports_user_idx ON public.ai_reports (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_reports TO authenticated;
GRANT ALL ON public.ai_reports TO service_role;
ALTER TABLE public.ai_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_reports_own" ON public.ai_reports FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER ai_reports_updated_at BEFORE UPDATE ON public.ai_reports FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- coach ----------
CREATE TABLE public.coach_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Nova conversa' CHECK (char_length(title) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coach_conversations_user_idx ON public.coach_conversations (user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_conversations TO authenticated;
GRANT ALL ON public.coach_conversations TO service_role;
ALTER TABLE public.coach_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coach_conversations_own" ON public.coach_conversations FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER coach_conversations_updated_at BEFORE UPDATE ON public.coach_conversations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.coach_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.coach_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL CHECK (char_length(content) <= 20000),
  proposed_plan jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coach_messages_conversation_idx ON public.coach_messages (conversation_id, created_at);
CREATE INDEX coach_messages_user_idx ON public.coach_messages (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_messages TO authenticated;
GRANT ALL ON public.coach_messages TO service_role;
ALTER TABLE public.coach_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coach_messages_own" ON public.coach_messages FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND conversation_id IN (SELECT c.id FROM public.coach_conversations c WHERE c.user_id = (select auth.uid()))
  );
CREATE TRIGGER coach_messages_updated_at BEFORE UPDATE ON public.coach_messages FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- training ----------
CREATE TABLE public.training_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  objective text NOT NULL CHECK (char_length(objective) BETWEEN 2 AND 500),
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
  weekdays smallint[] NOT NULL DEFAULT '{}',
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','ai_coach')),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX training_plans_user_idx ON public.training_plans (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.training_plans TO authenticated;
GRANT ALL ON public.training_plans TO service_role;
ALTER TABLE public.training_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "training_plans_own" ON public.training_plans FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER training_plans_updated_at BEFORE UPDATE ON public.training_plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.training_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.training_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  category text NOT NULL DEFAULT 'aim',
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 120),
  instructions text CHECK (char_length(instructions) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX training_exercises_plan_idx ON public.training_exercises (plan_id, position);
CREATE INDEX training_exercises_user_idx ON public.training_exercises (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.training_exercises TO authenticated;
GRANT ALL ON public.training_exercises TO service_role;
ALTER TABLE public.training_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "training_exercises_own" ON public.training_exercises FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND plan_id IN (SELECT p.id FROM public.training_plans p WHERE p.user_id = (select auth.uid()))
  );
CREATE TRIGGER training_exercises_updated_at BEFORE UPDATE ON public.training_exercises FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.training_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.training_plans(id) ON DELETE SET NULL,
  plan_title text NOT NULL,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','paused','completed','abandoned')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  elapsed_seconds integer NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
  last_resumed_at timestamptz,
  notes text CHECK (char_length(notes) <= 2000),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX training_sessions_user_idx ON public.training_sessions (user_id, started_at DESC);
CREATE INDEX training_sessions_plan_idx ON public.training_sessions (plan_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.training_sessions TO authenticated;
GRANT ALL ON public.training_sessions TO service_role;
ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "training_sessions_own" ON public.training_sessions FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER training_sessions_updated_at BEFORE UPDATE ON public.training_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.session_exercise_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.training_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'aim',
  duration_minutes integer NOT NULL,
  instructions text,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX session_exercise_progress_session_idx ON public.session_exercise_progress (session_id, position);
CREATE INDEX session_exercise_progress_user_idx ON public.session_exercise_progress (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_exercise_progress TO authenticated;
GRANT ALL ON public.session_exercise_progress TO service_role;
ALTER TABLE public.session_exercise_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "session_exercise_progress_own" ON public.session_exercise_progress FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND session_id IN (SELECT s.id FROM public.training_sessions s WHERE s.user_id = (select auth.uid()))
  );
CREATE TRIGGER session_exercise_progress_updated_at BEFORE UPDATE ON public.session_exercise_progress FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- VOD ----------
CREATE TABLE public.vod_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0),
  mime_type text NOT NULL,
  match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  notes text CHECK (char_length(notes) <= 5000),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','in_review','reviewed')),
  analysis_status text NOT NULL DEFAULT 'not_analyzed' CHECK (analysis_status IN ('not_analyzed','queued','processing','completed','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vod_reviews_user_idx ON public.vod_reviews (user_id, created_at DESC);
CREATE INDEX vod_reviews_match_idx ON public.vod_reviews (match_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vod_reviews TO authenticated;
GRANT ALL ON public.vod_reviews TO service_role;
ALTER TABLE public.vod_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vod_reviews_own" ON public.vod_reviews FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND storage_path LIKE ((select auth.uid())::text || '/%')
  );
CREATE TRIGGER vod_reviews_updated_at BEFORE UPDATE ON public.vod_reviews FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- AI video analysis is not implemented: players cannot move the analysis status themselves.
CREATE OR REPLACE FUNCTION public.protect_vod_analysis_status()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.analysis_status := 'not_analyzed';
    ELSE
      NEW.analysis_status := OLD.analysis_status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER vod_reviews_protect_analysis BEFORE INSERT OR UPDATE ON public.vod_reviews
  FOR EACH ROW EXECUTE FUNCTION public.protect_vod_analysis_status();

CREATE TABLE public.vod_timestamps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vod_id uuid NOT NULL REFERENCES public.vod_reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  time_seconds integer NOT NULL CHECK (time_seconds >= 0),
  category text NOT NULL DEFAULT 'note',
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vod_timestamps_vod_idx ON public.vod_timestamps (vod_id, time_seconds);
CREATE INDEX vod_timestamps_user_idx ON public.vod_timestamps (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vod_timestamps TO authenticated;
GRANT ALL ON public.vod_timestamps TO service_role;
ALTER TABLE public.vod_timestamps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vod_timestamps_own" ON public.vod_timestamps FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND vod_id IN (SELECT v.id FROM public.vod_reviews v WHERE v.user_id = (select auth.uid()))
  );
CREATE TRIGGER vod_timestamps_updated_at BEFORE UPDATE ON public.vod_timestamps FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- derived statistics (never typed in, always computed from matches) ----------
CREATE VIEW public.agent_statistics WITH (security_invoker = on) AS
SELECT
  user_id,
  agent,
  count(*)::int AS matches,
  count(*) FILTER (WHERE result = 'win')::int AS wins,
  count(*) FILTER (WHERE result = 'loss')::int AS losses,
  round(100.0 * count(*) FILTER (WHERE result = 'win') / count(*), 1) AS win_rate,
  round(avg(kd), 2) AS avg_kd,
  round(avg(headshot_pct), 1) AS avg_headshot_pct,
  round(avg(acs), 1) AS avg_acs,
  round(avg(adr), 1) AS avg_adr,
  max(played_at) AS last_played_at
FROM public.matches
GROUP BY user_id, agent;

CREATE VIEW public.map_statistics WITH (security_invoker = on) AS
SELECT
  user_id,
  map,
  count(*)::int AS matches,
  count(*) FILTER (WHERE result = 'win')::int AS wins,
  count(*) FILTER (WHERE result = 'loss')::int AS losses,
  round(100.0 * count(*) FILTER (WHERE result = 'win') / count(*), 1) AS win_rate,
  round(avg(kd), 2) AS avg_kd,
  round(avg(headshot_pct), 1) AS avg_headshot_pct,
  round(avg(acs), 1) AS avg_acs,
  round(avg(adr), 1) AS avg_adr,
  max(played_at) AS last_played_at
FROM public.matches
GROUP BY user_id, map;

GRANT SELECT ON public.agent_statistics, public.map_statistics TO authenticated;
GRANT SELECT ON public.agent_statistics, public.map_statistics TO service_role;

-- ---------- private gameplay recordings: one folder per player ----------
CREATE POLICY "vods_select_own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vods' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "vods_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vods' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "vods_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'vods' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'vods' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "vods_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vods' AND (storage.foldername(name))[1] = (select auth.uid())::text);
