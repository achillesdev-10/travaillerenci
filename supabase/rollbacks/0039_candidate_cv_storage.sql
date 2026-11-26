-- ============================================================================
--  Rollback — Migration 0039 (stockage privé des CV)
--
--  SÉCURITÉ : ne supprime jamais les fichiers déjà importés. Le bucket n'est
--  retiré que s'il est vide. La colonne n'est retirée que si aucun profil ne
--  référence encore un CV stocké. Sinon, un NOTICE explique la conservation.
--
--  psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0039_candidate_cv_storage.sql
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS "candidate-cvs lecture service_role" ON storage.objects;
DROP POLICY IF EXISTS "candidate-cvs insertion service_role" ON storage.objects;
DROP POLICY IF EXISTS "candidate-cvs update service_role" ON storage.objects;
DROP POLICY IF EXISTS "candidate-cvs delete service_role" ON storage.objects;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM storage.buckets WHERE id = 'candidate-cvs'
    ) AND NOT EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'candidate-cvs'
    ) THEN
        DELETE FROM storage.buckets WHERE id = 'candidate-cvs';
    ELSE
        RAISE NOTICE 'Bucket candidate-cvs conservé (fichiers présents). Exportez-les avant suppression manuelle.';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'candidate_profiles'
           AND column_name = 'resume_storage_path'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.candidate_profiles
             WHERE resume_storage_path IS NOT NULL
        ) THEN
            ALTER TABLE public.candidate_profiles
                DROP COLUMN IF EXISTS resume_storage_path;
        ELSE
            RAISE NOTICE 'Colonne resume_storage_path conservée : des CV sont encore référencés.';
        END IF;
    END IF;
END $$;

COMMIT;
