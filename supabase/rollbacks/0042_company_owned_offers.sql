-- ============================================================================
--  Rollback — Migration 0042 (offres rattachées à un compte entreprise)
--
--  SÉCURITÉ : la colonne n'est retirée que si aucune offre n'est rattachée.
--  Si des offres portent un propriétaire, un NOTICE explique leur conservation
--  (aucune perte de lien, aucune perte de données).
--
--  psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0042_company_owned_offers.sql
-- ============================================================================

BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'job_offers'
           AND column_name = 'company_user_id'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.job_offers WHERE company_user_id IS NOT NULL
        ) THEN
            DROP INDEX IF EXISTS public.job_offers_company_user_idx;
            ALTER TABLE public.job_offers
                DROP COLUMN IF EXISTS company_user_id;
        ELSE
            RAISE NOTICE 'Colonne company_user_id conservée : des offres sont encore rattachées à un compte entreprise.';
        END IF;
    END IF;
END $$;

COMMIT;
