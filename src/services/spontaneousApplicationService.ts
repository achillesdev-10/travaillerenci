/**
 *  TravaillerEnCi — src/services/spontaneousApplicationService.ts
 *
 *  Suivi minimal des candidatures spontanées — table
 *  `spontaneous_applications`.
 *
 *  • Local : SQLite (table auto-créée, ./data/travaillerenci.sqlite3)
 *  • Prod  : Supabase (migration 0043) — service_role.
 *
 *  Aucun CV n'est stocké : ni binaire, ni chemin, ni URL. Seules les
 *  métadonnées utiles au suivi et le statut d'envoi sont conservés.
 */

import 'server-only';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export type SpontaneousApplicationStatus = 'sent' | 'failed';

export interface SpontaneousApplicationRecord {
  /** Référence publique communiquée au candidat. */
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  domain: string;
  desiredRole: string;
  experienceLevel: string;
  status: SpontaneousApplicationStatus;
  /** Identifiant du message chez Resend (si l'envoi a réussi). */
  providerMessageId?: string | null;
  /** Code d'erreur normalisé, jamais le contenu du CV. */
  errorCode?: string | null;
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
      CREATE TABLE IF NOT EXISTS spontaneous_applications (
        id                  TEXT PRIMARY KEY,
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
        created_at          TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_spontaneous_created
        ON spontaneous_applications (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_spontaneous_status
        ON spontaneous_applications (status, created_at DESC);
    `);
    return cachedDb;
  } catch {
    return null;
  }
}

/**
 * Enregistre une candidature spontanée. Ne remonte jamais d'exception :
 * un échec de suivi ne doit pas empêcher l'envoi de l'e-mail au candidat.
 */
export async function recordSpontaneousApplication(
  application: SpontaneousApplicationRecord,
): Promise<boolean> {
  const createdAt = new Date().toISOString();

  try {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (!supabase) return false;

      const { error } = await supabase.from('spontaneous_applications').insert({
        id: application.id,
        first_name: application.firstName,
        last_name: application.lastName,
        email: application.email,
        phone: application.phone,
        city: application.city,
        domain: application.domain,
        desired_role: application.desiredRole,
        experience_level: application.experienceLevel,
        status: application.status,
        provider_message_id: application.providerMessageId ?? null,
        error_code: application.errorCode ?? null,
        created_at: createdAt,
      });
      if (error) {
        console.error('[spontaneous] tracking supabase error:', error.message);
        return false;
      }
      return true;
    }

    const db = await getDb();
    if (!db) return false;

    db.prepare(
      `INSERT INTO spontaneous_applications
        (id, first_name, last_name, email, phone, city, domain,
         desired_role, experience_level, status, provider_message_id,
         error_code, created_at)
       VALUES
        ($id, $firstName, $lastName, $email, $phone, $city, $domain,
         $desiredRole, $experienceLevel, $status, $providerMessageId,
         $errorCode, $createdAt)`,
    ).run({
      $id: application.id,
      $firstName: application.firstName,
      $lastName: application.lastName,
      $email: application.email,
      $phone: application.phone,
      $city: application.city,
      $domain: application.domain,
      $desiredRole: application.desiredRole,
      $experienceLevel: application.experienceLevel,
      $status: application.status,
      $providerMessageId: application.providerMessageId ?? null,
      $errorCode: application.errorCode ?? null,
      $createdAt: createdAt,
    });
    return true;
  } catch (error) {
    console.error('[spontaneous] tracking error:', error);
    return false;
  }
}
