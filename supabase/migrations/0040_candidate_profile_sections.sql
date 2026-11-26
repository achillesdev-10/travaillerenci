-- ============================================================================
--  TravaillerEnCi — Migration Supabase 0040
--  Sections enrichies du profil candidat : expériences, formations,
--  certifications, langues.
--
--  PRINCIPES :
--    • Ajout purement additif, valeurs par défaut non NULL.
--    • Aucune donnée existante modifiée ni supprimée.
--    • Les limites de taille/contenu sont appliquées côté service serveur ;
--      les types choisis (JSONB / TEXT[]) correspondent au format renvoyé par
--      PostgREST.
--
--  À appliquer manuellement (jamais automatiquement en production) :
--    psql "$SUPABASE_DB_URL" -f supabase/migrations/0040_candidate_profile_sections.sql
--  Rollback :
--    psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0040_candidate_profile_sections.sql
-- ============================================================================

BEGIN;

ALTER TABLE public.candidate_profiles
    ADD COLUMN IF NOT EXISTS experiences JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS educations JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS certifications TEXT[] NOT NULL DEFAULT '{}'::text[],
    ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{}'::text[];

COMMIT;
