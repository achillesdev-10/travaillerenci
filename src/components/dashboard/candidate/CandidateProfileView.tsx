'use client';

import { useState } from 'react';
import AvatarUpload from '@/components/dashboard/AvatarUpload';
import ProfileSection from '@/components/dashboard/ProfileSection';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';

/**
 * Page profil candidat : photo (facultative) + formulaire détaillé
 * (identité professionnelle, expériences, formations, certifications, langues).
 */
export default function CandidateProfileView() {
  const user = useDashboardUser();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null);
  const displayName = user?.name || user?.email.split('@')[0] || '';

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <AvatarUpload
            avatarUrl={avatarUrl}
            name={displayName}
            onChange={setAvatarUrl}
          />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-black dark:text-white">Photo de profil</h2>
            <p className="mt-1 max-w-md text-xs text-black/60 dark:text-slate-400">
              Facultative. JPG, PNG ou WebP · 5 Mo maximum. Une photo professionnelle
              inspire confiance, mais elle n’est jamais obligatoire.
            </p>
            <p className="mt-2 truncate text-[11px] text-black/50 dark:text-slate-500">
              Compte : {user?.email}
            </p>
          </div>
        </div>
      </section>

      <ProfileSection />
    </div>
  );
}
