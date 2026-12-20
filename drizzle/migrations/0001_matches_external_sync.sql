ALTER TABLE public.matches ADD COLUMN external_id text;
ALTER TABLE public.matches ADD COLUMN rounds_won integer CHECK (rounds_won BETWEEN 0 AND 100);
ALTER TABLE public.matches ADD COLUMN rounds_lost integer CHECK (rounds_lost BETWEEN 0 AND 100);
ALTER TABLE public.matches DROP CONSTRAINT matches_source_check;
ALTER TABLE public.matches ADD CONSTRAINT matches_source_check CHECK (source IN ('manual','csv','json','henrikdev','riot_api'));
CREATE UNIQUE INDEX matches_user_external_idx ON public.matches (user_id, external_id) WHERE external_id IS NOT NULL;
