'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import StatCard from '@/components/dashboard/StatCard';
import CandidateOnboarding from '@/components/dashboard/CandidateOnboarding';
import RecommendationsSection from '@/components/dashboard/RecommendationsSection';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';
import { computeProfileCompletion } from '@/lib/profileCompletion';
import { computeApplicationStats } from '@/lib/dashboardStats';
import { statusLabel, statusTone, type ApplicationRecord } from '@/lib/applicationRules';
import { cn } from '@/lib/utils';

interface OverviewProfile {
  resume_url: string | null;
  resume_storage_path?: string | null;
  resume_display_url?: string | null;
  city?: string | null;
  job_title?: string | null;
  sectors?: string[];
  diploma?: string | null;
  experience_level?: string | null;
  skills?: string[];
  contract_types?: string[];
  phone?: string | null;
  bio?: string | null;
  experiences?: unknown[];
  educations?: unknown[];
  certifications?: string[];
  languages?: string[];
}

function firstName(name: string, email: string): string {
  const value = (name || email.split('@')[0] || '').trim();
  return value.split(/\s+/)[0] || 'candidat';
}

export default function CandidateOverview({ welcome = false }: { welcome?: boolean }) {
  const user = useDashboardUser();
  const [profile, setProfile] = useState<OverviewProfile | null>(null);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [alertsTotal, setAlertsTotal] = useState(0);
  const [alertsActive, setAlertsActive] = useState(0);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [profileRes, appsRes, savedRes, alertsRes, notificationsRes] = await Promise.all([
        fetch('/api/candidate/profile', { cache: 'no-store' }).catch(() => null),
        fetch('/api/applications?limit=200', { cache: 'no-store' }).catch(() => null),
        fetch('/api/saved', { cache: 'no-store' }).catch(() => null),
        fetch('/api/alerts', { cache: 'no-store' }).catch(() => null),
        fetch('/api/notifications', { cache: 'no-store' }).catch(() => null),
      ]);

      const [profileData, appsData, savedData, alertsData, notificationsData] = await Promise.all([
        profileRes?.ok ? profileRes.json().catch(() => null) : null,
        appsRes?.ok ? appsRes.json().catch(() => null) : null,
        savedRes?.ok ? savedRes.json().catch(() => null) : null,
        alertsRes?.ok ? alertsRes.json().catch(() => null) : null,
        notificationsRes?.ok ? notificationsRes.json().catch(() => null) : null,
      ]);

      if (cancelled) return;

      setProfile((profileData?.profile as OverviewProfile | null) ?? null);
      setApplications(
        Array.isArray(appsData?.applications)
          ? (appsData.applications as ApplicationRecord[])
          : [],
      );
      setSavedCount(Array.isArray(savedData?.items) ? savedData.items.length : 0);

      const alerts = Array.isArray(alertsData?.alerts) ? alertsData.alerts : [];
      setAlertsTotal(alerts.length);
      setAlertsActive(alerts.filter((alert: { active?: boolean }) => alert?.active).length);
      setUnread(Number(notificationsData?.unread_count ?? 0));
      setLoaded(true);
    }

    void load().catch(() => {
      if (!cancelled) setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const completion = useMemo(
    () =>
      computeProfileCompletion(
        {
          email: user?.email ?? null,
          city: profile?.city ?? null,
          jobTitle: profile?.job_title ?? null,
          sectors: profile?.sectors ?? [],
          diploma: profile?.diploma ?? null,
          experienceLevel: profile?.experience_level ?? null,
          skills: profile?.skills ?? [],
          contractTypes: profile?.contract_types ?? [],
          phone: profile?.phone ?? null,
          bio: profile?.bio ?? null,
          resumeUrl: profile?.resume_url ?? null,
          hasResumeFile: Boolean(profile?.resume_storage_path),
          experiences: profile?.experiences ?? [],
          educations: profile?.educations ?? [],
          certifications: profile?.certifications ?? [],
          languages: profile?.languages ?? [],
        },
        { extended: true },
      ),
    [profile, user?.email],
  );

  const stats = useMemo(() => computeApplicationStats(applications), [applications]);
  const confirmed =
    stats.sent + stats.responses + stats.closed + stats.rejected + stats.hired;
  const hasStoredCv = Boolean(profile?.resume_storage_path);
  const hasCv = hasStoredCv || Boolean(profile?.resume_url);
  const recent = applications.slice(0, 3);
  const displayName = user?.name || user?.email || '';

  if (!loaded) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-40 rounded-3xl bg-line dark:bg-slate-800" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl bg-line dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-64 rounded-3xl bg-line dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CandidateOnboarding
        hasCv={hasCv}
        welcome={welcome}
        onUploaded={(next) => setProfile((next as OverviewProfile | null) ?? null)}
      />

      <section className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-brand-soft via-white to-white p-6 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {user?.avatar_url ? (
              <Image
                src={user.avatar_url}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16 rounded-full object-cover ring-4 ring-white dark:ring-slate-900"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary dark:text-brand-accent">
                {firstName(displayName, user?.email ?? '').slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
                Tableau de bord
              </p>
              <h2 className="mt-1 truncate text-2xl font-bold font-[var(--font-display)] text-black dark:text-white">
                Bonjour, {firstName(displayName, user?.email ?? '')}
              </h2>
              <p className="mt-1 max-w-md text-sm text-black/60 dark:text-slate-400">
                {profile?.job_title
                  ? `Votre objectif : ${profile.job_title}${profile.city ? ` · ${profile.city}` : ''}`
                  : 'Complétez votre profil pour recevoir des recommandations plus pertinentes.'}
              </p>
            </div>
          </div>

          <div className="w-full max-w-xs rounded-2xl border border-line bg-white/80 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                Profil complété
              </span>
              <span className="text-lg font-bold font-[var(--font-display)] text-primary dark:text-brand-accent">
                {completion.percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={completion.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Complétion du profil"
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line dark:bg-slate-800"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${completion.percent}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[11px] text-black/50 dark:text-slate-400">
                {completion.done}/{completion.total} critères
              </span>
              <Link
                href="/dashboard/candidate/profile"
                className="text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
              >
                Compléter →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Indicateurs clés" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Candidatures"
          value={stats.total}
          hint={`${stats.toFinalize} à finaliser`}
          tone="brand"
          href="/dashboard/candidate/applications"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m22 2-7 20-4-9-9-4Z" />
              <path d="M22 2 11 13" />
            </svg>
          }
        />
        <StatCard
          label="Envoyées"
          value={confirmed}
          hint={`${stats.responses} réponse${stats.responses > 1 ? 's' : ''} reçue${stats.responses > 1 ? 's' : ''}`}
          tone="blue"
          href="/dashboard/candidate/applications"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          }
        />
        <StatCard
          label="Profil"
          value={`${completion.percent}%`}
          progress={completion.percent}
          hint={`${completion.done}/${completion.total} critères`}
          tone="amber"
          href="/dashboard/candidate/profile"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          }
        />
        <StatCard
          label="CV"
          value={hasCv ? 'Ajouté' : 'À ajouter'}
          hint={hasStoredCv ? 'Fichier sécurisé' : hasCv ? 'Lien externe' : 'Import ou génération'}
          tone={hasCv ? 'emerald' : 'amber'}
          href="/dashboard/candidate/cv"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
            </svg>
          }
        />
        <StatCard
          label="Sauvegardes"
          value={savedCount}
          hint="Offres, stages, bourses, concours"
          tone="slate"
          href="/dashboard/candidate/saved"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 21 12 16l-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          }
        />
        <StatCard
          label="Alertes actives"
          value={alertsActive}
          hint={`${alertsTotal} alerte${alertsTotal > 1 ? 's' : ''} au total`}
          tone="emerald"
          href="/dashboard/candidate/alerts"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
          }
        />
        <StatCard
          label="Non lues"
          value={unread}
          hint="Notifications"
          tone="rose"
          href="/dashboard/candidate/notifications"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 12h-6l-2 3h-4l-2-3H2" />
              <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z" />
            </svg>
          }
        />
        <StatCard
          label="Réponses"
          value={stats.responses}
          hint={stats.responses > 0 ? 'Entretiens ou retours' : 'Aucune réponse enregistrée'}
          tone="blue"
          href="/dashboard/candidate/applications"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          }
        />
      </section>

      <section aria-label="Actions rapides" className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <h3 className="text-sm font-bold text-black dark:text-white">Actions rapides</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { href: '/dashboard/candidate/profile', label: 'Mon profil' },
            { href: '/dashboard/candidate/cv', label: 'Mon CV' },
            { href: '/dashboard/candidate/applications', label: 'Candidatures' },
            { href: '/dashboard/candidate/saved', label: 'Sauvegardes' },
            { href: '/dashboard/candidate/alerts', label: 'Créer une alerte' },
            { href: '/dashboard/candidate/notifications', label: 'Notifications' },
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
            <h3 className="text-sm font-bold text-black dark:text-white">Dernières candidatures</h3>
            <Link
              href="/dashboard/candidate/applications"
              className="text-[11px] font-bold text-primary hover:underline dark:text-brand-accent"
            >
              Tout voir →
            </Link>
          </div>

          {recent.length === 0 ? (
            <EmptyState
              className="mt-4"
              title="Aucune candidature pour l’instant"
              description="Parcourez les offres et enregistrez vos candidatures pour les suivre ici."
              action={<Button href="/jobs" size="sm">Voir les offres</Button>}
            />
          ) : (
            <ul className="mt-3 divide-y divide-line dark:divide-slate-800">
              {recent.map((application) => (
                <li key={application.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-black dark:text-white">
                      {application.job_title || 'Offre'}
                    </p>
                    <p className="truncate text-[11px] text-black/50 dark:text-slate-400">
                      {application.company || 'Employeur'}
                      {application.job_slug ? ` · ${new Date(application.created_at).toLocaleDateString('fr-FR')}` : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold',
                      statusTone(application.status),
                    )}
                  >
                    {statusLabel(application.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
          <h3 className="text-sm font-bold text-black dark:text-white">À faire</h3>
          <ul className="mt-3 space-y-2">
            {[
              {
                done: hasCv,
                label: 'Ajouter un CV',
                href: '/dashboard/candidate/cv',
              },
              {
                done: completion.percent >= 80,
                label: 'Compléter le profil à 80 %',
                href: '/dashboard/candidate/profile',
              },
              {
                done: alertsActive > 0,
                label: 'Créer une alerte emploi',
                href: '/dashboard/candidate/alerts',
              },
              {
                done: stats.total > 0,
                label: 'Enregistrer une première candidature',
                href: '/jobs',
              },
            ].map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors',
                    item.done
                      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                      : 'border-line bg-surface text-black hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900 dark:text-white',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                      item.done
                        ? 'bg-emerald-500 text-white'
                        : 'border border-line text-transparent dark:border-slate-600',
                    )}
                  >
                    ✓
                  </span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <RecommendationsSection />
    </div>
  );
}
