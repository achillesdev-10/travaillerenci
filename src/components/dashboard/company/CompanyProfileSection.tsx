'use client';

import { useEffect, useMemo, useState } from 'react';
import AvatarUpload from '@/components/dashboard/AvatarUpload';
import { useDashboardUser } from '@/components/dashboard/DashboardShell';
import { REGIONS_CI, SECTORS } from '@/lib/constants';
import { COMPANY_SIZES, COMPANY_SIZE_LABELS } from '@/lib/companyConstants';
import { computeCompanyProfileCompletion } from '@/lib/dashboardStats';
import { cn } from '@/lib/utils';

interface CompanyForm {
  description: string;
  website_url: string;
  industry: string;
  company_size: string;
  location: string;
  phone: string;
  linkedin_url: string;
}

const INITIAL: CompanyForm = {
  description: '',
  website_url: '',
  industry: '',
  company_size: '',
  location: '',
  phone: '',
  linkedin_url: '',
};

function fromApi(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Vitrine entreprise : logo, présentation, site, secteur, effectif, localisation
 * et coordonnées. Le nom (users.name) reste en lecture seule.
 */
export default function CompanyProfileSection() {
  const user = useDashboardUser();
  const [form, setForm] = useState<CompanyForm>(INITIAL);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null);
  const [available, setAvailable] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/company/profile', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        setAvailable(data?.available !== false);
        if (data?.profile) {
          setForm({
            description: fromApi(data.profile.description),
            website_url: fromApi(data.profile.website_url),
            industry: fromApi(data.profile.industry),
            company_size: fromApi(data.profile.company_size),
            location: fromApi(data.profile.location),
            phone: fromApi(data.profile.phone),
            linkedin_url: fromApi(data.profile.linkedin_url),
          });
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Impossible de charger le profil entreprise.');
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const completion = useMemo(
    () =>
      computeCompanyProfileCompletion({
        description: form.description,
        websiteUrl: form.website_url,
        industry: form.industry,
        companySize: form.company_size,
        location: form.location,
        phone: form.phone,
        hasLogo: Boolean(avatarUrl),
      }),
    [form, avatarUrl],
  );

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const response = await fetch('/api/company/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: form.description,
          website_url: form.website_url,
          industry: form.industry,
          company_size: form.company_size,
          location: form.location,
          phone: form.phone,
          linkedin_url: form.linkedin_url,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string; profile?: Record<string, unknown>; available?: boolean }
        | null;
      if (!response.ok) {
        setError(data?.error || "Impossible d'enregistrer le profil entreprise.");
        return;
      }
      if (data?.profile) {
        setForm({
          description: fromApi(data.profile.description),
          website_url: fromApi(data.profile.website_url),
          industry: fromApi(data.profile.industry),
          company_size: fromApi(data.profile.company_size),
          location: fromApi(data.profile.location),
          phone: fromApi(data.profile.phone),
          linkedin_url: fromApi(data.profile.linkedin_url),
        });
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 4000);
    } catch {
      setError('Serveur injoignable. Réessayez.');
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <div className="rounded-3xl border border-line bg-white p-8 text-center text-sm text-black/50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        Chargement du profil entreprise…
      </div>
    );
  }

  const inputClass =
    'w-full rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-black dark:text-white focus:outline-none focus:border-primary';
  const labelClass =
    'block text-[10px] font-bold text-black dark:text-white uppercase tracking-widest mb-1.5 ml-1';

  return (
    <div className="space-y-5">
      {!available ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-semibold text-amber-700 dark:text-amber-300">
          Le profil entreprise n’est pas encore activé sur ce serveur. Les champs restent
          visibles mais l’enregistrement est désactivé.
        </div>
      ) : null}

      <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <AvatarUpload
            avatarUrl={avatarUrl}
            name={user?.name || user?.email.split('@')[0] || ''}
            onChange={setAvatarUrl}
          />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-black dark:text-white">Logo de l’entreprise</h2>
            <p className="mt-1 max-w-md text-xs text-black/60 dark:text-slate-400">
              Facultatif. JPG, PNG ou WebP · 5 Mo maximum. Il apparaît dans votre espace.
            </p>
            <p className="mt-2 truncate text-[11px] text-black/50 dark:text-slate-500">
              {user?.name} · {user?.email}
            </p>
          </div>
        </div>
      </section>

      <form
        onSubmit={save}
        className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-[var(--font-display)] text-black dark:text-white">
              Vitrine entreprise
            </h2>
            <p className="mt-1 text-xs text-black/60 dark:text-slate-400">
              Ces informations aident les candidats à mieux comprendre votre entreprise.
            </p>
          </div>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
            {completion.percent}% complété
          </span>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-brand-soft/40 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
              Complétion de la vitrine
            </span>
            <span className="text-xs font-bold text-primary dark:text-brand-accent">
              {completion.done}/{completion.total}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={completion.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Complétion du profil entreprise"
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${completion.percent}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {completion.items.map((item) => (
              <span
                key={item.key}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                  item.done
                    ? 'bg-brand/10 text-brand dark:text-brand-accent'
                    : 'bg-white text-black dark:bg-slate-800 dark:text-white',
                )}
              >
                <span aria-hidden="true">{item.done ? '✓' : '○'}</span>
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        ) : null}

        {saved ? (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3 text-sm font-semibold text-brand dark:text-brand-accent"
          >
            Vitrine enregistrée.
          </div>
        ) : null}

        <div className="mt-5 grid gap-4">
          <div>
            <label className={labelClass} htmlFor="company-description">
              Présentation
            </label>
            <textarea
              id="company-description"
              rows={4}
              maxLength={2000}
              placeholder="Votre activité, vos valeurs, vos équipes…"
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="company-website">
                Site web
              </label>
              <input
                id="company-website"
                type="url"
                inputMode="url"
                placeholder="https://…"
                value={form.website_url}
                onChange={(event) => setForm((prev) => ({ ...prev, website_url: event.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-linkedin">
                Page LinkedIn
              </label>
              <input
                id="company-linkedin"
                type="url"
                inputMode="url"
                placeholder="https://www.linkedin.com/company/…"
                value={form.linkedin_url}
                onChange={(event) => setForm((prev) => ({ ...prev, linkedin_url: event.target.value }))}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="company-industry">
                Secteur
              </label>
              <input
                id="company-industry"
                type="text"
                list="company-industries"
                maxLength={120}
                placeholder="Ex : Banque & finance"
                value={form.industry}
                onChange={(event) => setForm((prev) => ({ ...prev, industry: event.target.value }))}
                className={inputClass}
              />
              <datalist id="company-industries">
                {SECTORS.map((sector) => (
                  <option key={sector.slug} value={sector.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className={labelClass} htmlFor="company-size">
                Effectif
              </label>
              <select
                id="company-size"
                value={form.company_size}
                onChange={(event) => setForm((prev) => ({ ...prev, company_size: event.target.value }))}
                className={inputClass}
              >
                <option value="">Sélectionner</option>
                {COMPANY_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {COMPANY_SIZE_LABELS[size]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="company-location">
                Localisation
              </label>
              <select
                id="company-location"
                value={form.location}
                onChange={(event) => setForm((prev) => ({ ...prev, location: event.target.value }))}
                className={inputClass}
              >
                <option value="">Sélectionner</option>
                {REGIONS_CI.map((region) => (
                  <option key={region.slug} value={region.name}>
                    {region.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="company-phone">
                Téléphone
              </label>
              <input
                id="company-phone"
                type="tel"
                maxLength={40}
                placeholder="+225 27 00 00 00 00"
                value={form.phone}
                onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-black/50 dark:text-slate-500">
            Le nom de l’entreprise n’est pas modifiable ici pour préserver vos offres publiées.
          </p>
          <button
            type="submit"
            disabled={saving || !available}
            className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-white shadow-lg shadow-primary/20 transition-all hover:brightness-110 disabled:opacity-50"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer la vitrine'}
          </button>
        </div>
      </form>
    </div>
  );
}
