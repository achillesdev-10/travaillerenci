'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';
import {
  buildJobPath,
  statusLabel,
  statusTone,
  type CompanyUpdatableStatus,
} from '@/lib/applicationRules';
import { cn } from '@/lib/utils';

interface CompanyCandidate {
  user_id: string;
  name: string;
  job_title: string | null;
  city: string | null;
  experience_level: string | null;
  skills: string[];
  bio: string | null;
  visibility: 'private' | 'recruiters';
  email: string | null;
  phone: string | null;
  has_cv: boolean;
}

interface CompanyApplicationRow {
  id: string;
  job_id: string;
  job_title: string | null;
  job_slug: string | null;
  status: string;
  apply_method: string | null;
  cover_letter: string | null;
  resume_url: string | null;
  applied_at: string;
  candidate: CompanyCandidate;
}

const COMPANY_STATUS_OPTIONS: Array<{ value: CompanyUpdatableStatus; label: string }> = [
  { value: 'reviewing', label: 'En cours d’examen' },
  { value: 'shortlisted', label: 'Présélectionné' },
  { value: 'interview', label: 'Entretien' },
  { value: 'rejected', label: 'Refusée' },
  { value: 'hired', label: 'Embauché' },
];

const FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Toutes' },
  { key: 'sent', label: 'Nouvelles' },
  { key: 'reviewing', label: 'En examen' },
  { key: 'shortlisted', label: 'Présélection' },
  { key: 'interview', label: 'Entretien' },
  { key: 'rejected', label: 'Refusées' },
  { key: 'hired', label: 'Embauchées' },
];

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Candidatures reçues : uniquement les candidatures adressées à ce compte
 * entreprise (offres qu'il possède). Les coordonnées du candidat ne sont
 * affichées que s'il a explicitement accepté d'être visible par les recruteurs.
 */
export default function CompanyApplications() {
  const [applications, setApplications] = useState<CompanyApplicationRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch('/api/company/applications?limit=100', {
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => null)) as
          | { applications?: CompanyApplicationRow[]; error?: string }
          | null;
        if (cancelled) return;
        if (!response.ok) {
          setError(data?.error || 'Impossible de charger les candidatures reçues.');
          return;
        }
        setApplications(Array.isArray(data?.applications) ? data.applications : []);
        setError(null);
      } catch {
        if (!cancelled) setError('Serveur injoignable. Réessayez.');
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    void load().catch(() => {
      if (!cancelled) setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: applications.length };
    for (const application of applications) {
      result[application.status] = (result[application.status] || 0) + 1;
    }
    return result;
  }, [applications]);

  const visible = useMemo(
    () =>
      filter === 'all'
        ? applications
        : applications.filter((application) => application.status === filter),
    [applications, filter],
  );

  async function updateStatus(id: string, status: string) {
    setUpdatingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/company/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application_id: id, status }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error || 'Impossible de mettre à jour le statut.');
        return;
      }
      setApplications((current) =>
        current.map((application) =>
          application.id === id ? { ...application, status } : application,
        ),
      );
      setNotice('Statut mis à jour. Le candidat verra ce changement dans son espace.');
    } catch {
      setError('Serveur injoignable. Réessayez.');
    } finally {
      setUpdatingId(null);
    }
  }

  if (!loaded) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-3xl bg-line dark:bg-slate-800"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold font-[var(--font-display)] text-black dark:text-white">
              Candidatures reçues
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-black/60 dark:text-slate-400">
              Les candidats postulent directement depuis la fiche de vos offres. Seules
              les offres publiées depuis cet espace reçoivent des candidatures ici — les
              offres historiques continuent d’utiliser leur lien ou email.
            </p>
          </div>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
            {applications.length} reçue{applications.length > 1 ? 's' : ''}
          </span>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300"
          >
            {error}
          </p>
        ) : null}
        {notice ? (
          <p
            role="status"
            className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            {notice}
          </p>
        ) : null}

        <div className="-mx-1 mt-4 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex w-max gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item.key;
              const count = counts[item.key] ?? 0;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => setFilter(item.key)}
                    aria-pressed={active}
                    className={cn(
                      'flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors',
                      active
                        ? 'border-primary bg-primary/10 text-primary dark:border-brand-accent dark:text-brand-accent'
                        : 'border-line bg-white text-black/60 hover:border-primary/40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300',
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[10px]',
                        active
                          ? 'bg-primary/15 text-primary dark:bg-brand-accent/15'
                          : 'bg-surface text-black/50 dark:bg-slate-900 dark:text-slate-400',
                      )}
                    >
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {applications.length === 0 ? (
        <div className="rounded-3xl border border-line bg-white dark:border-slate-800 dark:bg-slate-950">
          <EmptyState
            className="py-10"
            title="Aucune candidature reçue pour l’instant"
            description="Publiez une offre depuis votre espace : les candidats pourront postuler en un clic et vous retrouverez leurs profils ici."
            action={
              <Button href="/dashboard/company/jobs/new" size="sm">
                Publier une offre
              </Button>
            }
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-line bg-white p-8 text-center text-sm text-black/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          Aucune candidature dans cette catégorie.
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((application) => {
            const candidate = application.candidate;
            return (
              <li
                key={application.id}
                className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary dark:text-brand-accent">
                      {candidate.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-black dark:text-white">
                          {candidate.name}
                        </p>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                            statusTone(application.status),
                          )}
                        >
                          {statusLabel(application.status)}
                        </span>
                        {candidate.visibility === 'recruiters' ? (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            Coordonnées partagées
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-black/50 dark:bg-slate-900 dark:text-slate-400">
                            Coordonnées masquées
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-black/50 dark:text-slate-400">
                        {[candidate.job_title, candidate.experience_level, candidate.city]
                          .filter(Boolean)
                          .join(' · ') || 'Profil candidat'}
                      </p>
                      <p className="mt-1 text-[11px] text-black/50 dark:text-slate-400">
                        Offre :{' '}
                        <Link
                          href={buildJobPath(application.job_id)}
                          className="font-semibold text-primary hover:underline dark:text-brand-accent"
                        >
                          {application.job_title || 'Offre'}
                        </Link>{' '}
                        · Reçue le {formatDate(application.applied_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {application.resume_url ? (
                      <a
                        href={application.resume_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
                      >
                        Voir le CV
                      </a>
                    ) : (
                      <span className="rounded-xl border border-line px-3 py-1.5 text-[11px] font-semibold text-black/40 dark:border-slate-800 dark:text-slate-500">
                        Sans CV
                      </span>
                    )}
                    {candidate.email ? (
                      <a
                        href={`mailto:${candidate.email}`}
                        className="rounded-xl border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
                      >
                        Écrire
                      </a>
                    ) : null}
                    <label className="flex items-center gap-1.5">
                      <span className="sr-only">Statut de la candidature</span>
                      <select
                        value={
                          COMPANY_STATUS_OPTIONS.some((option) => option.value === application.status)
                            ? application.status
                            : ''
                        }
                        disabled={updatingId === application.id}
                        onChange={(event) => {
                          if (event.target.value) {
                            void updateStatus(application.id, event.target.value);
                          }
                        }}
                        className="rounded-xl border border-line bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black focus:border-primary focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="" disabled>
                          Traiter…
                        </option>
                        {COMPANY_STATUS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                {candidate.skills.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {candidate.skills.slice(0, 8).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary dark:text-brand-accent"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : null}

                {candidate.bio ? (
                  <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-black/60 dark:text-slate-400">
                    {candidate.bio}
                  </p>
                ) : null}

                {application.cover_letter ? (
                  <details className="mt-3 rounded-xl border border-line bg-surface px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                    <summary className="cursor-pointer text-[11px] font-bold text-black dark:text-white">
                      Message du candidat
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-black/70 dark:text-slate-300">
                      {application.cover_letter}
                    </p>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
