/**
 *  TravaillerEnCi — src/services/candidateProfileService.ts
 *  Profil candidat : ville, diplôme, secteurs d'intérêt, téléphone WhatsApp,
 *  métier recherché, niveau d'expérience, compétences, types de contrat
 *  recherchés, présentation, lien CV.
 *
 *  • Local : SQLite (table `candidate_profiles`, fichier ./data/travaillerenci.sqlite3)
 *  • Prod  : Supabase (migrations 0015 & 0026) — service_role.
 *
 *  RLS Supabase fermée au client anon : les lectures/écritures passent par les
 *  routes serveur /api/candidate/profile après vérification de session.
 */

import 'server-only';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  DEFAULT_PROFILE_VISIBILITY,
  normalizeProfileVisibility,
  type ProfileVisibility,
} from '@/lib/profileVisibility';

/** Slugs de secteurs acceptés (source unique — SECTORS de src/lib/constants.ts).
 *  Utilisé par l'inscription ET par PUT /api/candidate/profile. */
export const VALID_SECTOR_SLUGS: ReadonlySet<string> = new Set([
  'it-digital',
  'banque-finance',
  'btp-immobilier',
  'industrie',
  'commerce-distribution',
  'sante',
  'education-formation',
  'agroalimentaire',
  'telecoms',
  'transport-logistique',
  'tourisme-hotellerie',
  'audiovisuel-medias',
  'audit-conseil',
  'juridique',
  'rh',
  'marketing-communication',
]);

/** Niveaux d'expérience acceptés (miroir de JOB_LEVELS). */
export const VALID_EXPERIENCE_LEVELS: ReadonlySet<string> = new Set([
  'Junior',
  'Intermédiaire',
  'Senior',
  'Expert',
  'Manager',
  'Cadre dirigeant',
]);

/** Types de contrat recherchés acceptés (miroir de JOB_TYPES). */
export const VALID_CONTRACT_TYPES: ReadonlySet<string> = new Set([
  'CDI',
  'CDD',
  'Stage',
  'Alternance',
  'Freelance',
  'Temps plein',
  'Temps partiel',
]);

const MAX_SKILLS = 30;
const MAX_SKILL_LENGTH = 40;
const MAX_BIO_LENGTH = 600;
const MAX_JOB_TITLE_LENGTH = 120;
const MAX_RESUME_URL_LENGTH = 500;
const MAX_RESUME_STORAGE_PATH = 512;
const MAX_EXPERIENCES = 10;
const MAX_EDUCATIONS = 10;
const MAX_CERTIFICATIONS = 20;
const MAX_LANGUAGES = 10;
const MAX_EXPERIENCE_TEXT = 120;
const MAX_EXPERIENCE_PERIOD = 60;
const MAX_EXPERIENCE_DESCRIPTION = 400;
const MAX_EDUCATION_TEXT = 120;
const MAX_EDUCATION_YEAR = 20;
const MAX_CERTIFICATION_LENGTH = 80;
const MAX_LANGUAGE_LENGTH = 60;

export interface CandidateExperience {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
}

export interface CandidateEducation {
  id: string;
  degree: string;
  school: string;
  year: string;
}

export interface CandidateProfile {
  user_id: string;
  city: string | null;
  diploma: string | null;
  sectors: string[];
  /** Numéro WhatsApp au format international (ex : 2250700000000). */
  phone: string | null;
  job_title: string | null;
  experience_level: string | null;
  skills: string[];
  contract_types: string[];
  bio: string | null;
  /** Lien CV saisi par le candidat (jamais une URL signée). */
  resume_url: string | null;
  /** Chemin du CV importé dans le bucket privé (jamais exposé publiquement). */
  resume_storage_path: string | null;
  /**
   * URL signée fraîche calculée pour l'affichage (jamais persistée).
   * Toujours utiliser `withFreshResumeUrl` avant de renvoyer un profil.
   */
  resume_display_url?: string | null;
  experiences: CandidateExperience[];
  educations: CandidateEducation[];
  certifications: string[];
  languages: string[];
  /** Consentement de visibilité (CVthèque future, §30) — défaut « privé ». */
  profile_visibility: ProfileVisibility;
  /**
   * Offre du profil (§29 — préparation monétisation) : 'free' partout,
   * 'premium' réservé à une future offre. Jamais exposé ni facturé.
   */
  plan: 'free' | 'premium';
  created_at: string;
  updated_at: string;
}

export interface CandidateProfilePatch {
  city?: string | null;
  diploma?: string | null;
  sectors?: string[] | null;
  phone?: string | null;
  job_title?: string | null;
  experience_level?: string | null;
  skills?: string[] | null;
  contract_types?: string[] | null;
  bio?: string | null;
  resume_url?: string | null;
  resume_storage_path?: string | null;
  experiences?: CandidateExperience[] | null;
  educations?: CandidateEducation[] | null;
  certifications?: string[] | null;
  languages?: string[] | null;
  profile_visibility?: string | null;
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
      CREATE TABLE IF NOT EXISTS candidate_profiles (
        user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        city             TEXT,
        diploma          TEXT,
        sectors          TEXT NOT NULL DEFAULT '[]',
        phone            TEXT,
        job_title        TEXT,
        experience_level TEXT,
        skills           TEXT NOT NULL DEFAULT '[]',
        contract_types   TEXT NOT NULL DEFAULT '[]',
        bio              TEXT,
        resume_url       TEXT,
        resume_storage_path TEXT,
        experiences      TEXT NOT NULL DEFAULT '[]',
        educations       TEXT NOT NULL DEFAULT '[]',
        certifications   TEXT NOT NULL DEFAULT '[]',
        languages        TEXT NOT NULL DEFAULT '[]',
        profile_visibility TEXT NOT NULL DEFAULT 'private',
        plan             TEXT NOT NULL DEFAULT 'free',
        created_at       TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);

    // Migration défensive : la table peut avoir été créée avant l'ajout des
    // colonnes 0026 (métier, expérience, compétences, contrats, bio, CV),
    // 0028 (consentement de visibilité) et 0032 (plan, §29).
    const cols = cachedDb.prepare('PRAGMA table_info(candidate_profiles)').all();
    const existing = new Set(cols.map((c: { name: string }) => String(c.name)));
    if (!existing.has('job_title')) cachedDb.exec('ALTER TABLE candidate_profiles ADD COLUMN job_title TEXT');
    if (!existing.has('experience_level')) cachedDb.exec('ALTER TABLE candidate_profiles ADD COLUMN experience_level TEXT');
    if (!existing.has('skills')) cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN skills TEXT NOT NULL DEFAULT '[]'");
    if (!existing.has('contract_types')) cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN contract_types TEXT NOT NULL DEFAULT '[]'");
    if (!existing.has('bio')) cachedDb.exec('ALTER TABLE candidate_profiles ADD COLUMN bio TEXT');
    if (!existing.has('resume_url')) cachedDb.exec('ALTER TABLE candidate_profiles ADD COLUMN resume_url TEXT');
    if (!existing.has('resume_storage_path')) {
      cachedDb.exec('ALTER TABLE candidate_profiles ADD COLUMN resume_storage_path TEXT');
    }
    if (!existing.has('experiences')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN experiences TEXT NOT NULL DEFAULT '[]'");
    }
    if (!existing.has('educations')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN educations TEXT NOT NULL DEFAULT '[]'");
    }
    if (!existing.has('certifications')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN certifications TEXT NOT NULL DEFAULT '[]'");
    }
    if (!existing.has('languages')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN languages TEXT NOT NULL DEFAULT '[]'");
    }
    if (!existing.has('profile_visibility')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'private'");
    }
    if (!existing.has('plan')) {
      cachedDb.exec("ALTER TABLE candidate_profiles ADD COLUMN plan TEXT NOT NULL DEFAULT 'free'");
    }

    return cachedDb;
  } catch {
    return null;
  }
}

function parseJsonList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonArray(value: unknown): string[] {
  return parseJsonList(value).map(String);
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function randomId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ? `${prefix}-${uuid}` : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeExperiences(value: unknown, generateIds = false): CandidateExperience[] {
  const list = Array.isArray(value) ? value : parseJsonList(value);
  const out: CandidateExperience[] = [];
  list.forEach((raw, index) => {
    if (out.length >= MAX_EXPERIENCES) return;
    const item = (raw ?? {}) as Record<string, unknown>;
    const title = text(item.title, MAX_EXPERIENCE_TEXT) ?? '';
    const company = text(item.company, MAX_EXPERIENCE_TEXT) ?? '';
    const period = text(item.period, MAX_EXPERIENCE_PERIOD) ?? '';
    const description = text(item.description, MAX_EXPERIENCE_DESCRIPTION) ?? '';
    if (!title && !company && !period && !description) return;
    const id = text(item.id, 80) ?? (generateIds ? randomId('exp') : `exp-${index}`);
    out.push({ id, title, company, period, description });
  });
  return out;
}

function normalizeEducations(value: unknown, generateIds = false): CandidateEducation[] {
  const list = Array.isArray(value) ? value : parseJsonList(value);
  const out: CandidateEducation[] = [];
  list.forEach((raw, index) => {
    if (out.length >= MAX_EDUCATIONS) return;
    const item = (raw ?? {}) as Record<string, unknown>;
    const degree = text(item.degree, MAX_EDUCATION_TEXT) ?? '';
    const school = text(item.school, MAX_EDUCATION_TEXT) ?? '';
    const year = text(item.year, MAX_EDUCATION_YEAR) ?? '';
    if (!degree && !school && !year) return;
    const id = text(item.id, 80) ?? (generateIds ? randomId('edu') : `edu-${index}`);
    out.push({ id, degree, school, year });
  });
  return out;
}

function normalizeTextList(
  value: string[] | null | undefined,
  maxItems: number,
  maxLength: number,
): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const item = raw.trim().slice(0, maxLength);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= maxItems) break;
  }
  return out;
}

function rowToProfile(row: any): CandidateProfile {
  return {
    user_id: String(row.user_id),
    city: row.city ?? null,
    diploma: row.diploma ?? null,
    sectors: parseJsonArray(row.sectors),
    phone: row.phone ?? null,
    job_title: row.job_title ?? null,
    experience_level: row.experience_level ?? null,
    skills: parseJsonArray(row.skills),
    contract_types: parseJsonArray(row.contract_types),
    bio: row.bio ?? null,
    resume_url: row.resume_url ?? null,
    resume_storage_path: text(row.resume_storage_path, MAX_RESUME_STORAGE_PATH),
    resume_display_url: null,
    experiences: normalizeExperiences(row.experiences),
    educations: normalizeEducations(row.educations),
    certifications: normalizeTextList(
      parseJsonArray(row.certifications),
      MAX_CERTIFICATIONS,
      MAX_CERTIFICATION_LENGTH,
    ),
    languages: normalizeTextList(
      parseJsonArray(row.languages),
      MAX_LANGUAGES,
      MAX_LANGUAGE_LENGTH,
    ),
    profile_visibility: normalizeProfileVisibility(row.profile_visibility),
    plan: row.plan === 'premium' ? 'premium' : 'free',
    created_at: row.created_at ?? '',
    updated_at: row.updated_at ?? '',
  };
}

/** Normalise une liste de compétences (trim, dédoublonnage, limites). */
function normalizeSkills(value: string[] | null | undefined): string[] {
  return normalizeTextList(value, MAX_SKILLS, MAX_SKILL_LENGTH);
}

function normalizeContractTypes(value: string[] | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string' && VALID_CONTRACT_TYPES.has(v))
    .slice(0, VALID_CONTRACT_TYPES.size);
}

export class CandidateProfileService {
  /** Retourne le profil candidat, ou null si absent. */
  static async get(userId: string): Promise<CandidateProfile | null> {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (!supabase) return null;
      const { data } = await supabase
        .from('candidate_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      return data ? rowToProfile(data) : null;
    }

    const db = await getDb();
    if (!db) return null;
    const row = db.prepare('SELECT * FROM candidate_profiles WHERE user_id = $userId').get({ $userId: userId });
    return row ? rowToProfile(row) : null;
  }

  /** Crée ou met à jour le profil (patch partiel). */
  static async upsert(userId: string, patch: CandidateProfilePatch): Promise<CandidateProfile | null> {
    const existing = await CandidateProfileService.get(userId);
    const now = new Date().toISOString();

    const city = patch.city !== undefined ? text(patch.city, 120) : existing?.city ?? null;
    const diploma = patch.diploma !== undefined ? text(patch.diploma, 80) : existing?.diploma ?? null;
    const sectors =
      patch.sectors !== undefined
        ? (patch.sectors ?? [])
            .map((s) => String(s).trim())
            .filter((s) => s && VALID_SECTOR_SLUGS.has(s))
        : existing?.sectors ?? [];
    const phone = patch.phone !== undefined ? text(patch.phone, 40) : existing?.phone ?? null;
    const jobTitle =
      patch.job_title !== undefined ? text(patch.job_title, MAX_JOB_TITLE_LENGTH) : existing?.job_title ?? null;
    const experienceLevel =
      patch.experience_level !== undefined
        ? (() => {
            const v = text(patch.experience_level, 40);
            return v && VALID_EXPERIENCE_LEVELS.has(v) ? v : null;
          })()
        : existing?.experience_level ?? null;
    const skills = patch.skills !== undefined ? normalizeSkills(patch.skills) : existing?.skills ?? [];
    const contractTypes =
      patch.contract_types !== undefined
        ? normalizeContractTypes(patch.contract_types)
        : existing?.contract_types ?? [];
    const bio = patch.bio !== undefined ? text(patch.bio, MAX_BIO_LENGTH) : existing?.bio ?? null;
    const resumeUrl =
      patch.resume_url !== undefined ? text(patch.resume_url, MAX_RESUME_URL_LENGTH) : existing?.resume_url ?? null;
    const resumeStoragePath =
      patch.resume_storage_path !== undefined
        ? text(patch.resume_storage_path, MAX_RESUME_STORAGE_PATH)
        : existing?.resume_storage_path ?? null;
    const experiences =
      patch.experiences !== undefined
        ? normalizeExperiences(patch.experiences, true)
        : existing?.experiences ?? [];
    const educations =
      patch.educations !== undefined
        ? normalizeEducations(patch.educations, true)
        : existing?.educations ?? [];
    const certifications =
      patch.certifications !== undefined
        ? normalizeTextList(patch.certifications, MAX_CERTIFICATIONS, MAX_CERTIFICATION_LENGTH)
        : existing?.certifications ?? [];
    const languages =
      patch.languages !== undefined
        ? normalizeTextList(patch.languages, MAX_LANGUAGES, MAX_LANGUAGE_LENGTH)
        : existing?.languages ?? [];
    // Consentement de visibilité (§30) : défaut strict « privé ».
    const profileVisibility =
      patch.profile_visibility !== undefined
        ? normalizeProfileVisibility(patch.profile_visibility)
        : existing?.profile_visibility ?? DEFAULT_PROFILE_VISIBILITY;

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (!supabase) return null;
      const payload = {
        city,
        diploma,
        sectors,
        phone,
        job_title: jobTitle,
        experience_level: experienceLevel,
        skills,
        contract_types: contractTypes,
        bio,
        resume_url: resumeUrl,
        resume_storage_path: resumeStoragePath,
        experiences,
        educations,
        certifications,
        languages,
        profile_visibility: profileVisibility,
        updated_at: now,
      };
      const { data, error } = await supabase
        .from('candidate_profiles')
        .upsert({ user_id: userId, ...payload, created_at: existing?.created_at ?? now }, { onConflict: 'user_id' })
        .select()
        .maybeSingle();
      if (error || !data) {
        console.error('candidateProfileService.upsert error:', error?.message);
        return null;
      }
      return rowToProfile(data);
    }

    const db = await getDb();
    if (!db) return null;
    if (existing) {
      db.prepare(
        `UPDATE candidate_profiles SET
           city = $city, diploma = $diploma, sectors = $sectors, phone = $phone,
           job_title = $jobTitle, experience_level = $experienceLevel, skills = $skills,
           contract_types = $contractTypes, bio = $bio, resume_url = $resumeUrl,
           resume_storage_path = $resumeStoragePath, experiences = $experiences,
           educations = $educations, certifications = $certifications, languages = $languages,
           profile_visibility = $profileVisibility,
           updated_at = $now
         WHERE user_id = $userId`,
      ).run({
        $city: city,
        $diploma: diploma,
        $sectors: JSON.stringify(sectors),
        $phone: phone,
        $jobTitle: jobTitle,
        $experienceLevel: experienceLevel,
        $skills: JSON.stringify(skills),
        $contractTypes: JSON.stringify(contractTypes),
        $bio: bio,
        $resumeUrl: resumeUrl,
        $resumeStoragePath: resumeStoragePath,
        $experiences: JSON.stringify(experiences),
        $educations: JSON.stringify(educations),
        $certifications: JSON.stringify(certifications),
        $languages: JSON.stringify(languages),
        $profileVisibility: profileVisibility,
        $now: now,
        $userId: userId,
      });
    } else {
      db.prepare(
        `INSERT INTO candidate_profiles
           (user_id, city, diploma, sectors, phone, job_title, experience_level, skills, contract_types, bio, resume_url, resume_storage_path, experiences, educations, certifications, languages, profile_visibility, created_at, updated_at)
         VALUES
           ($userId, $city, $diploma, $sectors, $phone, $jobTitle, $experienceLevel, $skills, $contractTypes, $bio, $resumeUrl, $resumeStoragePath, $experiences, $educations, $certifications, $languages, $profileVisibility, $now, $now)`,
      ).run({
        $userId: userId,
        $city: city,
        $diploma: diploma,
        $sectors: JSON.stringify(sectors),
        $phone: phone,
        $jobTitle: jobTitle,
        $experienceLevel: experienceLevel,
        $skills: JSON.stringify(skills),
        $contractTypes: JSON.stringify(contractTypes),
        $bio: bio,
        $resumeUrl: resumeUrl,
        $resumeStoragePath: resumeStoragePath,
        $experiences: JSON.stringify(experiences),
        $educations: JSON.stringify(educations),
        $certifications: JSON.stringify(certifications),
        $languages: JSON.stringify(languages),
        $profileVisibility: profileVisibility,
        $now: now,
      });
    }
    return CandidateProfileService.get(userId);
  }

  /** Vrai si la colonne de stockage CV existe (migration 0039). */
  static async supportsCvStorage(): Promise<boolean> {
    if (!isSupabaseConfigured()) return true;
    const supabase = getSupabaseClient();
    if (!supabase) return false;
    const { error } = await supabase
      .from('candidate_profiles')
      .select('resume_storage_path')
      .limit(1);
    return !error;
  }

  /** Vrai si les colonnes enrichies existent (migration 0040). */
  static async supportsExtendedSections(): Promise<boolean> {
    if (!isSupabaseConfigured()) return true;
    const supabase = getSupabaseClient();
    if (!supabase) return false;
    const { error } = await supabase
      .from('candidate_profiles')
      .select('experiences, educations, certifications, languages')
      .limit(1);
    return !error;
  }

  /**
   * Calcule une URL signée fraîche (7 jours) pour un CV stocké dans le bucket
   * privé et la place dans `resume_display_url`. L'URL n'est jamais persistée :
   * `resume_url` reste le lien externe du candidat, donc rien n'expire en base.
   */
  static async withFreshResumeUrl(
    profile: CandidateProfile | null,
  ): Promise<CandidateProfile | null> {
    if (!profile?.resume_storage_path) {
      return profile ? { ...profile, resume_display_url: null } : profile;
    }
    if (!isSupabaseConfigured()) return profile;
    const supabase = getSupabaseClient();
    if (!supabase) return profile;
    const { data, error } = await supabase.storage
      .from('candidate-cvs')
      .createSignedUrl(profile.resume_storage_path, 60 * 60 * 24 * 7);
    if (error || !data?.signedUrl) return profile;
    return { ...profile, resume_display_url: data.signedUrl };
  }

  /** Vrai si le candidat possède un CV (fichier importé ou lien externe). */
  static hasResume(
    profile: Pick<CandidateProfile, 'resume_url' | 'resume_storage_path'> | null,
  ): boolean {
    return Boolean(profile?.resume_storage_path || profile?.resume_url);
  }
}
