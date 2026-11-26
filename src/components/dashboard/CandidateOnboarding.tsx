'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import CVImportCard from './CVImportCard';

const DISMISS_KEY = 'te_cv_onboarding_dismissed';

/** Le report est stocké côté navigateur uniquement (aucune collecte serveur). */
function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function subscribeNever(): () => void {
  return () => {};
}

interface CandidateOnboardingProps {
  hasCv: boolean;
  welcome?: boolean;
  onUploaded?: (profile: unknown) => void;
}

/**
 * Proposition d'ajout de CV après inscription (ou tant qu'aucun CV n'existe).
 * Trois issues : importer un fichier, créer un CV en ligne, ou plus tard.
 */
export default function CandidateOnboarding({
  hasCv,
  welcome = false,
  onUploaded,
}: CandidateOnboardingProps) {
  const [dismissedNow, setDismissedNow] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const storedDismissed = useSyncExternalStore(subscribeNever, readDismissed, () => false);
  const dismissed = dismissedNow || storedDismissed;

  function dismiss() {
    setDismissedNow(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // non bloquant
    }
  }

  if (hasCv || dismissed) return null;

  return (
    <section
      aria-labelledby="cv-onboarding-title"
      className="overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-brand-soft via-white to-brand-soft/40 p-6 dark:border-brand/30 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
            {welcome ? 'Bienvenue' : 'Prochaine étape'}
          </span>
          <h2
            id="cv-onboarding-title"
            className="mt-3 text-xl font-bold font-[var(--font-display)] text-black dark:text-white"
          >
            {welcome ? 'Ajoutez votre CV pour démarrer du bon pied' : 'Votre profil mérite un CV'}
          </h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-slate-400">
            Importez un fichier existant ou créez un CV en ligne. Vous pourrez le remplacer
            ou le supprimer à tout moment.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="rounded-xl px-3 py-1.5 text-[11px] font-bold text-black/50 transition-colors hover:bg-white hover:text-black dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          Plus tard
        </button>
      </div>

      {showImport ? (
        <div className="mt-5 max-w-2xl">
          <CVImportCard
            onUploaded={(profile) => {
              onUploaded?.(profile);
              setShowImport(false);
            }}
          />
          <button
            type="button"
            onClick={() => setShowImport(false)}
            className="mt-2 text-[11px] font-semibold text-black/50 hover:text-black dark:text-slate-400 dark:hover:text-white"
          >
            Annuler l’import
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="group rounded-2xl border border-line bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-brand-accent">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 16V4" />
                <path d="m7 9 5-5 5 5" />
                <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
            </span>
            <span className="mt-2 block text-sm font-bold text-black dark:text-white">
              Importer mon CV
            </span>
            <span className="mt-0.5 block text-[11px] text-black/50 dark:text-slate-400">
              PDF, DOC ou DOCX · 5 Mo max
            </span>
          </button>

          <Link
            href="/generateur-de-cv"
            className="group rounded-2xl border border-line bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </span>
            <span className="mt-2 block text-sm font-bold text-black dark:text-white">
              Créer mon CV
            </span>
            <span className="mt-0.5 block text-[11px] text-black/50 dark:text-slate-400">
              Générateur gratuit en ligne
            </span>
          </Link>

          <button
            type="button"
            onClick={dismiss}
            className="group rounded-2xl border border-line bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-500/10 text-slate-600 dark:text-slate-300">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
            <span className="mt-2 block text-sm font-bold text-black dark:text-white">
              Plus tard
            </span>
            <span className="mt-0.5 block text-[11px] text-black/50 dark:text-slate-400">
              Continuer sans CV pour l’instant
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
