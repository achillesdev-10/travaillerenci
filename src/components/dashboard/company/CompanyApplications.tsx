'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';
import {
  buildJobPath,
  normalizeApplyEmail,
  normalizeHttpUrl,
} from '@/lib/applicationRules';
import { cn } from '@/lib/utils';

interface OfferRow {
  id: string;
  title: string;
  status: string;
  location?: string | null;
  contract_type?: string | null;
  apply_link?: string | null;
  apply_email?: string | null;
  is_archived?: boolean | null;
}

const STATUS_BADGES: Record<string, { label: string; classes: string }> = {
  pending: {
    label: 'En attente',
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  published: {
    label: 'Publiée',
    classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  archived: {
    label: 'Clôturée',
    classes: 'border-line bg-surface text-black/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
  },
  rejected: {
    label: 'Rejetée',
    classes: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
};

/**
 * Page candidatures entreprise : explique honnêtement la limite actuelle et
 * centralise les canaux de candidature réellement configurés sur les offres.
 */
export default function CompanyApplications() {
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/company/jobs', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        setOffers(Array.isArray(data?.offers) ? (data.offers as OfferRow[]) : []);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function copyEmail(offer: OfferRow) {
    const email = normalizeApplyEmail(offer.apply_email);
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(offer.id);
      window.setTimeout(() => setCopiedId((current) => (current === offer.id ? null : current)), 2000);
    } catch {
      // Presse-papiers indisponible : l'email reste affiché en clair.
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-3xl border border-line bg-white p-8 text-center text-sm text-black/50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        Chargement des candidatures…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold font-[var(--font-display)] text-black dark:text-white">
              Suivi des candidatures
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-black/60 dark:text-slate-400">
              TravaillerEnCi n’envoie pas encore les candidatures dans votre espace : les
              candidats postulent via le lien ou l’email de chaque offre. Nous n’affichons
              donc aucun compteur inventé.
            </p>
          </div>
          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300">
            Bientôt disponible
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            {
              title: 'Lien de candidature',
              text: 'Les candidats sont redirigés vers votre site ou votre ATS.',
            },
            {
              title: 'Email de candidature',
              text: 'Les candidats vous écrivent directement depuis leur messagerie.',
            },
            {
              title: 'Offres à jour',
              text: 'Clôturez une offre pour retirer immédiatement le bouton Postuler.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-line bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-bold text-black dark:text-white">{item.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-black/60 dark:text-slate-400">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-black dark:text-white">Canaux par offre</h3>
          <Link
            href="/dashboard/company/jobs"
            className="text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
          >
            Gérer mes offres →
          </Link>
        </div>

        {offers.length === 0 ? (
          <EmptyState
            className="mt-4"
            title="Aucune offre publiée"
            description="Publiez une offre avec un lien ou un email de candidature pour commencer à recevoir des candidatures."
            action={<Button href="/dashboard/company/jobs/new" size="sm">Publier une offre</Button>}
          />
        ) : (
          <ul className="mt-3 divide-y divide-line dark:divide-slate-800">
            {offers.map((offer) => {
              const badge = STATUS_BADGES[offer.status] ?? STATUS_BADGES.pending;
              const link = normalizeHttpUrl(offer.apply_link, 2000);
              const email = normalizeApplyEmail(offer.apply_email);
              return (
                <li key={offer.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-black dark:text-white">
                          {offer.title}
                        </p>
                        <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-bold', badge.classes)}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-black/50 dark:text-slate-400">
                        {[offer.location, offer.contract_type].filter(Boolean).join(' · ') || '—'}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        {link ? (
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 font-semibold text-black hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
                          >
                            Lien de candidature
                          </a>
                        ) : null}
                        {email ? (
                          <button
                            type="button"
                            onClick={() => void copyEmail(offer)}
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 font-semibold text-black hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
                          >
                            {copiedId === offer.id ? 'Email copié' : email}
                          </button>
                        ) : null}
                        {!link && !email ? (
                          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300">
                            Aucun canal configuré
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <Link
                      href={buildJobPath(offer.id)}
                      className="text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
                    >
                      Voir l’offre →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
