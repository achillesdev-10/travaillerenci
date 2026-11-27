'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import StatCard from '@/components/dashboard/StatCard';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';
import { computeCompanyProfileCompletion, computeOfferStats } from '@/lib/dashboardStats';
import { cn } from '@/lib/utils';

interface OfferRow {
  id: string;
  title: string;
  location?: string | null;
  contract_type?: string | null;
  status: string;
  clicks_count?: number | null;
  is_archived?: boolean | null;
  created_at?: string | null;
}

interface CompanyProfileData {
  description?: string | null;
  website_url?: string | null;
  industry?: string | null;
  company_size?: string | null;
  location?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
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

export default function CompanyOverview() {
  const user = useDashboardUser();
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [profile, setProfile] = useState<CompanyProfileData | null>(null);
  const [profileAvailable, setProfileAvailable] = useState(true);
  const [applicationsTotal, setApplicationsTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [jobsRes, profileRes, applicationsRes] = await Promise.all([
        fetch('/api/company/jobs', { cache: 'no-store' }).catch(() => null),
        fetch('/api/company/profile', { cache: 'no-store' }).catch(() => null),
        fetch('/api/company/applications?limit=1', { cache: 'no-store' }).catch(() => null),
      ]);
      const [jobsData, profileData, applicationsData] = await Promise.all([
        jobsRes?.ok ? jobsRes.json().catch(() => null) : null,
        profileRes?.ok ? profileRes.json().catch(() => null) : null,
        applicationsRes?.ok ? applicationsRes.json().catch(() => null) : null,
      ]);
      if (cancelled) return;
      setOffers(Array.isArray(jobsData?.offers) ? (jobsData.offers as OfferRow[]) : []);
      setProfile((profileData?.profile as CompanyProfileData | null) ?? null);
      setProfileAvailable(profileData?.available !== false);
      setApplicationsTotal(Number(applicationsData?.total ?? 0));
      setLoaded(true);
    }

    void load().catch(() => {
      if (!cancelled) setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => computeOfferStats(offers), [offers]);
  const completion = useMemo(
    () =>
      computeCompanyProfileCompletion({
        description: profile?.description,
        websiteUrl: profile?.website_url,
        industry: profile?.industry,
        companySize: profile?.company_size,
        location: profile?.location,
        phone: profile?.phone,
        hasLogo: Boolean(user?.avatar_url),
      }),
    [profile, user?.avatar_url],
  );

  const recent = offers.slice(0, 4);
  const displayName = user?.name || user?.email.split('@')[0] || 'Entreprise';

  if (!loaded) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-40 rounded-3xl bg-line dark:bg-slate-800" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl bg-line dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-64 rounded-3xl bg-line dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-brand-soft via-white to-white p-6 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {user?.avatar_url ? (
              <Image
                src={user.avatar_url}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16 rounded-2xl object-cover ring-4 ring-white dark:ring-slate-900"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-xl font-bold text-primary dark:text-brand-accent">
                {displayName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
                Tableau de bord entreprise
              </p>
              <h2 className="mt-1 truncate text-2xl font-bold font-[var(--font-display)] text-black dark:text-white">
                {displayName}
              </h2>
              <p className="mt-1 max-w-md text-sm text-black/60 dark:text-slate-400">
                {profile?.description
                  ? profile.description.slice(0, 140) + (profile.description.length > 140 ? '…' : '')
                  : 'Complétez votre vitrine pour inspirer confiance aux candidats.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button href="/dashboard/company/jobs/new" size="md">
              Publier une offre
            </Button>
            <Button href="/dashboard/company/profile" variant="outline" size="md">
              Ma vitrine
            </Button>
          </div>
        </div>

        {!profileAvailable ? (
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            La vitrine entreprise n’est pas encore activée sur ce serveur.
          </p>
        ) : null}
      </section>

      <section aria-label="Indicateurs clés" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Offres publiées"
          value={stats.published}
          hint={`${stats.total} offre${stats.total > 1 ? 's' : ''} au total`}
          tone="emerald"
          href="/dashboard/company/jobs"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
            </svg>
          }
        />
        <StatCard
          label="En attente"
          value={stats.pending}
          hint="Modération avant publication"
          tone="amber"
          href="/dashboard/company/jobs"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          }
        />
        <StatCard
          label="Clôturées"
          value={stats.archived + stats.rejected}
          hint={`${stats.rejected} rejetée${stats.rejected > 1 ? 's' : ''}`}
          tone="slate"
          href="/dashboard/company/jobs"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          }
        />
        <StatCard
          label="Vues cumulées"
          value={stats.views}
          hint="Clics enregistrés sur vos offres"
          tone="blue"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          }
        />
        <StatCard
          label="Vitrine"
          value={`${completion.percent}%`}
          progress={completion.percent}
          hint={`${completion.done}/${completion.total} éléments`}
          tone="brand"
          href="/dashboard/company/profile"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
              <path d="M16 9h2a2 2 0 0 1 2 2v10" />
              <path d="M8 7h4M8 11h4M8 15h4" />
            </svg>
          }
        />
        <StatCard
          label="Candidatures reçues"
          value={applicationsTotal}
          hint="Postulées via TravaillerEnCi"
          tone="rose"
          href="/dashboard/company/applications"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 12h-6l-2 3h-4l-2-3H2" />
              <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z" />
            </svg>
          }
        />
      </section>

      <section aria-label="Actions rapides" className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <h3 className="text-sm font-bold text-black dark:text-white">Actions rapides</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { href: '/dashboard/company/jobs/new', label: 'Nouvelle offre' },
            { href: '/dashboard/company/jobs', label: 'Gérer mes offres' },
            { href: '/dashboard/company/profile', label: 'Compléter la vitrine' },
            { href: '/dashboard/company/applications', label: 'Candidatures' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 text-center text-[11px] font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-black dark:text-white">Offres récentes</h3>
            <Link
              href="/dashboard/company/jobs"
              className="text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
            >
              Tout voir →
            </Link>
          </div>

          {recent.length === 0 ? (
            <EmptyState
              className="mt-4"
              title="Aucune offre pour l’instant"
              description="Publiez votre première offre. Elle sera vérifiée avant sa mise en ligne."
              action={<Button href="/dashboard/company/jobs/new" size="sm">Publier une offre</Button>}
            />
          ) : (
            <ul className="mt-3 divide-y divide-line dark:divide-slate-800">
              {recent.map((offer) => {
                const badge = STATUS_BADGES[offer.status] ?? STATUS_BADGES.pending;
                return (
                  <li key={offer.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-black dark:text-white">
                        {offer.title}
                      </p>
                      <p className="truncate text-[11px] text-black/50 dark:text-slate-400">
                        {[offer.location, offer.contract_type].filter(Boolean).join(' · ') || '—'}
                        {typeof offer.clicks_count === 'number' ? ` · ${offer.clicks_count} clic${offer.clicks_count > 1 ? 's' : ''}` : ''}
                      </p>
                    </div>
                    <span className={cn('shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold', badge.classes)}>
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
          <h3 className="text-sm font-bold text-black dark:text-white">Candidatures</h3>
          <p className="mt-2 text-xs leading-relaxed text-black/60 dark:text-slate-400">
            {applicationsTotal > 0
              ? `${applicationsTotal} candidature${applicationsTotal > 1 ? 's' : ''} reçue${applicationsTotal > 1 ? 's' : ''} sur vos offres publiées depuis cet espace. Consultez les profils, les CV et faites avancer chaque candidature.`
              : 'Les offres publiées depuis cet espace reçoivent les candidatures directement ici. Les offres historiques continuent d’utiliser leur lien ou email.'}
          </p>
          <Link
            href="/dashboard/company/applications"
            className="mt-3 inline-flex text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
          >
            {applicationsTotal > 0 ? 'Voir les candidatures →' : 'Ouvrir la boîte de réception →'}
          </Link>
          <div className="mt-4 rounded-2xl border border-line bg-surface p-3 text-[11px] text-black/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            Les coordonnées d’un candidat ne s’affichent que s’il a accepté d’être
            visible par les recruteurs.
          </div>
        </section>
      </div>
    </div>
  );
}
