/**
 *  TravaillerEnCi — src/services/applicationService.ts
 *
 *  Carnet de candidatures externes (Sprint 1).
 *
 *  • Local : SQLite (table `applications`, fichier ./data/travaillerenci.sqlite3)
 *  • Prod  : Supabase (migration 0037), client service_role.
 *
 *  La candidature n'est JAMAIS transmise par la plateforme : on enregistre
 *  l'intention, on redirige vers l'employeur, puis le candidat tient son carnet.
 *
 *  Toutes les lectures/écritures sont filtrées par `user_id` : aucune méthode
 *  ne permet de lire ou modifier la candidature d'un autre utilisateur.
 */

import 'server-only';
import { randomUUID } from 'node:crypto';
import {
  isApplicationStatus,
  isCandidateUpdatableStatus,
  isCompanyUpdatableStatus,
  type ApplicationMethod,
  type ApplicationRecord,
  type ApplicationStatus,
  type CandidateUpdatableStatus,
} from '@/lib/applicationRules';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { normalizeProfileVisibility } from '@/lib/profileVisibility';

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

const SELECT_WITH_JOB = `
  SELECT
    a.*,
    j.title       AS job_title,
    j.company     AS company_name,
    j.slug        AS job_slug,
    j.apply_link  AS job_apply_link,
    j.apply_email AS job_apply_email,
    j.status      AS job_status,
    j.is_expired  AS job_is_expired,
    j.is_archived AS job_is_archived
  FROM applications a
  LEFT JOIN job_offers j ON j.id = a.job_id
`;

const SUPABASE_SELECT = [
  'id',
  'job_id',
  'user_id',
  'status',
  'apply_method',
  'resume_url',
  'cover_letter',
  'applied_at',
  'updated_at',
  'created_at',
  'job_offers(title, company, slug, apply_link, apply_email, status, is_expired, is_archived)',
].join(', ');

export type ApplicationFailure =
  | 'duplicate'
  | 'not_found'
  | 'migration_required'
  | 'db_error';

export type ApplicationResult<T> =
  | {
      ok: true;
      data: T;
      /**
       * `false` pour une mise à jour de statut sans effet (statut déjà posé).
       * Permet à l'API de ne pas compter deux fois le même événement analytics.
       */
      changed?: boolean;
    }
  | { ok: false; reason: ApplicationFailure; message?: string };

export interface RecordApplicationInput {
  userId: string;
  jobId: string;
  applyMethod: ApplicationMethod;
  resumeUrl?: string | null;
  coverLetter?: string | null;
  /**
   * Statut initial. Une candidature adressée à une entreprise est directement
   * « envoyée » ; une candidature externe reste « à finaliser » dans le carnet.
   */
  status?: 'to_finalize' | 'sent';
}

export interface ListApplicationsOptions {
  limit?: number;
  offset?: number;
}

/** Candidat tel que présenté à l'entreprise qui a reçu la candidature. */
export interface CompanyApplicationCandidate {
  user_id: string;
  name: string;
  job_title: string | null;
  city: string | null;
  experience_level: string | null;
  skills: string[];
  bio: string | null;
  /** Consentement explicite du candidat (profil privé par défaut). */
  visibility: 'private' | 'recruiters';
  /** Email/téléphone : null tant que le candidat n'a pas consenti. */
  email: string | null;
  phone: string | null;
  has_cv: boolean;
}

/** Candidature reçue, vue par l'entreprise propriétaire de l'offre. */
export interface CompanyApplication {
  id: string;
  job_id: string;
  job_title: string | null;
  job_slug: string | null;
  status: ApplicationStatus;
  apply_method: ApplicationMethod | null;
  cover_letter: string | null;
  /** URL signée fraîche du CV, ou lien externe fourni par le candidat. */
  resume_url: string | null;
  applied_at: string;
  updated_at: string;
  candidate: CompanyApplicationCandidate;
}

function normalizeLimit(value: unknown, fallback = 50): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(1, Math.floor(n)));
}

function normalizeOffset(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function dbPath(): string {
  const override = process.env.TRAVAILLERENCI_DB_PATH;
  if (override && override.trim()) return override.trim();
  return '';
}

async function getDb(): Promise<DatabaseSyncInstance | null> {
  if (cachedDb) return cachedDb;
  try {
    const mod = await import('node:sqlite');
    const { DatabaseSync } = mod as unknown as {
      DatabaseSync: new (path: string) => DatabaseSyncInstance;
    };
    const { resolve: resolvePath } = (await import('node:path')) as typeof import('node:path');
    const { existsSync: exists, mkdirSync: mkdir } = (await import('node:fs')) as typeof import('node:fs');

    const override = dbPath();
    const path = override || resolvePath(process.cwd(), 'data', 'travaillerenci.sqlite3');
    if (!override) {
      const dataDir = resolvePath(process.cwd(), 'data');
      if (!exists(dataDir)) mkdir(dataDir, { recursive: true });
    }
    const db = new DatabaseSync(path);
    db.exec('PRAGMA foreign_keys = ON;');
    ensureSchema(db);
    cachedDb = db;
    return cachedDb;
  } catch (err) {
    console.error('applicationService: SQLite unavailable', err);
    return null;
  }
}

/**
 * Création + migration défensive de la table locale. La table n'existe pas
 * dans le schéma SQLite historique : on la crée sans toucher aux autres tables.
 */
function ensureSchema(db: DatabaseSyncInstance) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id           TEXT PRIMARY KEY,
      job_id       TEXT NOT NULL REFERENCES job_offers(id) ON DELETE CASCADE,
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      candidate_id TEXT,
      status       TEXT NOT NULL DEFAULT 'to_finalize',
      apply_method TEXT,
      resume_url   TEXT,
      cover_letter TEXT,
      applied_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const cols = db.prepare('PRAGMA table_info(applications)').all() as Array<{ name: string }>;
  const names = new Set(cols.map((c) => String(c.name)));
  const additions: Array<[string, string]> = [
    ['user_id', 'TEXT'],
    ['apply_method', 'TEXT'],
    ['resume_url', 'TEXT'],
    ['applied_at', 'TEXT'],
    ['updated_at', 'TEXT'],
  ];
  for (const [name, type] of additions) {
    if (!names.has(name)) {
      db.exec(`ALTER TABLE applications ADD COLUMN ${name} ${type}`);
    }
  }

  db.exec(`
    UPDATE applications
       SET applied_at = COALESCE(applied_at, created_at, datetime('now'))
     WHERE applied_at IS NULL;
    UPDATE applications
       SET updated_at = COALESCE(updated_at, applied_at, created_at, datetime('now'))
     WHERE updated_at IS NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS applications_job_user_unique
      ON applications (job_id, user_id)
      WHERE user_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS applications_user_applied_idx
      ON applications (user_id, applied_at DESC);
    CREATE INDEX IF NOT EXISTS applications_job_idx
      ON applications (job_id);
  `);
}

export function __resetApplicationServiceForTests() {
  try {
    cachedDb?.close();
  } catch {
    // ignore
  }
  cachedDb = null;
}

function asBool(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  return value === true || value === 1 || value === '1' || value === 'true';
}

function asMethod(value: unknown): ApplicationMethod | null {
  return value === 'external' || value === 'email' ? value : null;
}

function mapSqliteRow(row: any): ApplicationRecord {
  return {
    id: String(row.id),
    job_id: String(row.job_id),
    user_id: String(row.user_id),
    status: (isApplicationStatus(row.status) ? row.status : 'to_finalize') as ApplicationStatus,
    apply_method: asMethod(row.apply_method),
    resume_url: row.resume_url ?? null,
    cover_letter: row.cover_letter ?? null,
    applied_at: String(row.applied_at ?? row.created_at ?? ''),
    updated_at: String(row.updated_at ?? row.applied_at ?? row.created_at ?? ''),
    created_at: String(row.created_at ?? ''),
    job_title: row.job_title ?? null,
    company: row.company_name ?? row.company ?? null,
    job_slug: row.job_slug ?? null,
    job_apply_link: row.job_apply_link ?? null,
    job_apply_email: row.job_apply_email ?? null,
    job_status: row.job_status ?? null,
    job_is_expired: asBool(row.job_is_expired),
    job_is_archived: asBool(row.job_is_archived),
  };
}

function mapSupabaseRow(row: any): ApplicationRecord {
  const job = Array.isArray(row.job_offers) ? row.job_offers[0] : row.job_offers;
  return {
    id: String(row.id),
    job_id: String(row.job_id),
    user_id: String(row.user_id),
    status: (isApplicationStatus(row.status) ? row.status : 'to_finalize') as ApplicationStatus,
    apply_method: asMethod(row.apply_method),
    resume_url: row.resume_url ?? null,
    cover_letter: row.cover_letter ?? null,
    applied_at: String(row.applied_at ?? row.created_at ?? ''),
    updated_at: String(row.updated_at ?? row.applied_at ?? row.created_at ?? ''),
    created_at: String(row.created_at ?? ''),
    job_title: job?.title ?? null,
    company: job?.company ?? null,
    job_slug: job?.slug ?? null,
    job_apply_link: job?.apply_link ?? null,
    job_apply_email: job?.apply_email ?? null,
    job_status: job?.status ?? null,
    job_is_expired: job?.is_expired ?? null,
    job_is_archived: job?.is_archived ?? null,
  };
}

function errorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  return '';
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return error instanceof Error ? error.message : String(error ?? '');
}

function isDuplicateError(error: unknown): boolean {
  return (
    errorCode(error) === '23505' ||
    /UNIQUE constraint failed|duplicate key value/i.test(errorMessage(error))
  );
}

/** Migration 0037 absente / cache PostgREST non rechargé. */
function isMissingSchemaError(error: unknown): boolean {
  const code = errorCode(error);
  const msg = errorMessage(error);
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    /column .* does not exist|relation .* does not exist|table .* does not exist|could not find the '.*' column|schema cache/i.test(
      msg,
    )
  );
}

async function recordSqlite(
  input: RecordApplicationInput,
): Promise<ApplicationResult<ApplicationRecord>> {
  const db = await getDb();
  if (!db) {
    return { ok: false, reason: 'db_error', message: 'Base locale indisponible.' };
  }

  const now = new Date().toISOString();
  const id = randomUUID();
  try {
    db.prepare(
      `INSERT INTO applications
        (id, job_id, user_id, status, apply_method, resume_url, cover_letter, applied_at, updated_at, created_at)
       VALUES
        ($id, $jobId, $userId, $status, $applyMethod, $resumeUrl, $coverLetter, $now, $now, $now)`,
    ).run({
      $id: id,
      $jobId: input.jobId,
      $userId: input.userId,
      $status: input.status ?? 'to_finalize',
      $applyMethod: input.applyMethod,
      $resumeUrl: input.resumeUrl ?? null,
      $coverLetter: input.coverLetter ?? null,
      $now: now,
    });

    const row = db
      .prepare(`${SELECT_WITH_JOB} WHERE a.id = $id AND a.user_id = $userId`)
      .get({ $id: id, $userId: input.userId });
    return { ok: true, data: mapSqliteRow(row) };
  } catch (err) {
    if (isDuplicateError(err)) {
      return { ok: false, reason: 'duplicate' };
    }
    console.error('applicationService.record SQLite error:', err);
    return { ok: false, reason: 'db_error', message: errorMessage(err) };
  }
}

async function listSqlite(
  userId: string,
  options: ListApplicationsOptions,
): Promise<ApplicationResult<ApplicationRecord[]>> {
  const db = await getDb();
  if (!db) {
    return { ok: false, reason: 'db_error', message: 'Base locale indisponible.' };
  }
  const limit = normalizeLimit(options.limit);
  const offset = normalizeOffset(options.offset);
  try {
    const rows = db
      .prepare(
        `${SELECT_WITH_JOB}
         WHERE a.user_id = $userId
         ORDER BY COALESCE(a.applied_at, a.created_at) DESC
         LIMIT $limit OFFSET $offset`,
      )
      .all({ $userId: userId, $limit: limit, $offset: offset }) as any[];
    return { ok: true, data: rows.map(mapSqliteRow) };
  } catch (err) {
    console.error('applicationService.list SQLite error:', err);
    return { ok: false, reason: 'db_error', message: errorMessage(err) };
  }
}

async function updateSqlite(
  id: string,
  userId: string,
  status: CandidateUpdatableStatus,
): Promise<ApplicationResult<ApplicationRecord>> {
  const db = await getDb();
  if (!db) {
    return { ok: false, reason: 'db_error', message: 'Base locale indisponible.' };
  }
  const now = new Date().toISOString();
  try {
    // `status <> $status` évite de réécrire updated_at et de recompter
    // l'événement analytics quand le statut est déjà celui demandé.
    const result = db
      .prepare(
        `UPDATE applications
            SET status = $status, updated_at = $now
          WHERE id = $id AND user_id = $userId AND status <> $status`,
      )
      .run({ $id: id, $userId: userId, $status: status, $now: now });

    const row = db
      .prepare(`${SELECT_WITH_JOB} WHERE a.id = $id AND a.user_id = $userId`)
      .get({ $id: id, $userId: userId });
    if (!row) return { ok: false, reason: 'not_found' };

    return { ok: true, data: mapSqliteRow(row), changed: result.changes > 0 };
  } catch (err) {
    console.error('applicationService.update SQLite error:', err);
    return { ok: false, reason: 'db_error', message: errorMessage(err) };
  }
}

async function recordSupabase(
  input: RecordApplicationInput,
): Promise<ApplicationResult<ApplicationRecord>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, reason: 'db_error', message: 'Supabase non configuré.' };
  }
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('applications')
    .insert({
      job_id: input.jobId,
      user_id: input.userId,
      status: input.status ?? 'to_finalize',
      apply_method: input.applyMethod,
      resume_url: input.resumeUrl ?? null,
      cover_letter: input.coverLetter ?? null,
      applied_at: now,
      updated_at: now,
    })
    .select(SUPABASE_SELECT)
    .single();

  if (error) {
    if (isDuplicateError(error)) return { ok: false, reason: 'duplicate' };
    if (isMissingSchemaError(error)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.record Supabase error:', error);
    return { ok: false, reason: 'db_error', message: error.message };
  }
  return { ok: true, data: mapSupabaseRow(data) };
}

async function listSupabase(
  userId: string,
  options: ListApplicationsOptions,
): Promise<ApplicationResult<ApplicationRecord[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, reason: 'db_error', message: 'Supabase non configuré.' };
  }
  const limit = normalizeLimit(options.limit);
  const offset = normalizeOffset(options.offset);
  const { data, error } = await supabase
    .from('applications')
    .select(SUPABASE_SELECT)
    .eq('user_id', userId)
    .order('applied_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    if (isMissingSchemaError(error)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.list Supabase error:', error);
    return { ok: false, reason: 'db_error', message: error.message };
  }
  return { ok: true, data: (data ?? []).map(mapSupabaseRow) };
}

async function updateSupabase(
  id: string,
  userId: string,
  status: CandidateUpdatableStatus,
): Promise<ApplicationResult<ApplicationRecord>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, reason: 'db_error', message: 'Supabase non configuré.' };
  }
  // `neq` évite une écriture sans effet (et un double comptage analytics).
  const { data, error } = await supabase
    .from('applications')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .neq('status', status)
    .select(SUPABASE_SELECT)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.update Supabase error:', error);
    return { ok: false, reason: 'db_error', message: error.message };
  }
  if (data) return { ok: true, data: mapSupabaseRow(data), changed: true };

  // Aucune ligne modifiée : introuvable, ou statut déjà identique.
  const { data: existing, error: existingError } = await supabase
    .from('applications')
    .select(SUPABASE_SELECT)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();

  if (existingError) {
    if (isMissingSchemaError(existingError)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.update Supabase read error:', existingError);
    return { ok: false, reason: 'db_error', message: existingError.message };
  }
  if (!existing) return { ok: false, reason: 'not_found' };
  return { ok: true, data: mapSupabaseRow(existing), changed: false };
}

// ---------------------------------------------------------------------------
//  Boîte de réception entreprise — candidatures adressées uniquement
// ---------------------------------------------------------------------------

function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** URL signée fraîche (24 h) du CV stocké, sinon repli sur le lien snapshot. */
async function freshCandidateCvUrl(
  storedPath: string | null | undefined,
  fallback: string | null | undefined,
): Promise<string | null> {
  if (storedPath && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.storage
        .from('candidate-cvs')
        .createSignedUrl(storedPath, 60 * 60 * 24);
      if (data?.signedUrl) return data.signedUrl;
    }
  }
  return fallback || null;
}

function candidateFromRow(row: any): CompanyApplicationCandidate {
  const visibility = normalizeProfileVisibility(row.candidate_visibility);
  // Coordonnées partagées uniquement après consentement explicite du candidat.
  const shared = visibility === 'recruiters';
  return {
    user_id: String(row.user_id),
    name: row.candidate_name || 'Candidat',
    job_title: row.candidate_headline ?? null,
    city: row.candidate_city ?? null,
    experience_level: row.candidate_level ?? null,
    skills: parseStringList(row.candidate_skills),
    bio: row.candidate_bio ?? null,
    visibility,
    email: shared ? row.candidate_email ?? null : null,
    phone: shared ? row.candidate_phone ?? null : null,
    has_cv: Boolean(row.candidate_resume_path || row.resume_url),
  };
}

async function mapCompanyRow(row: any): Promise<CompanyApplication> {
  return {
    id: String(row.id),
    job_id: String(row.job_id),
    job_title: row.job_title ?? null,
    job_slug: row.job_slug ?? null,
    status: (isApplicationStatus(row.status) ? row.status : 'to_finalize') as ApplicationStatus,
    apply_method: asMethod(row.apply_method),
    cover_letter: row.cover_letter ?? null,
    resume_url: await freshCandidateCvUrl(row.candidate_resume_path, row.resume_url),
    applied_at: String(row.applied_at ?? row.created_at ?? ''),
    updated_at: String(row.updated_at ?? row.applied_at ?? row.created_at ?? ''),
    candidate: candidateFromRow(row),
  };
}

const COMPANY_APPLICATIONS_SELECT = `
  SELECT a.*, j.title AS job_title, j.slug AS job_slug,
         u.name AS candidate_name, u.email AS candidate_email,
         p.job_title AS candidate_headline, p.city AS candidate_city,
         p.experience_level AS candidate_level, p.skills AS candidate_skills,
         p.bio AS candidate_bio, p.profile_visibility AS candidate_visibility,
         p.phone AS candidate_phone, p.resume_storage_path AS candidate_resume_path
    FROM applications a
    JOIN job_offers j ON j.id = a.job_id
    LEFT JOIN users u ON u.id = a.user_id
    LEFT JOIN candidate_profiles p ON p.user_id = a.user_id
`;

async function listForCompanySqlite(
  companyUserId: string,
  options: ListApplicationsOptions,
): Promise<ApplicationResult<CompanyApplication[]>> {
  const db = await getDb();
  if (!db) {
    return { ok: false, reason: 'db_error', message: 'Base locale indisponible.' };
  }
  const limit = normalizeLimit(options.limit);
  const offset = normalizeOffset(options.offset);
  try {
    const rows = db
      .prepare(
        `${COMPANY_APPLICATIONS_SELECT}
         WHERE j.company_user_id = $owner
         ORDER BY COALESCE(a.applied_at, a.created_at) DESC
         LIMIT $limit OFFSET $offset`,
      )
      .all({ $owner: companyUserId, $limit: limit, $offset: offset }) as any[];
    return { ok: true, data: await Promise.all(rows.map(mapCompanyRow)) };
  } catch (err) {
    console.error('applicationService.listForCompany SQLite error:', err);
    return { ok: false, reason: 'db_error', message: errorMessage(err) };
  }
}

async function listForCompanySupabase(
  companyUserId: string,
  options: ListApplicationsOptions,
): Promise<ApplicationResult<CompanyApplication[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, reason: 'db_error', message: 'Supabase non configuré.' };
  }
  const limit = normalizeLimit(options.limit);
  const offset = normalizeOffset(options.offset);

  const jobs = await supabase
    .from('job_offers')
    .select('id,title,slug')
    .eq('company_user_id', companyUserId);
  if (jobs.error) {
    if (isMissingSchemaError(jobs.error)) return { ok: false, reason: 'migration_required' };
    return { ok: false, reason: 'db_error', message: jobs.error.message };
  }
  const jobList = (jobs.data || []) as Array<{ id: string; title: string; slug: string | null }>;
  if (jobList.length === 0) return { ok: true, data: [] };

  const { data, error } = await supabase
    .from('applications')
    .select('id,job_id,user_id,status,apply_method,cover_letter,resume_url,applied_at,updated_at,created_at')
    .in('job_id', jobList.map((job) => job.id))
    .order('applied_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    if (isMissingSchemaError(error)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.listForCompany Supabase error:', error);
    return { ok: false, reason: 'db_error', message: error.message };
  }

  const applications = (data || []) as any[];
  if (applications.length === 0) return { ok: true, data: [] };

  const userIds = Array.from(new Set(applications.map((a) => String(a.user_id))));
  const [users, profiles] = await Promise.all([
    supabase.from('users').select('id,name,email').in('id', userIds),
    supabase
      .from('candidate_profiles')
      .select('user_id,job_title,city,experience_level,skills,bio,profile_visibility,phone,resume_storage_path')
      .in('user_id', userIds),
  ]);

  const userMap = new Map<string, any>((users.data || []).map((u: any) => [String(u.id), u]));
  const profileMap = new Map<string, any>(
    (profiles.data || []).map((p: any) => [String(p.user_id), p]),
  );
  const jobMap = new Map(jobList.map((job) => [job.id, job]));

  const rows = applications.map((application) => {
    const job = jobMap.get(String(application.job_id));
    const user = userMap.get(String(application.user_id));
    const profile = profileMap.get(String(application.user_id));
    return {
      ...application,
      job_title: job?.title ?? null,
      job_slug: job?.slug ?? null,
      candidate_name: user?.name ?? null,
      candidate_email: user?.email ?? null,
      candidate_headline: profile?.job_title ?? null,
      candidate_city: profile?.city ?? null,
      candidate_level: profile?.experience_level ?? null,
      candidate_skills: profile?.skills ?? [],
      candidate_bio: profile?.bio ?? null,
      candidate_visibility: profile?.profile_visibility ?? 'private',
      candidate_phone: profile?.phone ?? null,
      candidate_resume_path: profile?.resume_storage_path ?? null,
    };
  });

  return { ok: true, data: await Promise.all(rows.map(mapCompanyRow)) };
}

async function countForCompanySqlite(companyUserId: string): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS total
           FROM applications a
           JOIN job_offers j ON j.id = a.job_id
          WHERE j.company_user_id = $owner`,
      )
      .get({ $owner: companyUserId }) as { total?: number } | undefined;
    return Number(row?.total ?? 0);
  } catch {
    return 0;
  }
}

async function countForCompanySupabase(companyUserId: string): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  const jobs = await supabase
    .from('job_offers')
    .select('id')
    .eq('company_user_id', companyUserId);
  if (jobs.error) return 0;
  const ids = (jobs.data || []).map((job: any) => String(job.id));
  if (ids.length === 0) return 0;
  const { count } = await supabase
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .in('job_id', ids);
  return count || 0;
}

/** Contact d'un compte entreprise, utilisé pour la notification e-mail. */
export interface CompanyContact {
  email: string;
  name: string;
}

async function getCompanyContactSqlite(companyUserId: string): Promise<CompanyContact | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const row = db
      .prepare("SELECT email, name FROM users WHERE id = $id AND role = 'company'")
      .get({ $id: companyUserId }) as { email?: string; name?: string } | undefined;
    if (!row?.email) return null;
    return { email: String(row.email), name: String(row.name ?? '') };
  } catch {
    return null;
  }
}

async function getCompanyContactSupabase(companyUserId: string): Promise<CompanyContact | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('users')
    .select('email,name')
    .eq('id', companyUserId)
    .eq('role', 'company')
    .maybeSingle();
  if (error || !data?.email) return null;
  return { email: String(data.email), name: String(data.name ?? '') };
}

async function updateStatusForCompanySqlite(
  id: string,
  companyUserId: string,
  status: ApplicationStatus,
): Promise<ApplicationResult<ApplicationRecord>> {
  const db = await getDb();
  if (!db) {
    return { ok: false, reason: 'db_error', message: 'Base locale indisponible.' };
  }
  const now = new Date().toISOString();
  try {
    const result = db
      .prepare(
        `UPDATE applications
            SET status = $status, updated_at = $now
          WHERE id = $id
            AND job_id IN (SELECT id FROM job_offers WHERE company_user_id = $owner)`,
      )
      .run({ $id: id, $owner: companyUserId, $status: status, $now: now });

    const row = db
      .prepare(
        `${SELECT_WITH_JOB}
          WHERE a.id = $id
            AND a.job_id IN (SELECT id FROM job_offers WHERE company_user_id = $owner)`,
      )
      .get({ $id: id, $owner: companyUserId });
    if (!row) return { ok: false, reason: 'not_found' };
    return { ok: true, data: mapSqliteRow(row), changed: result.changes > 0 };
  } catch (err) {
    console.error('applicationService.updateStatusForCompany SQLite error:', err);
    return { ok: false, reason: 'db_error', message: errorMessage(err) };
  }
}

async function updateStatusForCompanySupabase(
  id: string,
  companyUserId: string,
  status: ApplicationStatus,
): Promise<ApplicationResult<ApplicationRecord>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, reason: 'db_error', message: 'Supabase non configuré.' };
  }

  const existing = await supabase
    .from('applications')
    .select(SUPABASE_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (existing.error) {
    if (isMissingSchemaError(existing.error)) return { ok: false, reason: 'migration_required' };
    return { ok: false, reason: 'db_error', message: existing.error.message };
  }
  if (!existing.data) return { ok: false, reason: 'not_found' };

  const jobId = String((existing.data as any).job_id);
  const ownership = await supabase
    .from('job_offers')
    .select('id')
    .eq('id', jobId)
    .eq('company_user_id', companyUserId)
    .maybeSingle();
  if (ownership.error || !ownership.data) {
    // Offre non possédée : même réponse qu'une candidature inexistante.
    return { ok: false, reason: 'not_found' };
  }

  const { data, error } = await supabase
    .from('applications')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(SUPABASE_SELECT)
    .maybeSingle();
  if (error) {
    if (isMissingSchemaError(error)) return { ok: false, reason: 'migration_required' };
    console.error('applicationService.updateStatusForCompany Supabase error:', error);
    return { ok: false, reason: 'db_error', message: error.message };
  }
  return { ok: true, data: mapSupabaseRow(data) };
}

export const ApplicationService = {
  /** Enregistre une candidature externe (statut initial « à finaliser »). */
  async record(input: RecordApplicationInput): Promise<ApplicationResult<ApplicationRecord>> {
    return isSupabaseConfigured() ? recordSupabase(input) : recordSqlite(input);
  },

  /** Carnet du candidat connecté, du plus récent au plus ancien. */
  async listForUser(
    userId: string,
    options: ListApplicationsOptions = {},
  ): Promise<ApplicationResult<ApplicationRecord[]>> {
    return isSupabaseConfigured()
      ? listSupabase(userId, options)
      : listSqlite(userId, options);
  },

  /** Met à jour un statut que le candidat peut poser lui-même. */
  async updateStatusForUser(
    id: string,
    userId: string,
    status: string,
  ): Promise<ApplicationResult<ApplicationRecord>> {
    if (!isCandidateUpdatableStatus(status)) {
      return { ok: false, reason: 'not_found' };
    }
    return isSupabaseConfigured()
      ? updateSupabase(id, userId, status)
      : updateSqlite(id, userId, status);
  },

  /** Candidatures reçues sur les offres réellement possédées par l'entreprise. */
  async listForCompany(
    companyUserId: string,
    options: ListApplicationsOptions = {},
  ): Promise<ApplicationResult<CompanyApplication[]>> {
    return isSupabaseConfigured()
      ? listForCompanySupabase(companyUserId, options)
      : listForCompanySqlite(companyUserId, options);
  },

  /** Nombre total de candidatures reçues (borné à aucune limite d'affichage). */
  async countForCompany(companyUserId: string): Promise<number> {
    return isSupabaseConfigured()
      ? countForCompanySupabase(companyUserId)
      : countForCompanySqlite(companyUserId);
  },

  /**
   * Adresse e-mail du compte entreprise propriétaire d'une offre, pour la
   * notification de nouvelle candidature. Null si le compte est introuvable.
   */
  async getCompanyContact(companyUserId: string): Promise<CompanyContact | null> {
    return isSupabaseConfigured()
      ? getCompanyContactSupabase(companyUserId)
      : getCompanyContactSqlite(companyUserId);
  },

  /** Statut posé par l'entreprise sur une candidature qu'elle a reçue. */
  async updateStatusForCompany(
    id: string,
    companyUserId: string,
    status: string,
  ): Promise<ApplicationResult<ApplicationRecord>> {
    if (!isCompanyUpdatableStatus(status)) {
      return { ok: false, reason: 'not_found' };
    }
    return isSupabaseConfigured()
      ? updateStatusForCompanySupabase(id, companyUserId, status)
      : updateStatusForCompanySqlite(id, companyUserId, status);
  },
};

export const __test = {
  mapSqliteRow,
  mapSupabaseRow,
  isMissingSchemaError,
  isDuplicateError,
  normalizeLimit,
  normalizeOffset,
};
