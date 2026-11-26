'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import CVImportCard from './CVImportCard';
import { useDashboardUser } from './DashboardShell';
import { computeProfileCompletion } from '@/lib/profileCompletion';
import { cn } from '@/lib/utils';

interface CVProfile {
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

/**
 * Gestion du CV candidat : import sécurisé, remplacement, suppression et
 * complétion du profil. Aucun fichier n'est exposé publiquement.
 */
export default function CVManager() {
  const user = useDashboardUser();
  const [profile, setProfile] = useState<CVProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/candidate/profile', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        setProfile(data?.profile ?? null);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Impossible de charger votre CV pour le moment.');
          setLoaded(true);
        }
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

  async function handleDelete() {
    const isStored = Boolean(profile?.resume_storage_path);
    const message = isStored
      ? 'Supprimer définitivement le CV importé ?'
      : 'Supprimer le lien vers votre CV ?';
    if (!window.confirm(message)) return;

    setDeleting(true);
    setError(null);
    try {
      const response = await fetch('/api/cv/upload', { method: 'DELETE' });
      const data = (await response.json().catch(() => null)) as
        | { error?: string; profile?: CVProfile }
        | null;
      if (!response.ok) {
        setError(data?.error || 'Impossible de supprimer le CV.');
        return;
      }
      setProfile(data?.profile ?? null);
    } catch {
      setError('Serveur injoignable. Réessayez.');
    } finally {
      setDeleting(false);
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-3xl border border-line bg-white p-8 text-center text-sm text-black/50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        Chargement de votre CV…
      </div>
    );
  }

  const hasStoredCv = Boolean(profile?.resume_storage_path);
  const hasCv = hasStoredCv || Boolean(profile?.resume_url);
  // Le fichier privé est servi par une URL signée calculée à chaque lecture.
  const resumeHref = profile?.resume_display_url ?? profile?.resume_url ?? null;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-line bg-white p-6 dark:border-slate-800 dark:bg-slate-950 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span
              className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
                hasCv
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-300',
              )}
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M8 13h8M8 17h5" />
              </svg>
            </span>
            <div>
              <h2 className="text-lg font-bold font-[var(--font-display)] text-black dark:text-white">
                {hasCv ? 'Votre CV est prêt' : 'Ajoutez votre CV'}
              </h2>
              <p className="mt-1 max-w-xl text-sm text-black/60 dark:text-slate-400">
                {hasStoredCv
                  ? 'Votre fichier est stocké dans un espace privé. Il n’est accessible que via un lien signé temporaire.'
                  : hasCv
                    ? 'Un lien vers votre CV est enregistré dans votre profil.'
                    : 'Un CV à jour augmente vos chances et accélère vos candidatures. Vous pouvez importer un fichier ou créer un CV en ligne.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasCv ? (
              <a
                href={resumeHref ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-xs font-bold text-white shadow-lg shadow-primary/20 transition-all hover:brightness-110"
              >
                Ouvrir mon CV
              </a>
            ) : null}
            {hasCv ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
              >
                {deleting ? 'Suppression…' : hasStoredCv ? 'Supprimer le fichier' : 'Supprimer le lien'}
              </button>
            ) : null}
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <CVImportCard
            compact
            onUploaded={(next) => {
              setProfile((next as CVProfile | null) ?? null);
              setError(null);
            }}
          />
          <Link
            href="/generateur-de-cv"
            className="flex min-h-[76px] flex-col justify-center rounded-2xl border border-line bg-brand-soft/40 px-5 py-4 text-left transition-colors hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <span className="text-sm font-bold text-black dark:text-white">Créer mon CV</span>
            <span className="mt-0.5 text-[11px] text-black/50 dark:text-slate-400">
              Générateur gratuit, sans compte
            </span>
          </Link>
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-white p-6 dark:border-slate-800 dark:bg-slate-950 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-black dark:text-white">Complétion de votre profil</h3>
            <p className="mt-0.5 text-[11px] text-black/50 dark:text-slate-400">
              Les sections facultatives renforcent vos candidatures.
            </p>
          </div>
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
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${completion.percent}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {completion.items.map((item) => (
            <span
              key={item.key}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                item.done
                  ? 'bg-brand/10 text-brand dark:text-brand-accent'
                  : 'bg-brand-soft text-black dark:bg-slate-800 dark:text-white',
              )}
            >
              <span aria-hidden="true">{item.done ? '✓' : '○'}</span>
              {item.label}
            </span>
          ))}
        </div>
        {completion.missingLabels.length > 0 ? (
          <p className="mt-3 text-[11px] text-black/60 dark:text-slate-400">
            À compléter : {completion.missingLabels.slice(0, 6).join(', ')}
            {completion.missingLabels.length > 6 ? '…' : ''}
          </p>
        ) : (
          <p className="mt-3 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
            Votre profil est complet. Vous pouvez postuler sereinement.
          </p>
        )}
        <Link
          href="/dashboard/candidate/profile"
          className="mt-4 inline-flex text-xs font-bold text-primary hover:underline dark:text-brand-accent"
        >
          Compléter mon profil →
        </Link>
      </div>

      <div className="rounded-3xl border border-line bg-brand-soft/40 p-5 text-[11px] leading-relaxed text-black/60 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
        <strong className="text-black dark:text-white">Confidentialité :</strong> votre CV
        n’est jamais publié. Les recruteurs n’y accèdent que si vous joignez votre CV à une
        candidature. Vous pouvez le supprimer à tout moment.
      </div>
    </div>
  );
}
