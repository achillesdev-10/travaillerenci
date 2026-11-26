/**
 *  TravaillerEnCi — src/services/companyProfileService.ts
 *  Profil public de l'entreprise : présentation, site, secteur, effectif,
 *  localisation, téléphone, LinkedIn.
 *
 *  • Local : SQLite (table `company_profiles`)
 *  • Prod  : Supabase (migration 0041) — service_role.
 *
 *  Le nom de l'entreprise reste porté par `users.name` : il est volontairement
 *  non modifiable ici pour ne pas désynchroniser les offres déjà publiées.
 */

import 'server-only';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { normalizeHttpUrl } from '@/lib/applicationRules';
import { COMPANY_SIZES, isCompanySize, type CompanySize } from '@/lib/companyConstants';

export { COMPANY_SIZES };
export type { CompanySize };

const MAX_DESCRIPTION = 2000;
const MAX_INDUSTRY = 120;
const MAX_LOCATION = 120;
const MAX_PHONE = 40;
const MAX_URL = 300;

export interface CompanyProfile {
  user_id: string;
  description: string | null;
  website_url: string | null;
  industry: string | null;
  company_size: string | null;
  location: string | null;
  phone: string | null;
  linkedin_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyProfilePatch {
  description?: string | null;
  website_url?: string | null;
  industry?: string | null;
  company_size?: string | null;
  location?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
}

type DatabaseSyncInstance = {
  prepare(sql: string): StatementInstance;
  exec(sql: string): void;
  close(): void;
};
type StatementInstance = {
  run(params?: unknown): { changes: number; lastInsertRowid: unknown };
  get(params?: unknown): any | undefined;
  all(params?: unknown): any[];
};

let cachedDb: DatabaseSyncInstance | null = null;

async function getDb(): Promise<DatabaseSyncInstance | null> {
  if (cachedDb) return cachedDb;
  try {
    const mod = await import('node:sqlite');
    const { DatabaseSync } = mod as unknown as {
      DatabaseSync: new (path: string) => DatabaseSyncInstance;
    };
    const { resolve: resolvePath } = (await import('node:path')) as typeof import('node:path');
    const { existsSync: exists, mkdirSync: mkdir } = (await import('node:fs')) as typeof import('node:fs');
    const dataDir = resolvePath(process.cwd(), 'data');
    if (!exists(dataDir)) mkdir(dataDir, { recursive: true });
    cachedDb = new DatabaseSync(resolvePath(dataDir, 'travaillerenci.sqlite3'));
    cachedDb.exec(`
      CREATE TABLE IF NOT EXISTS company_profiles (
        user_id       TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        description   TEXT,
        website_url   TEXT,
        industry      TEXT,
        company_size  TEXT,
        location      TEXT,
        phone         TEXT,
        linkedin_url  TEXT,
        created_at    TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    return cachedDb;
  } catch {
    return null;
  }
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function rowToProfile(row: any): CompanyProfile {
  return {
    user_id: String(row.user_id),
    description: row.description ?? null,
    website_url: row.website_url ?? null,
    industry: row.industry ?? null,
    company_size: row.company_size ?? null,
    location: row.location ?? null,
    phone: row.phone ?? null,
    linkedin_url: row.linkedin_url ?? null,
    created_at: row.created_at ?? '',
    updated_at: row.updated_at ?? '',
  };
}

export class CompanyProfileService {
  /** Vrai si la table `company_profiles` existe (migration 0041). */
  static async isAvailable(): Promise<boolean> {
    if (!isSupabaseConfigured()) return true;
    const supabase = getSupabaseClient();
    if (!supabase) return false;
    const { error } = await supabase.from('company_profiles').select('user_id').limit(1);
    return !error;
  }

  static async get(userId: string): Promise<CompanyProfile | null> {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (!supabase) return null;
      const { data } = await supabase
        .from('company_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      return data ? rowToProfile(data) : null;
    }

    const db = await getDb();
    if (!db) return null;
    const row = db.prepare('SELECT * FROM company_profiles WHERE user_id = $userId').get({
      $userId: userId,
    });
    return row ? rowToProfile(row) : null;
  }

  static async upsert(
    userId: string,
    patch: CompanyProfilePatch,
  ): Promise<CompanyProfile | null> {
    const existing = await CompanyProfileService.get(userId);
    const now = new Date().toISOString();

    const description =
      patch.description !== undefined
        ? text(patch.description, MAX_DESCRIPTION)
        : existing?.description ?? null;
    const websiteUrl =
      patch.website_url !== undefined
        ? normalizeHttpUrl(patch.website_url, MAX_URL)
        : existing?.website_url ?? null;
    const industry =
      patch.industry !== undefined
        ? text(patch.industry, MAX_INDUSTRY)
        : existing?.industry ?? null;
    const companySize =
      patch.company_size !== undefined
        ? isCompanySize(patch.company_size)
          ? patch.company_size
          : null
        : existing?.company_size ?? null;
    const location =
      patch.location !== undefined
        ? text(patch.location, MAX_LOCATION)
        : existing?.location ?? null;
    const phone =
      patch.phone !== undefined ? text(patch.phone, MAX_PHONE) : existing?.phone ?? null;
    const linkedinUrl =
      patch.linkedin_url !== undefined
        ? normalizeHttpUrl(patch.linkedin_url, MAX_URL)
        : existing?.linkedin_url ?? null;

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (!supabase) return null;
      const { data, error } = await supabase
        .from('company_profiles')
        .upsert(
          {
            user_id: userId,
            description,
            website_url: websiteUrl,
            industry,
            company_size: companySize,
            location,
            phone,
            linkedin_url: linkedinUrl,
            updated_at: now,
            created_at: existing?.created_at ?? now,
          },
          { onConflict: 'user_id' },
        )
        .select()
        .maybeSingle();
      if (error || !data) {
        console.error('companyProfileService.upsert error:', error?.message);
        return null;
      }
      return rowToProfile(data);
    }

    const db = await getDb();
    if (!db) return null;
    if (existing) {
      db.prepare(
        `UPDATE company_profiles SET
           description = $description, website_url = $websiteUrl, industry = $industry,
           company_size = $companySize, location = $location, phone = $phone,
           linkedin_url = $linkedinUrl, updated_at = $now
         WHERE user_id = $userId`,
      ).run({
        $description: description,
        $websiteUrl: websiteUrl,
        $industry: industry,
        $companySize: companySize,
        $location: location,
        $phone: phone,
        $linkedinUrl: linkedinUrl,
        $now: now,
        $userId: userId,
      });
    } else {
      db.prepare(
        `INSERT INTO company_profiles
           (user_id, description, website_url, industry, company_size, location, phone, linkedin_url, created_at, updated_at)
         VALUES
           ($userId, $description, $websiteUrl, $industry, $companySize, $location, $phone, $linkedinUrl, $now, $now)`,
      ).run({
        $userId: userId,
        $description: description,
        $websiteUrl: websiteUrl,
        $industry: industry,
        $companySize: companySize,
        $location: location,
        $phone: phone,
        $linkedinUrl: linkedinUrl,
        $now: now,
      });
    }

    return CompanyProfileService.get(userId);
  }
}
