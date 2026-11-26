-- ============================================================================
--  TravaillerEnCi — Migration Supabase 0041
--  Profil public de l'entreprise (vitrine)
--
--  PRINCIPES :
--    • Nouvelle table additive, aucune table existante modifiée.
--    • Le nom de l'entreprise reste dans public.users(name) : il n'est pas
--      dupliqué ici pour éviter toute désynchronisation avec les offres.
--    • RLS fermée : seul le service_role (routes serveur) lit/écrit.
--
--  À appliquer manuellement (jamais automatiquement en production) :
--    psql "$SUPABASE_DB_URL" -f supabase/migrations/0041_company_profiles.sql
--  Rollback :
--    psql "$SUPABASE_DB_URL" -f supabase/rollbacks/0041_company_profiles.sql
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.company_profiles (
    user_id      UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    description  TEXT,
    website_url  TEXT,
    industry     TEXT,
    company_size TEXT,
    location     TEXT,
    phone        TEXT,
    linkedin_url TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT company_profiles_description_len
        CHECK (description IS NULL OR char_length(description) <= 2000),
    CONSTRAINT company_profiles_industry_len
        CHECK (industry IS NULL OR char_length(industry) <= 120),
    CONSTRAINT company_profiles_location_len
        CHECK (location IS NULL OR char_length(location) <= 120),
    CONSTRAINT company_profiles_phone_len
        CHECK (phone IS NULL OR char_length(phone) <= 40),
    CONSTRAINT company_profiles_website_len
        CHECK (website_url IS NULL OR char_length(website_url) <= 300),
    CONSTRAINT company_profiles_linkedin_len
        CHECK (linkedin_url IS NULL OR char_length(linkedin_url) <= 300)
);

ALTER TABLE public.company_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "company_profiles lecture service_role" ON public.company_profiles;
CREATE POLICY "company_profiles lecture service_role"
    ON public.company_profiles FOR SELECT
    USING (auth.role() = 'service_role');

DROP POLICY IF EXISTS "company_profiles insertion service_role" ON public.company_profiles;
CREATE POLICY "company_profiles insertion service_role"
    ON public.company_profiles FOR INSERT
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "company_profiles update service_role" ON public.company_profiles;
CREATE POLICY "company_profiles update service_role"
    ON public.company_profiles FOR UPDATE
    USING (auth.role() = 'service_role');

DROP POLICY IF EXISTS "company_profiles delete service_role" ON public.company_profiles;
CREATE POLICY "company_profiles delete service_role"
    ON public.company_profiles FOR DELETE
    USING (auth.role() = 'service_role');

COMMIT;
