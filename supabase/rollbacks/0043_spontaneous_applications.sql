-- ============================================================================
--  TravaillerEnCi — Rollback de la migration 0043
--  Suivi minimal des candidatures spontanées
--
--  ATTENTION : ce rollback supprime l'historique de suivi. Il ne touche ni aux
--  CV (jamais stockés) ni aux e-mails déjà envoyés. Exporter la table avant
--  exécution si l'historique doit être conservé.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.spontaneous_applications_status_idx;
DROP INDEX IF EXISTS public.spontaneous_applications_created_idx;
DROP TABLE IF EXISTS public.spontaneous_applications;

COMMIT;
