'use client';

import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx'];

interface CVImportCardProps {
  onUploaded?: (profile: unknown) => void;
  compact?: boolean;
  className?: string;
}

function extensionOf(name: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  return match?.[1]?.toLowerCase() ?? null;
}

/**
 * Import d'un CV PDF/DOC/DOCX vers le bucket privé. La validation client est
 * doublée côté serveur (taille, extension, rôle, session).
 */
export default function CVImportCard({ onUploaded, compact = false, className }: CVImportCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function upload(file: File) {
    setError(null);
    setSuccess(false);

    const ext = extensionOf(file.name);
    if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Format non supporté. Utilisez un PDF, DOC ou DOCX.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_SIZE) {
      setError('Fichier trop lourd (5 Mo maximum).');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/cv/upload', {
        method: 'POST',
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string; profile?: unknown }
        | null;

      if (!response.ok) {
        setError(data?.error || "Impossible d'importer le CV pour le moment.");
        return;
      }

      setSuccess(true);
      onUploaded?.(data?.profile);
    } catch {
      setError('Serveur injoignable. Réessayez.');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />

      <button
        type="button"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void upload(file);
        }}
        className={cn(
          'w-full rounded-2xl border-2 border-dashed p-5 text-left transition-colors disabled:opacity-60',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-line bg-white hover:border-primary/40 dark:border-slate-700 dark:bg-slate-950',
          compact && 'p-4',
        )}
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-brand-accent">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-black dark:text-white">
              {loading ? 'Import en cours…' : 'Importer mon CV'}
            </span>
            <span className="mt-0.5 block text-[11px] text-black/50 dark:text-slate-400">
              PDF, DOC ou DOCX · 5 Mo maximum · stockage privé
            </span>
          </span>
        </span>
      </button>

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {success ? (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          CV importé. Il est accessible uniquement via un lien signé temporaire.
        </p>
      ) : null}
    </div>
  );
}
