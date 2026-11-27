'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import AvatarUpload from '@/components/dashboard/AvatarUpload';
import ProfileSection from '@/components/dashboard/ProfileSection';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';
import { formatDateShort } from '@/lib/utils';

interface ProfileExperience {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
}

interface ProfileEducation {
  id: string;
  degree: string;
  school: string;
  year: string;
}

interface CandidateProfile {
  city: string | null;
  diploma: string | null;
  sectors: string[];
  phone: string | null;
  job_title: string | null;
  experience_level: string | null;
  skills: string[];
  contract_types: string[];
  bio: string | null;
  resume_url: string | null;
  resume_storage_path: string | null;
  resume_display_url?: string | null;
  experiences: ProfileExperience[];
  educations: ProfileEducation[];
  certifications: string[];
  languages: string[];
  updated_at?: string;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function experienceList(value: unknown): ProfileExperience[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw, index) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof item.id === 'string' ? item.id : `exp-${index}`,
      title: typeof item.title === 'string' ? item.title : '',
      company: typeof item.company === 'string' ? item.company : '',
      period: typeof item.period === 'string' ? item.period : '',
      description: typeof item.description === 'string' ? item.description : '',
    };
  });
}

function educationList(value: unknown): ProfileEducation[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw, index) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof item.id === 'string' ? item.id : `edu-${index}`,
      degree: typeof item.degree === 'string' ? item.degree : '',
      school: typeof item.school === 'string' ? item.school : '',
      year: typeof item.year === 'string' ? item.year : '',
    };
  });
}

function SectionCard({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[var(--font-display)] text-base font-bold text-black dark:text-white">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-xs text-black/60 dark:text-slate-400">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-2xl border border-line bg-brand-soft/30 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
      <dt className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold text-black dark:text-white">
        {value && value.trim() ? value : <span className="font-normal text-black/40 dark:text-slate-500">Non renseigné</span>}
      </dd>
    </div>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line px-4 py-4 text-xs text-black/50 dark:border-slate-700 dark:text-slate-400">
      {children}
    </p>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-black dark:bg-slate-800 dark:text-white">
      {children}
    </span>
  );
}

/**
 * Onglet « Mon profil » : synthèse lisible des informations réelles du compte
 * connecté (identité, parcours professionnel, CV), avec un mode édition
 * bascule vers le formulaire complet. Les données proviennent exclusivement de
 * /api/candidate/profile (session serveur) et du compte connecté.
 */
export default function CandidateProfileView() {
  const user = useDashboardUser();
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [cvMessage, setCvMessage] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const displayName = user?.name || user?.email.split('@')[0] || 'Candidat';
  const hasCv = Boolean(profile?.resume_storage_path || profile?.resume_url);

  // Chargement initial et rechargements (après sauvegarde ou import de CV).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/candidate/profile', { cache: 'no-store' });
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;
        if (data?.profile) {
          setProfile({
            city: data.profile.city || null,
            diploma: data.profile.diploma || null,
            sectors: stringList(data.profile.sectors),
            phone: data.profile.phone || null,
            job_title: data.profile.job_title || null,
            experience_level: data.profile.experience_level || null,
            skills: stringList(data.profile.skills),
            contract_types: stringList(data.profile.contract_types),
            bio: data.profile.bio || null,
            resume_url: data.profile.resume_url || null,
            resume_storage_path: data.profile.resume_storage_path || null,
            resume_display_url: data.profile.resume_display_url || null,
            experiences: experienceList(data.profile.experiences),
            educations: educationList(data.profile.educations),
            certifications: stringList(data.profile.certifications),
            languages: stringList(data.profile.languages),
            updated_at: typeof data.profile.updated_at === 'string' ? data.profile.updated_at : undefined,
          });
        }
      } catch {
        // Le résumé reste vide ; le formulaire d'édition gère ses propres erreurs.
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  async function uploadCv(file: File) {
    setCvError(null);
    setCvMessage(null);
    setUploadingCv(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/cv/upload', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCvError(data?.error || "Impossible d'importer le CV pour le moment.");
        return;
      }
      setCvMessage('Votre CV a bien été importé.');
      setReloadToken((value) => value + 1);
    } catch {
      setCvError('Serveur injoignable. Réessayez.');
    } finally {
      setUploadingCv(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  if (editing) {
    return (
      <div className="space-y-5">
        <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-[var(--font-display)] text-base font-bold text-black dark:text-white">
                Modifier mon profil
              </h2>
              <p className="mt-1 max-w-md text-xs text-black/60 dark:text-slate-400">
                Vos informations sont enregistrées sur votre compte et utilisées pour vos
                candidatures et recommandations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              ← Retour au profil
            </button>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-line pt-5 dark:border-slate-800">
            <AvatarUpload avatarUrl={avatarUrl} name={displayName} onChange={setAvatarUrl} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-black dark:text-white">Photo de profil</h3>
              <p className="mt-1 max-w-md text-xs text-black/60 dark:text-slate-400">
                Facultative. JPG, PNG ou WebP · 5 Mo maximum.
              </p>
              <p className="mt-2 truncate text-[11px] text-black/50 dark:text-slate-500">
                Compte : {user?.email}
              </p>
            </div>
          </div>
        </section>

        <ProfileSection
          onSaved={() => {
            setEditing(false);
            setReloadToken((value) => value + 1);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* En-tête : identité du compte connecté */}
      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={`Photo de ${displayName}`}
                className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-brand-soft dark:ring-slate-800 sm:h-20 sm:w-20"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-black text-primary sm:h-20 sm:w-20 sm:text-2xl"
              >
                {displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="truncate font-[var(--font-display)] text-lg font-extrabold text-black dark:text-white sm:text-xl">
                {displayName}
              </h1>
              {profile?.job_title ? (
                <p className="mt-0.5 truncate text-sm font-semibold text-primary">{profile.job_title}</p>
              ) : null}
              <p className="mt-1 truncate text-xs text-black/60 dark:text-slate-400">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-primary-dark"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            Modifier mon profil
          </button>
        </div>
      </section>

      {/* A. Informations personnelles */}
      <SectionCard
        title="Informations personnelles"
        description="Les coordonnées rattachées à votre compte candidat."
      >
        {!loaded ? (
          <p className="text-xs text-black/50 dark:text-slate-400">Chargement du profil…</p>
        ) : (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InfoRow label="Nom et prénoms" value={displayName} />
            <InfoRow label="Adresse e-mail" value={user?.email} />
            <InfoRow label="Numéro de téléphone" value={profile?.phone} />
            <InfoRow label="Ville ou commune de résidence" value={profile?.city} />
          </dl>
        )}
      </SectionCard>

      {/* B. Informations professionnelles */}
      <SectionCard
        title="Informations professionnelles"
        description="Votre parcours, vos compétences et vos critères de recherche."
      >
        {!loaded ? (
          <p className="text-xs text-black/50 dark:text-slate-400">Chargement du profil…</p>
        ) : (
          <div className="space-y-5">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoRow label="Titre professionnel" value={profile?.job_title} />
              <InfoRow label="Niveau d'expérience" value={profile?.experience_level} />
            </dl>

            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                Présentation professionnelle
              </h3>
              {profile?.bio ? (
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-black dark:text-white">
                  {profile.bio}
                </p>
              ) : (
                <div className="mt-1.5">
                  <EmptyLine>Aucune présentation renseignée pour le moment.</EmptyLine>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                Compétences
              </h3>
              {profile && profile.skills.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <Chip key={skill}>{skill}</Chip>
                  ))}
                </div>
              ) : (
                <div className="mt-1.5">
                  <EmptyLine>Ajoutez vos compétences pour enrichir votre candidature.</EmptyLine>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                Expériences
              </h3>
              {profile && profile.experiences.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {profile.experiences.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-line bg-brand-soft/30 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <p className="text-sm font-bold text-black dark:text-white">
                        {item.title || 'Expérience'}
                        {item.company ? <span className="font-semibold text-primary"> · {item.company}</span> : null}
                      </p>
                      {item.period ? (
                        <p className="mt-0.5 text-[11px] font-semibold text-black/50 dark:text-slate-400">
                          {item.period}
                        </p>
                      ) : null}
                      {item.description ? (
                        <p className="mt-1 text-xs leading-relaxed text-black/70 dark:text-slate-300">
                          {item.description}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-1.5">
                  <EmptyLine>Aucune expérience renseignée.</EmptyLine>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                Formations
              </h3>
              {profile && profile.educations.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {profile.educations.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-line bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <p className="text-sm font-bold text-black dark:text-white">
                        {item.degree || 'Formation'}
                      </p>
                      <p className="text-[11px] text-black/60 dark:text-slate-400">
                        {[item.school, item.year].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-1.5">
                  <EmptyLine>Aucune formation renseignée.</EmptyLine>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                  Certifications
                </h3>
                {profile && profile.certifications.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {profile.certifications.map((item) => (
                      <Chip key={item}>{item}</Chip>
                    ))}
                  </div>
                ) : (
                  <div className="mt-1.5">
                    <EmptyLine>Aucune certification.</EmptyLine>
                  </div>
                )}
              </div>
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                  Langues
                </h3>
                {profile && profile.languages.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {profile.languages.map((item) => (
                      <Chip key={item}>{item}</Chip>
                    ))}
                  </div>
                ) : (
                  <div className="mt-1.5">
                    <EmptyLine>Aucune langue renseignée.</EmptyLine>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {/* C. CV */}
      <SectionCard
        title="Mon CV"
        description="Votre CV actuellement enregistré sur votre compte."
        action={
          <Link
            href="/generateur-de-cv"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            Générateur de CV
          </Link>
        }
      >
        <div className="space-y-3">
          {hasCv ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-brand-soft/30 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6" />
                    <path d="M9 13h6M9 17h4" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-black dark:text-white">
                    {profile?.resume_storage_path ? 'CV importé' : 'Lien vers votre CV'}
                  </p>
                  <p className="text-[11px] text-black/60 dark:text-slate-400">
                    {profile?.updated_at
                      ? `Dernière mise à jour : ${formatDateShort(profile.updated_at)}`
                      : 'Date de mise à jour non disponible'}
                  </p>
                </div>
              </div>
              <a
                href={profile?.resume_display_url || profile?.resume_url || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-primary-dark"
              >
                Ouvrir mon CV
              </a>
            </div>
          ) : (
            <EmptyLine>
              Aucun CV enregistré. Importez un fichier PDF, DOC ou DOCX (5 Mo maximum), ou
              générez un CV professionnel en quelques minutes.
            </EmptyLine>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              id="profile-cv-upload"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadCv(file);
              }}
            />
            <label
              htmlFor="profile-cv-upload"
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white ${
                uploadingCv ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              {uploadingCv ? 'Import en cours…' : hasCv ? 'Remplacer mon CV' : 'Importer mon CV'}
            </label>
            <Link
              href="/candidature-spontanee"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-black transition-colors hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              Envoyer mon CV spontanément
            </Link>
          </div>

          {cvMessage ? (
            <p className="rounded-xl bg-brand/10 px-3 py-2 text-xs font-semibold text-brand dark:text-brand-accent">
              {cvMessage}
            </p>
          ) : null}
          {cvError ? (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {cvError}
            </p>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
