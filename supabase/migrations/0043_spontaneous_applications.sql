-- ============================================================================
--  TravaillerEnCi — Migration 0043
--  Suivi minimal des candidatures spontanées
--
--  Objectif : conserver une trace exploitable (statut d'envoi, référence,
--  coordonnées de contact) sans JAMAIS stocker le CV ni son contenu.
--
--  Le CV reste uniquement en pièce jointe de l'e-mail Resend. Cette table ne
--  contient aucun binaire, aucune URL de fichier et aucun message libre.
--
--  Accès : service_role uniquement (aucune policy RLS pour anon/authenticated).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.spontaneous_applications (
    id                  UUID PRIMARY KEY,
    first_name          TEXT NOT NULL,
    last_name           TEXT NOT NULL,
    email               TEXT NOT NULL,
    phone               TEXT NOT NULL,
    city                TEXT NOT NULL,
    domain              TEXT NOT NULL,
    desired_role        TEXT NOT NULL,
    experience_level    TEXT NOT NULL,
    status              TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
    provider_message_id TEXT,
    error_code          TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.spontaneous_applications IS
    'Suivi des candidatures spontanées : métadonnées et statut, sans CV ni pièce jointe.';

CREATE INDEX IF NOT EXISTS spontaneous_applications_created_idx
    ON public.spontaneous_applications (created_at DESC);

CREATE INDEX IF NOT EXISTS spontaneous_applications_status_idx
    ON public.spontaneous_applications (status, created_at DESC);

ALTER TABLE public.spontaneous_applications ENABLE ROW LEVEL SECURITY;

-- Privilèges applicatifs : service_role uniquement.
-- La migration 0038 (GRANT ON ALL TABLES) ne couvre que les tables existantes
-- à son passage : cette table étant créée après, elle doit recevoir ses droits
-- explicitement. Aucun GRANT à anon/authenticated : RLS sans policy pour eux.
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.spontaneous_applications TO service_role;

COMMIT;
