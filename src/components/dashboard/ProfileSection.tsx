'use client';

import { useEffect, useMemo, useState } from 'react';
import { JOB_LEVELS, JOB_TYPES, REGIONS_CI, SECTORS } from '@/lib/constants';
import { DIPLOMA_FILTERS } from '@/lib/examConstants';
import { cn } from '@/lib/utils';
import { fetchCurrentUser } from '@/lib/clientAuth';
import { computeProfileCompletion } from '@/lib/profileCompletion';
import TagInput from '@/components/dashboard/TagInput';
import {
  DEFAULT_PROFILE_VISIBILITY,
  PROFILE_VISIBILITY_LABELS,
  normalizeProfileVisibility,
  type ProfileVisibility,
} from '@/lib/profileVisibility';

interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
}

interface EducationItem {
  id: string;
  degree: string;
  school: string;
  year: string;
}

interface Profile {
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
  experiences: ExperienceItem[];
  educations: EducationItem[];
  certifications: string[];
  languages: string[];
  profile_visibility: ProfileVisibility;
}

const INITIAL: Profile = {
  city: null,
  diploma: null,
  sectors: [],
  phone: null,
  job_title: null,
  experience_level: null,
  skills: [],
  contract_types: [],
  bio: null,
  resume_url: null,
  resume_storage_path: null,
  experiences: [],
  educations: [],
  certifications: [],
  languages: [],
  profile_visibility: DEFAULT_PROFILE_VISIBILITY,
};

function newId(prefix: string): string {
  const uuid =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${uuid}`;
}

function toExperiences(value: unknown): ExperienceItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).map((raw, index) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof item.id === 'string' && item.id ? item.id : `exp-${index}`,
      title: typeof item.title === 'string' ? item.title : '',
      company: typeof item.company === 'string' ? item.company : '',
      period: typeof item.period === 'string' ? item.period : '',
      description: typeof item.description === 'string' ? item.description : '',
    };
  });
}

function toEducations(value: unknown): EducationItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).map((raw, index) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    return {
      id: typeof item.id === 'string' && item.id ? item.id : `edu-${index}`,
      degree: typeof item.degree === 'string' ? item.degree : '',
      school: typeof item.school === 'string' ? item.school : '',
      year: typeof item.year === 'string' ? item.year : '',
    };
  });
}

/**
 * Section « Mon profil » du dashboard candidat : identité professionnelle,
 * critères d'alertes et indicateur de complétion (master prompt §9).
 */
export default function ProfileSection({ onSaved }: { onSaved?: () => void } = {}) {
  const [profile, setProfile] = useState<Profile>(INITIAL);
  const [email, setEmail] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCurrentUser()
      .then((u) => {
        if (!cancelled) setEmail(u?.email ?? null);
      })
      .catch(() => {});

    fetch('/api/candidate/profile', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.profile) {
          setProfile({
            city: data.profile.city || null,
            diploma: data.profile.diploma || null,
            sectors: Array.isArray(data.profile.sectors) ? data.profile.sectors : [],
            phone: data.profile.phone || null,
            job_title: data.profile.job_title || null,
            experience_level: data.profile.experience_level || null,
            skills: Array.isArray(data.profile.skills) ? data.profile.skills : [],
            contract_types: Array.isArray(data.profile.contract_types) ? data.profile.contract_types : [],
            bio: data.profile.bio || null,
            resume_url: data.profile.resume_url || null,
            resume_storage_path: data.profile.resume_storage_path || null,
            experiences: toExperiences(data.profile.experiences),
            educations: toEducations(data.profile.educations),
            certifications: Array.isArray(data.profile.certifications)
              ? data.profile.certifications.filter((value: unknown): value is string => typeof value === 'string')
              : [],
            languages: Array.isArray(data.profile.languages)
              ? data.profile.languages.filter((value: unknown): value is string => typeof value === 'string')
              : [],
            profile_visibility: normalizeProfileVisibility(data.profile.profile_visibility),
          });
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const completion = useMemo(
    () =>
      computeProfileCompletion({
        email,
        city: profile.city,
        jobTitle: profile.job_title,
        sectors: profile.sectors,
        diploma: profile.diploma,
        experienceLevel: profile.experience_level,
        skills: profile.skills,
        contractTypes: profile.contract_types,
        phone: profile.phone,
        bio: profile.bio,
        resumeUrl: profile.resume_url,
        hasResumeFile: Boolean(profile.resume_storage_path),
        experiences: profile.experiences,
        educations: profile.educations,
        certifications: profile.certifications,
        languages: profile.languages,
      }, { extended: true }),
    [email, profile],
  );

  function toggleSector(slug: string) {
    setProfile((prev) => ({
      ...prev,
      sectors: prev.sectors.includes(slug)
        ? prev.sectors.filter((s) => s !== slug)
        : [...prev.sectors, slug],
    }));
  }

  function toggleContract(value: string) {
    setProfile((prev) => ({
      ...prev,
      contract_types: prev.contract_types.includes(value)
        ? prev.contract_types.filter((c) => c !== value)
        : [...prev.contract_types, value],
    }));
  }

  function addExperience() {
    setProfile((prev) => ({
      ...prev,
      experiences: [
        ...prev.experiences,
        { id: newId('exp'), title: '', company: '', period: '', description: '' },
      ].slice(0, 10),
    }));
  }

  function updateExperience(id: string, patch: Partial<ExperienceItem>) {
    setProfile((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function removeExperience(id: string) {
    setProfile((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((item) => item.id !== id),
    }));
  }

  function addEducation() {
    setProfile((prev) => ({
      ...prev,
      educations: [
        ...prev.educations,
        { id: newId('edu'), degree: '', school: '', year: '' },
      ].slice(0, 10),
    }));
  }

  function updateEducation(id: string, patch: Partial<EducationItem>) {
    setProfile((prev) => ({
      ...prev,
      educations: prev.educations.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function removeEducation(id: string) {
    setProfile((prev) => ({
      ...prev,
      educations: prev.educations.filter((item) => item.id !== id),
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/candidate/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: profile.city || null,
          diploma: profile.diploma || null,
          sectors: profile.sectors,
          phone: profile.phone || null,
          job_title: profile.job_title || null,
          experience_level: profile.experience_level || null,
          skills: profile.skills,
          contract_types: profile.contract_types,
          bio: profile.bio || null,
          resume_url: profile.resume_url || null,
          experiences: profile.experiences,
          educations: profile.educations,
          certifications: profile.certifications,
          languages: profile.languages,
          profile_visibility: profile.profile_visibility,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'Erreur lors de la sauvegarde.');
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
      onSaved?.();
    } catch {
      setError('Serveur injoignable. Réessayez.');
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-3xl border border-line dark:border-slate-800 bg-white dark:bg-slate-950 p-8 text-center text-sm text-black/50">
        Chargement du profil…
      </div>
    );
  }

  const inputClass =
    'w-full rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-black dark:text-white focus:outline-none focus:border-primary';
  const labelClass =
    'block text-[10px] font-bold text-black dark:text-white uppercase tracking-widest mb-1.5 ml-1';

  return (
    <form
      onSubmit={save}
      className="rounded-3xl border border-line dark:border-slate-800 bg-white dark:bg-slate-950 p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold font-[var(--font-display)] text-black dark:text-white">
            Mon profil candidat
          </h2>
          <p className="text-xs text-black dark:text-white mt-1 max-w-md">
            Plus votre profil est complet, plus vos alertes et recommandations sont pertinentes.
          </p>
        </div>
        {saved ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand/10 text-brand dark:text-brand-accent px-3 py-1.5 text-xs font-bold shrink-0">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 12l2 2 4-4" />
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
            </svg>
            Enregistré
          </span>
        ) : null}
      </div>

      {saved ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3 text-sm font-semibold text-brand dark:text-brand-accent animate-fade-in-up"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-white">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          Vos informations ont bien été enregistrées.
        </div>
      ) : null}

      {/* Indicateur de complétion */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-brand-soft/50 dark:bg-slate-900/60 p-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-bold text-black dark:text-white">
            Profil complété à {completion.percent}%
          </span>
          <span className="text-[11px] text-black/50">
            {completion.done}/{completion.total}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={completion.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Complétion du profil"
          className="h-2 w-full overflow-hidden rounded-full bg-brand-soft dark:bg-slate-800"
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
          <p className="mt-2 text-[11px] text-black dark:text-white">
            Complétez votre profil pour améliorer vos recommandations.
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-600 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="profile-job-title">
            Métier recherché
          </label>
          <input
            id="profile-job-title"
            type="text"
            placeholder="Ex : Développeur web, Comptable…"
            value={profile.job_title || ''}
            onChange={(e) => setProfile({ ...profile, job_title: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-city">
            Ville
          </label>
          <select
            id="profile-city"
            value={profile.city || ''}
            onChange={(e) => setProfile({ ...profile, city: e.target.value || null })}
            className={inputClass}
          >
            <option value="">Toutes les villes</option>
            {REGIONS_CI.map((r) => (
              <option key={r.slug} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-experience">
            Niveau d&apos;expérience
          </label>
          <select
            id="profile-experience"
            value={profile.experience_level || ''}
            onChange={(e) => setProfile({ ...profile, experience_level: e.target.value || null })}
            className={inputClass}
          >
            <option value="">Sélectionner</option>
            {JOB_LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-diploma">
            Diplôme le plus élevé
          </label>
          <select
            id="profile-diploma"
            value={profile.diploma || ''}
            onChange={(e) => setProfile({ ...profile, diploma: e.target.value || null })}
            className={inputClass}
          >
            <option value="">Sélectionner un diplôme</option>
            {DIPLOMA_FILTERS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className={labelClass}>Domaines d&apos;intérêt</span>
        <div className="flex flex-wrap gap-1.5">
          {SECTORS.map((s) => (
            <button
              type="button"
              key={s.slug}
              onClick={() => toggleSector(s.slug)}
              aria-pressed={profile.sectors.includes(s.slug)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                profile.sectors.includes(s.slug)
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-line bg-white text-black hover:border-primary/40 dark:border-slate-700 dark:bg-slate-900 dark:text-white',
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className={labelClass}>Type de contrat recherché</span>
        <div className="flex flex-wrap gap-1.5">
          {JOB_TYPES.map((t) => (
            <button
              type="button"
              key={t.value}
              onClick={() => toggleContract(t.value)}
              aria-pressed={profile.contract_types.includes(t.value)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all',
                profile.contract_types.includes(t.value)
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-white text-black hover:border-accent/40 dark:border-slate-700 dark:bg-slate-900 dark:text-white',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <TagInput
        id="profile-skills"
        label="Compétences"
        values={profile.skills}
        onChange={(skills) => setProfile((prev) => ({ ...prev, skills }))}
        placeholder="Ex : Excel, React, comptabilité…"
        hint="Appuyez sur Entrée ou virgule pour ajouter une compétence."
      />

      <div>
        <label className={labelClass} htmlFor="profile-bio">
          Présentation professionnelle
        </label>
        <textarea
          id="profile-bio"
          rows={3}
          maxLength={600}
          placeholder="Quelques lignes sur votre parcours et ce que vous recherchez…"
          value={profile.bio || ''}
          onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
          className={inputClass}
        />
      </div>

      {/* Expériences professionnelles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className={labelClass}>Expériences professionnelles</span>
          <button
            type="button"
            onClick={addExperience}
            className="rounded-xl border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-black dark:text-white hover:border-primary/40 hover:text-primary transition-all"
          >
            + Ajouter
          </button>
        </div>
        {profile.experiences.length === 0 ? (
          <p className="text-[11px] text-black/50 dark:text-white ml-1">
            Facultatif. Ajoutez vos postes pour enrichir votre profil et vos candidatures.
          </p>
        ) : null}
        <div className="space-y-3">
          {profile.experiences.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-line dark:border-slate-800 bg-brand-soft/30 dark:bg-slate-900/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                  Expérience
                </span>
                <button
                  type="button"
                  onClick={() => removeExperience(item.id)}
                  className="text-[11px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-300"
                >
                  Retirer
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Intitulé du poste"
                  aria-label="Intitulé du poste"
                  value={item.title}
                  onChange={(event) => updateExperience(item.id, { title: event.target.value })}
                  className={inputClass}
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Entreprise"
                  aria-label="Entreprise"
                  value={item.company}
                  onChange={(event) => updateExperience(item.id, { company: event.target.value })}
                  className={inputClass}
                />
              </div>
              <input
                type="text"
                maxLength={60}
                placeholder="Période (ex : 2022 - 2024)"
                aria-label="Période de l'expérience"
                value={item.period}
                onChange={(event) => updateExperience(item.id, { period: event.target.value })}
                className={inputClass}
              />
              <textarea
                rows={2}
                maxLength={400}
                placeholder="Missions principales…"
                aria-label="Description de l'expérience"
                value={item.description}
                onChange={(event) => updateExperience(item.id, { description: event.target.value })}
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Formations */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className={labelClass}>Formations</span>
          <button
            type="button"
            onClick={addEducation}
            className="rounded-xl border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-black dark:text-white hover:border-primary/40 hover:text-primary transition-all"
          >
            + Ajouter
          </button>
        </div>
        {profile.educations.length === 0 ? (
          <p className="text-[11px] text-black/50 dark:text-white ml-1">
            Facultatif. Diplômes, écoles et années de formation.
          </p>
        ) : null}
        <div className="space-y-3">
          {profile.educations.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-line dark:border-slate-800 bg-brand-soft/30 dark:bg-slate-900/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
                  Formation
                </span>
                <button
                  type="button"
                  onClick={() => removeEducation(item.id)}
                  className="text-[11px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-300"
                >
                  Retirer
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Diplôme / formation"
                  aria-label="Diplôme ou formation"
                  value={item.degree}
                  onChange={(event) => updateEducation(item.id, { degree: event.target.value })}
                  className={inputClass}
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="École / université"
                  aria-label="École ou université"
                  value={item.school}
                  onChange={(event) => updateEducation(item.id, { school: event.target.value })}
                  className={inputClass}
                />
              </div>
              <input
                type="text"
                maxLength={20}
                placeholder="Année (ex : 2023)"
                aria-label="Année de formation"
                value={item.year}
                onChange={(event) => updateEducation(item.id, { year: event.target.value })}
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TagInput
          id="profile-certifications"
          label="Certifications"
          values={profile.certifications}
          onChange={(certifications) => setProfile((prev) => ({ ...prev, certifications }))}
          placeholder="Ex : TOEIC, Cisco CCNA…"
          tone="accent"
        />
        <TagInput
          id="profile-languages"
          label="Langues"
          values={profile.languages}
          onChange={(languages) => setProfile((prev) => ({ ...prev, languages }))}
          placeholder="Ex : Français (courant), Anglais (B2)…"
          tone="accent"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="profile-phone">
            Téléphone WhatsApp
          </label>
          <input
            id="profile-phone"
            type="tel"
            placeholder="2250700000000"
            value={profile.phone || ''}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            className={inputClass}
          />
          <p className="text-[11px] text-black/50 dark:text-white mt-1.5 ml-1">
            Format international. Nécessaire pour les alertes WhatsApp.
          </p>
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-resume">
            Lien vers votre CV (facultatif)
          </label>
          <input
            id="profile-resume"
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={profile.resume_url || ''}
            onChange={(e) => setProfile({ ...profile, resume_url: e.target.value })}
            className={inputClass}
          />
          <p className="text-[11px] text-black/50 dark:text-white mt-1.5 ml-1">
            Non exposé publiquement. Prêt pour la future CVthèque.
          </p>
        </div>
      </div>

      {/* Consentement de visibilité (§30 — CVthèque future) */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-brand-soft/50 dark:bg-slate-900/60 p-4">
        <span className={labelClass}>Visibilité de mon profil</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(Object.keys(PROFILE_VISIBILITY_LABELS) as ProfileVisibility[]).map((value) => {
            const active = profile.profile_visibility === value;
            return (
              <button
                type="button"
                key={value}
                onClick={() => setProfile((prev) => ({ ...prev, profile_visibility: value }))}
                aria-pressed={active}
                aria-label={PROFILE_VISIBILITY_LABELS[value]}
                className={cn(
                  'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-all',
                  active
                    ? 'border-primary bg-primary/10'
                    : 'border-line bg-white hover:border-primary/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-primary/40',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold',
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-line text-transparent dark:border-slate-600',
                  )}
                >
                  ✓
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block text-xs font-bold',
                      active
                        ? 'text-primary'
                        : 'text-black dark:text-white',
                    )}
                  >
                    {PROFILE_VISIBILITY_LABELS[value]}
                  </span>
                  <span className="block text-[11px] text-black dark:text-white mt-0.5">
                    {value === 'private'
                      ? 'Par défaut. Aucun recruteur ne peut consulter votre profil.'
                      : 'Consentement explicite : votre profil sera consultable par les recruteurs de la future CVthèque.'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11px] text-black dark:text-white">
          Votre email, votre téléphone et votre lien de CV ne sont jamais publiés. Vous
          pouvez retirer ce consentement à tout moment en repassant en « Profil privé ».
        </p>
      </div>

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-primary hover:brightness-110 disabled:opacity-50 text-white px-6 py-3 text-xs font-bold shadow-lg shadow-primary/20 transition-all"
        >
          {saving ? 'Enregistrement…' : 'Enregistrer mon profil'}
        </button>
      </div>
    </form>
  );
}
