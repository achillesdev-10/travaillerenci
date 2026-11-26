-- ============================================================================
--  TravaillerEnCi — Migration Supabase 0039
--  Stockage privé des CV candidats (import PDF / DOC / DOCX)
--
--  PRINCIPES :
--    • Ajout purement additif : aucune colonne ni donnée existante supprimée.
--    • Le bucket `candidate-cvs` est PRIVÉ : aucun accès public, aucune policy
--      anon/authenticated. Les routes serveur (service_role) créent des URLs
--      signées de courte durée.
--    • `resume_url` reste utilisable pour les liens externes existants ;
--      `resume_storage_path` référence le fichier importé.
--
--  À appliquer manuellement (jamais automatiquement en production) :
--    psql "$SUPABASE_DB_URL" -f supabase/migrations/0039_candidate_cv_storage.sql
--  Rollback :
--    psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0039_candidate_cv_storage.sql
-- ============================================================================

BEGIN;

ALTER TABLE public.candidate_profiles
    ADD COLUMN IF NOT EXISTS resume_storage_path TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'candidate-cvs',
    'candidate-cvs',
    false,
    5242880,
    ARRAY[
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
)
ON CONFLICT (id) DO NOTHING;

-- Aucune lecture publique : uniquement le service_role (routes serveur).
DROP POLICY IF EXISTS "candidate-cvs lecture service_role" ON storage.objects;
CREATE POLICY "candidate-cvs lecture service_role"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'candidate-cvs' AND auth.role() = 'service_role');

DROP POLICY IF EXISTS "candidate-cvs insertion service_role" ON storage.objects;
CREATE POLICY "candidate-cvs insertion service_role"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'candidate-cvs' AND auth.role() = 'service_role');

DROP POLICY IF EXISTS "candidate-cvs update service_role" ON storage.objects;
CREATE POLICY "candidate-cvs update service_role"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'candidate-cvs' AND auth.role() = 'service_role');

DROP POLICY IF EXISTS "candidate-cvs delete service_role" ON storage.objects;
CREATE POLICY "candidate-cvs delete service_role"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'candidate-cvs' AND auth.role() = 'service_role');

COMMIT;
