/**
 *  TravaillerEnCi — /api/company/applications
 *
 *  Boîte de réception des candidatures ADRESSÉES à une entreprise.
 *
 *  • GET   — liste les candidatures reçues sur les offres réellement possédées
 *            par le compte (job_offers.company_user_id), du plus récent au plus
 *            ancien. Les offres historiques sans propriétaire ne sont jamais
 *            incluses : aucune correspondance par nom.
 *  • PATCH — met à jour le statut d'une candidature reçue (en cours d'examen,
 *            présélection, entretien, refusée, embauchée).
 *
 *  Sécurité : rôle entreprise obligatoire, ownership vérifié en base côté
 *  service, aucune donnée d'une autre entreprise, coordonnées du candidat
 *  masquées tant qu'il n'a pas consenti (`profile_visibility = recruiters`).
 */

import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/userSession';
import type { UserSession } from '@/lib/sessionToken';
import {
  ApplicationService,
  type ApplicationResult,
  type CompanyApplication,
} from '@/services/applicationService';
import type { ApplicationRecord } from '@/lib/applicationRules';
import { isCompanyUpdatableStatus } from '@/lib/applicationRules';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATE_WINDOW_MS = 10 * 60 * 1000;

export interface CompanyApplicationsDeps {
  getSessionUser: () => Promise<UserSession | null>;
  list: (
    companyUserId: string,
    options: { limit?: number; offset?: number },
  ) => Promise<ApplicationResult<CompanyApplication[]>>;
  count: (companyUserId: string) => Promise<number>;
  updateStatus: (
    id: string,
    companyUserId: string,
    status: string,
  ) => Promise<ApplicationResult<ApplicationRecord>>;
  isRateLimited: (key: string, max: number, windowMs: number) => boolean;
  getClientIp: (request: Request) => string;
}

const defaultDeps: CompanyApplicationsDeps = {
  getSessionUser,
  list: (companyUserId, options) => ApplicationService.listForCompany(companyUserId, options),
  count: (companyUserId) => ApplicationService.countForCompany(companyUserId),
  updateStatus: (id, companyUserId, status) =>
    ApplicationService.updateStatusForCompany(id, companyUserId, status),
  isRateLimited,
  getClientIp,
};

function failure(reason: string) {
  if (reason === 'migration_required') {
    return NextResponse.json(
      {
        error:
          'La réception des candidatures n’est pas encore activée sur cette base. Migration 0042 requise.',
      },
      { status: 503 },
    );
  }
  if (reason === 'not_found') {
    return NextResponse.json({ error: 'Candidature introuvable.' }, { status: 404 });
  }
  return NextResponse.json(
    { error: 'Erreur lors de l’accès aux candidatures reçues.' },
    { status: 500 },
  );
}

export function createCompanyApplicationsHandlers(
  overrides: Partial<CompanyApplicationsDeps> = {},
) {
  const deps: CompanyApplicationsDeps = { ...defaultDeps, ...overrides };

  async function GET(request: Request) {
    const session = await deps.getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
    }
    if (session.role !== 'company') {
      return NextResponse.json({ error: 'Réservé aux entreprises.' }, { status: 403 });
    }

    const ip = deps.getClientIp(request);
    if (deps.isRateLimited(`company-applications:get:${session.userId}:${ip}`, 120, RATE_WINDOW_MS)) {
      return NextResponse.json(
        { error: 'Trop de requêtes. Réessayez dans quelques minutes.' },
        { status: 429 },
      );
    }

    const { searchParams } = new URL(request.url);
    const [result, total] = await Promise.all([
      deps.list(session.userId, {
        limit: Number(searchParams.get('limit') ?? 50),
        offset: Number(searchParams.get('offset') ?? 0),
      }),
      deps.count(session.userId),
    ]);

    if (!result.ok) return failure(result.reason);
    return NextResponse.json({ applications: result.data, total });
  }

  async function PATCH(request: Request) {
    const session = await deps.getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
    }
    if (session.role !== 'company') {
      return NextResponse.json({ error: 'Réservé aux entreprises.' }, { status: 403 });
    }

    if (deps.isRateLimited(`company-applications:patch:${session.userId}`, 60, RATE_WINDOW_MS)) {
      return NextResponse.json(
        { error: 'Trop de mises à jour. Réessayez dans quelques minutes.' },
        { status: 429 },
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
    }

    const applicationId =
      typeof body.application_id === 'string' ? body.application_id.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';

    if (!applicationId || !UUID_PATTERN.test(applicationId)) {
      return NextResponse.json({ error: 'Candidature introuvable.' }, { status: 404 });
    }
    if (!isCompanyUpdatableStatus(status)) {
      return NextResponse.json(
        {
          error:
            'Statut invalide. Statuts autorisés : reviewing, shortlisted, interview, rejected, hired.',
        },
        { status: 400 },
      );
    }

    const result = await deps.updateStatus(applicationId, session.userId, status);
    if (!result.ok) return failure(result.reason);

    return NextResponse.json({ ok: true, application: result.data });
  }

  return { GET, PATCH };
}

export const { GET, PATCH } = createCompanyApplicationsHandlers();
