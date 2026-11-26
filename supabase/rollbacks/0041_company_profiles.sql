-- ============================================================================
--  Rollback — Migration 0041 (profil entreprise)
--
--  SÉCURITÉ : la table n'est supprimée que si elle est vide. Si des vitrines
--  existent, un NOTICE explique leur conservation (aucune perte de données).
--
--  psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0041_company_profiles.sql
-- ============================================================================

BEGIN;

DO $$
BEGIN
    IF to_regclass('public.company_profiles') IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.company_profiles LIMIT 1) THEN
            DROP TABLE public.company_profiles;
        ELSE
            RAISE NOTICE 'Table company_profiles conservée : des profils existent.';
        END IF;
    END IF;
END $$;

COMMIT;
