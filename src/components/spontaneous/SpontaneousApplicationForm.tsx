'use client';

import { useRef, useState } from 'react';
import { JOB_LEVELS, SECTORS } from '@/lib/constants';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx'];

const CONSENT_TEXT =
  "En envoyant votre candidature spontanée, vous acceptez que les informations et " +
  'documents transmis soient consultés par l’équipe de TravaillerEnCI dans le cadre de ' +
  "l’examen de votre profil. Cette démarche ne garantit pas un recrutement ni un entretien " +
  'immédiat. Votre candidature pourra être prise en considération pour de futures ' +
  'opportunités, dans le respect de vos autorisations et de notre politique de ' +
  'confidentialité.';

const SUCCESS_TEXT =
  'Votre candidature spontanée a bien été transmise à notre équipe. Merci pour votre confiance ! ' +
  'Votre profil pourra être examiné en fonction des opportunités disponibles. Cette démarche ne ' +
  'garantit pas un recrutement ni un entretien immédiat.';

type Status = 'idle' | 'sending' | 'success';

export default function SpontaneousApplicationForm() {
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const inputClass =
    'w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-black focus:border-primary focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white';
  const labelClass =
    'mb-1.5 ml-1 block text-[10px] font-bold uppercase tracking-widest text-black/60 dark:text-slate-300';

  if (status === 'success') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-3xl border border-brand/30 bg-brand/5 p-6 text-center sm:p-10 dark:border-brand/30 dark:bg-brand/10"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white">
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
        <h2 className="mt-4 font-[var(--font-display)] text-xl font-extrabold text-black dark:text-white">
          Candidature envoyée
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-black/70 dark:text-slate-300">
          {SUCCESS_TEXT}
        </p>
        {reference ? (
          <p className="mx-auto mt-4 max-w-xl rounded-xl bg-white/70 px-3 py-2 text-xs text-black/60 dark:bg-slate-900/70 dark:text-slate-300">
            Référence de suivi :{' '}
            <span className="select-all font-mono font-semibold text-black dark:text-white">
              {reference}
            </span>
          </p>
        ) : null}
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = event.currentTarget;
    const data = new FormData(form);
    const cv = data.get('cv');
    if (!(cv instanceof File) || cv.size === 0) {
      setError('Votre CV est obligatoire (PDF, DOC ou DOCX).');
      return;
    }
    const extension = cv.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError('Format non accepté. Utilisez un fichier PDF, DOC ou DOCX.');
      return;
    }
    if (cv.size > MAX_FILE_SIZE) {
      setError('Le CV doit faire moins de 5 Mo.');
      return;
    }
    if (!consent) {
      setError('Merci de cocher la case de consentement avant l’envoi.');
      return;
    }

    setStatus('sending');
    try {
      const res = await fetch('/api/spontaneous', { method: 'POST', body: data });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error || "L'envoi a échoué. Réessayez dans quelques instants.");
        setStatus('idle');
        return;
      }
      form.reset();
      setFileName(null);
      setConsent(false);
      setReference(typeof payload?.reference === 'string' ? payload.reference : null);
      setStatus('success');
    } catch {
      setError('Serveur injoignable. Vérifiez votre connexion et réessayez.');
      setStatus('idle');
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? (
        <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-600 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="sp-last-name">Nom *</label>
          <input id="sp-last-name" name="lastName" required maxLength={80} autoComplete="family-name" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-first-name">Prénoms *</label>
          <input id="sp-first-name" name="firstName" required maxLength={80} autoComplete="given-name" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-email">Adresse e-mail *</label>
          <input id="sp-email" name="email" type="email" required maxLength={160} autoComplete="email" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-phone">Numéro de téléphone *</label>
          <input id="sp-phone" name="phone" type="tel" required maxLength={40} autoComplete="tel" placeholder="+225 07 00 00 00 00" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-city">Ville de résidence *</label>
          <input id="sp-city" name="city" required maxLength={120} autoComplete="address-level2" placeholder="Abidjan" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-domain">Domaine professionnel recherché *</label>
          <select id="sp-domain" name="domain" required defaultValue="" className={inputClass}>
            <option value="" disabled>Sélectionner un domaine</option>
            {SECTORS.map((sector) => (
              <option key={sector.slug} value={sector.name}>{sector.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-role">Poste ou métier souhaité *</label>
          <input id="sp-role" name="desiredRole" required maxLength={120} placeholder="Ex : Développeur web" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="sp-level">Niveau d’expérience *</label>
          <select id="sp-level" name="experienceLevel" required defaultValue="" className={inputClass}>
            <option value="" disabled>Sélectionner</option>
            {JOB_LEVELS.map((level) => (
              <option key={level.value} value={level.value}>{level.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="sp-message">Message de présentation (facultatif)</label>
        <textarea id="sp-message" name="message" rows={4} maxLength={1500} placeholder="Quelques lignes sur votre parcours et vos attentes…" className={inputClass} />
      </div>

      <div>
        <label className={labelClass} htmlFor="sp-cv">Votre CV * (PDF, DOC ou DOCX — 5 Mo maximum)</label>
        <input
          id="sp-cv"
          name="cv"
          type="file"
          required
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(event) => {
            const file = event.target.files?.[0];
            setFileName(file ? file.name : null);
            setError(null);
          }}
          className="block w-full cursor-pointer rounded-2xl border border-dashed border-line bg-white px-4 py-3 text-sm text-black file:mr-3 file:rounded-xl file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        {fileName ? (
          <p className="mt-1.5 ml-1 text-[11px] text-black/60 dark:text-slate-400">Fichier sélectionné : {fileName}</p>
        ) : null}
      </div>

      {/* Piège anti-robot : masqué aux humains et aux lecteurs d'écran. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="sp-website">Site web</label>
        <input id="sp-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="rounded-2xl border border-line bg-brand-soft/40 p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            required
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-primary focus:ring-primary"
          />
          <span className="text-[12px] leading-relaxed text-black/75 dark:text-slate-300">{CONSENT_TEXT}</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={status === 'sending'}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/20 transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {status === 'sending' ? (
          'Envoi en cours…'
        ) : (
          <>
            Envoyer mon CV spontanément
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </>
        )}
      </button>
    </form>
  );
}
