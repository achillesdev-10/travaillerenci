'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface TagInputProps {
  id: string;
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  maxItems?: number;
  tone?: 'primary' | 'accent';
}

/**
 * Champ de saisie de tags réutilisable (compétences, certifications, langues).
 * Ajout via Entrée / virgule / bouton, suppression par tag.
 */
export default function TagInput({
  id,
  label,
  values,
  onChange,
  placeholder,
  hint,
  maxLength = 60,
  maxItems = 30,
  tone = 'primary',
}: TagInputProps) {
  const [draft, setDraft] = useState('');

  function add() {
    const value = draft.trim().slice(0, maxLength);
    if (!value) return;
    onChange(
      values.some((item) => item.toLowerCase() === value.toLowerCase())
        ? values
        : [...values, value].slice(0, maxItems),
    );
    setDraft('');
  }

  function remove(value: string) {
    onChange(values.filter((item) => item !== value));
  }

  const inputClass =
    'w-full rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-black dark:text-white focus:outline-none focus:border-primary';
  const labelClass =
    'block text-[10px] font-bold text-black dark:text-white uppercase tracking-widest mb-1.5 ml-1';

  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          placeholder={placeholder}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              add();
            }
          }}
          className={inputClass}
        />
        <button
          type="button"
          onClick={add}
          className="shrink-0 rounded-2xl border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-xs font-bold text-black dark:text-white hover:border-primary/40 hover:text-primary transition-all"
        >
          Ajouter
        </button>
      </div>
      {values.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <span
              key={value}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                tone === 'accent'
                  ? 'bg-accent/10 text-accent'
                  : 'bg-primary/10 text-primary',
              )}
            >
              {value}
              <button
                type="button"
                onClick={() => remove(value)}
                aria-label={`Retirer ${value}`}
                className={cn(
                  'text-current/70 hover:text-current',
                  tone === 'accent' ? 'text-accent/70' : 'text-primary/70',
                )}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {hint ? (
        <p className="text-[11px] text-black/50 dark:text-white mt-1.5 ml-1">{hint}</p>
      ) : null}
    </div>
  );
}
