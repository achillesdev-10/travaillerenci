import 'server-only';
import { unstable_cache } from 'next/cache';
import { JobOfferSchemaService } from '@/services/jobOfferSchemaService';
import type { JobOfferSchema } from '@/types';

/**
 * Sélection de « L'offre du jour ».
 *
 * Contraintes :
 *  • uniquement des offres publiées, non expirées et non archivées ;
 *  • sélection STABLE pendant toute la journée (même offre pour tous les
 *    visiteurs) : la clé de jour (AAAA-MM-JJ) fait partie du cache, puis un
 *    hash déterministe choisit l'offre dans la liste triée par identifiant ;
 *  • aucune requête à chaque visiteur : le résultat est mis en cache Next
 *    (Data Cache) avec le tag `job-offers`, invalidé à chaque publication.
 */
export const getDailyOffer = unstable_cache(
  async (dayKey: string): Promise<JobOfferSchema | null> => {
    const { rows } = await JobOfferSchemaService.list({
      status: 'published',
      category: 'job',
      is_expired: false,
      is_archived: false,
      limit: 30,
      order_by: 'created_at',
      order_dir: 'desc',
      fields: 'full',
    });

    const now = Date.now();
    const eligible = rows.filter(
      (row) =>
        !row.is_expired &&
        !row.is_archived &&
        (!row.deadline || new Date(row.deadline).getTime() >= now),
    );
    if (eligible.length === 0) return null;

    // Ordre stable quel que soit l'ordre de retour de la base.
    const ordered = [...eligible].sort((a, b) => String(a.id).localeCompare(String(b.id)));

    // Hash simple et déterministe de la date du jour.
    let hash = 0;
    for (const char of dayKey) {
      hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    return ordered[hash % ordered.length];
  },
  ['daily-offer'],
  { revalidate: 3600, tags: ['job-offers'] },
);

/** Clé de jour (UTC) — garantit la stabilité de la sélection sur 24 h. */
export function todayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
