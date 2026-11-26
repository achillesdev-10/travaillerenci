'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AvatarUpload from '@/components/dashboard/AvatarUpload';
import EmailVerificationBanner from '@/components/dashboard/EmailVerificationBanner';
import SetPasswordForm from '@/components/auth/SetPasswordForm';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';
import { logoutCurrentUser } from '@/lib/clientAuth';

interface AccountSettingsProps {
  role: 'candidate' | 'company';
}

const ROLE_LABELS: Record<AccountSettingsProps['role'], string> = {
  candidate: 'Candidat',
  company: 'Entreprise',
};

/**
 * Paramètres de compte communs : photo, identité (lecture seule), mot de passe,
 * vérification email et déconnexion.
 */
export default function AccountSettings({ role }: AccountSettingsProps) {
  const user = useDashboardUser();
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null);
  const [loggingOut, setLoggingOut] = useState(false);
  const displayName = user?.name || user?.email.split('@')[0] || '';

  async function handleLogout() {
    setLoggingOut(true);
    await logoutCurrentUser();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <EmailVerificationBanner emailVerified={user?.email_verified} />

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <AvatarUpload avatarUrl={avatarUrl} name={displayName} onChange={setAvatarUrl} />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-black dark:text-white">Photo de profil</h2>
            <p className="mt-1 text-xs text-black/60 dark:text-slate-400">
              Facultative. JPG, PNG ou WebP · 5 Mo maximum.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <h2 className="text-sm font-bold text-black dark:text-white">Informations du compte</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
              {role === 'company' ? "Nom de l'entreprise" : 'Nom complet'}
            </dt>
            <dd className="mt-1 truncate text-sm font-semibold text-black dark:text-white">
              {user?.name || '—'}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
              Email
            </dt>
            <dd className="mt-1 truncate text-sm font-semibold text-black dark:text-white">
              {user?.email || '—'}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
              Type de compte
            </dt>
            <dd className="mt-1 text-sm font-semibold text-black dark:text-white">
              {ROLE_LABELS[role]}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
              Email vérifié
            </dt>
            <dd className="mt-1 text-sm font-semibold text-black dark:text-white">
              {user?.email_verified === false ? 'À confirmer' : 'Oui'}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] text-black/50 dark:text-slate-500">
          {role === 'company'
            ? "Le nom de l'entreprise est utilisé sur vos offres publiées. Pour le modifier, contactez-nous."
            : 'Pour modifier votre nom ou votre email, contactez-nous depuis la page de contact.'}
        </p>
      </section>

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <h2 className="text-sm font-bold text-black dark:text-white">Mot de passe</h2>
        <p className="mt-1 text-xs text-black/60 dark:text-slate-400">
          {user?.needs_password_reset
            ? 'Votre compte n’a pas encore de mot de passe. Définissez-en un pour vous connecter sans passer par un lien email.'
            : 'Choisissez un nouveau mot de passe. Vous resterez connecté sur cet appareil.'}
        </p>
        <div className="mt-4 max-w-md">
          <SetPasswordForm />
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <h2 className="text-sm font-bold text-black dark:text-white">Session</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
          >
            {loggingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-white px-4 text-xs font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:text-brand-accent"
          >
            Retour au site
          </Link>
        </div>
        <p className="mt-3 text-[11px] text-black/50 dark:text-slate-500">
          Consultez nos{' '}
          <Link href="/confidentialite" className="font-semibold text-primary hover:underline dark:text-brand-accent">
            règles de confidentialité
          </Link>{' '}
          et nos{' '}
          <Link href="/conditions" className="font-semibold text-primary hover:underline dark:text-brand-accent">
            conditions d’utilisation
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
