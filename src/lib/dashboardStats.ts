/**
 *  TravaillerEnCi — src/lib/dashboardStats.ts
 *
 *  Agrégats purs des tableaux de bord candidat / entreprise.
 *  Aucune donnée inventée : tout est calculé à partir des statuts réellement
 *  disponibles dans les APIs. Module PUR → testable directement.
 */

import type { ApplicationRecord } from './applicationRules';

export interface ApplicationStats {
  total: number;
  toFinalize: number;
  sent: number;
  responses: number;
  closed: number;
  rejected: number;
  hired: number;
}

export function computeApplicationStats(
  applications: ReadonlyArray<Pick<ApplicationRecord, 'status'>> | null | undefined,
): ApplicationStats {
  const stats: ApplicationStats = {
    total: 0,
    toFinalize: 0,
    sent: 0,
    responses: 0,
    closed: 0,
    rejected: 0,
    hired: 0,
  };

  for (const application of applications ?? []) {
    stats.total += 1;
    switch (application.status) {
      case 'to_finalize':
      case 'pending':
        stats.toFinalize += 1;
        break;
      case 'sent':
      case 'submitted':
        stats.sent += 1;
        break;
      case 'response_received':
      case 'reviewing':
      case 'shortlisted':
      case 'interview':
        stats.responses += 1;
        break;
      case 'closed':
        stats.closed += 1;
        break;
      case 'rejected':
        stats.rejected += 1;
        break;
      case 'hired':
        stats.hired += 1;
        break;
      default:
        break;
    }
  }

  return stats;
}

export interface OfferStatInput {
  status?: string | null;
  clicks_count?: number | null;
  is_archived?: boolean | null;
}

export interface OfferStats {
  total: number;
  published: number;
  pending: number;
  archived: number;
  rejected: number;
  views: number;
}

export function computeOfferStats(
  offers: ReadonlyArray<OfferStatInput> | null | undefined,
): OfferStats {
  const stats: OfferStats = {
    total: 0,
    published: 0,
    pending: 0,
    archived: 0,
    rejected: 0,
    views: 0,
  };

  for (const offer of offers ?? []) {
    stats.total += 1;
    const views = Number(offer.clicks_count ?? 0);
    if (Number.isFinite(views) && views > 0) stats.views += views;

    if (offer.is_archived || offer.status === 'archived') {
      stats.archived += 1;
    } else if (offer.status === 'published') {
      stats.published += 1;
    } else if (offer.status === 'pending') {
      stats.pending += 1;
    } else if (offer.status === 'rejected') {
      stats.rejected += 1;
    }
  }

  return stats;
}

export interface CompanyProfileCompletionInput {
  description?: string | null;
  websiteUrl?: string | null;
  industry?: string | null;
  companySize?: string | null;
  location?: string | null;
  phone?: string | null;
  hasLogo?: boolean;
}

export interface CompletionItem {
  key: string;
  label: string;
  done: boolean;
}

export interface CompanyProfileCompletionResult {
  percent: number;
  done: number;
  total: number;
  items: CompletionItem[];
  missingLabels: string[];
}

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && String(value).trim().length > 0);
}

export function computeCompanyProfileCompletion(
  input: CompanyProfileCompletionInput | null | undefined,
): CompanyProfileCompletionResult {
  const data = input ?? {};
  const items: CompletionItem[] = [
    { key: 'logo', label: 'Logo', done: Boolean(data.hasLogo) },
    { key: 'description', label: 'Présentation', done: hasText(data.description) },
    { key: 'website_url', label: 'Site web', done: hasText(data.websiteUrl) },
    { key: 'industry', label: 'Secteur', done: hasText(data.industry) },
    { key: 'company_size', label: 'Effectif', done: hasText(data.companySize) },
    { key: 'location', label: 'Localisation', done: hasText(data.location) },
    { key: 'phone', label: 'Téléphone', done: hasText(data.phone) },
  ];

  const done = items.filter((item) => item.done).length;
  const total = items.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return {
    percent,
    done,
    total,
    items,
    missingLabels: items.filter((item) => !item.done).map((item) => item.label),
  };
}
