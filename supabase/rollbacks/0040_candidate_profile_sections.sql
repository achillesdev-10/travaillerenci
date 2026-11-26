-- ============================================================================
--  Rollback — Migration 0040 (sections enrichies du profil candidat)
--
--  SÉCURITÉ : les colonnes ne sont retirées que si elles sont toutes vides.
--  Si des expériences / formations / certifications / langues existent, un
--  NOTICE explique leur conservation (aucune perte de données).
--
--  psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0040_candidate_profile_sections.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
    existing_columns integer;
    has_data boolean;
BEGIN
    SELECT count(*) INTO existing_columns
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'candidate_profiles'
       AND column_name IN ('experiences', 'educations', 'certifications', 'languages');

    IF existing_columns = 4 THEN
        EXECUTE $query$
            SELECT EXISTS (
                SELECT 1 FROM public.candidate_profiles
                 WHERE experiences <> '[]'::jsonb
                    OR educations <> '[]'::jsonb
                    OR certifications <> '{}'::text[]
                    OR languages <> '{}'::text[]
            )
        $query$ INTO has_data;

        IF NOT has_data THEN
            ALTER TABLE public.candidate_profiles
                DROP COLUMN IF EXISTS experiences,
                DROP COLUMN IF EXISTS educations,
                DROP COLUMN IF EXISTS certifications,
                DROP COLUMN IF EXISTS languages;
        ELSE
            RAISE NOTICE 'Colonnes enrichies conservées : des données existent.';
        END IF;
    ELSE
        RAISE NOTICE 'Rollback partiel ignoré : certaines colonnes sont absentes.';
    END IF;
END $$;

COMMIT;
