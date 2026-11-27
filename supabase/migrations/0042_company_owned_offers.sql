-- ============================================================================
--  TravaillerEnCi — Migration Supabase 0042
--  Offres rattachées à un compte entreprise (candidatures adressées)
--
--  PRINCIPES :
--    • Ajout purement additif : aucune colonne ni donnée supprimée.
--    • `company_user_id` reste NULLABLE : les offres historiques (scrapées ou
--      créées avant cette migration) ne sont rattachées à personne
--      automatiquement — une correspondance par nom d'entreprise serait
--      usurpable. Elles continuent de fonctionner via lien/email.
--    • ON DELETE SET NULL : supprimer un compte entreprise ne détruit jamais
--      ses offres ni les candidatures reçues.
--
--  À appliquer manuellement (jamais automatiquement en production) :
--    psql "$SUPABASE_DB_URL" -f supabase/migrations/0042_company_owned_offers.sql
--  Rollback :
--    psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0042_company_owned_offers.sql
-- ============================================================================

BEGIN;

ALTER TABLE public.job_offers
    ADD COLUMN IF NOT EXISTS company_user_id UUID
    REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS job_offers_company_user_idx
    ON public.job_offers (company_user_id);

COMMENT ON COLUMN public.job_offers.company_user_id IS
    'Compte entreprise propriétaire de l''offre. NULL = offre historique (candidature externe uniquement).';

COMMIT;
