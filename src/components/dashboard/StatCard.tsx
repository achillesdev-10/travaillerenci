import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export type StatTone = 'brand' | 'blue' | 'amber' | 'emerald' | 'rose' | 'slate';

const TONES: Record<StatTone, string> = {
  brand: 'bg-primary/10 text-primary dark:text-brand-accent',
  blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-300',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-300',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
  rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-300',
  slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: StatTone;
  href?: string;
  progress?: number;
}

/**
 * Carte d'indicateur du tableau de bord. Les valeurs proviennent toujours
 * d'API réelles : aucun chiffre n'est inventé côté UI.
 */
export default function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
  href,
  progress,
}: StatCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-widest text-black/50 dark:text-slate-400">
          {label}
        </span>
        {icon ? (
          <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-2 text-2xl font-bold font-[var(--font-display)] text-black dark:text-white">
        {value}
      </div>
      {typeof progress === 'number' ? (
        <div
          role="progressbar"
          aria-valuenow={Math.max(0, Math.min(100, Math.round(progress)))}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label} : ${Math.round(progress)}%`}
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      ) : null}
      {hint ? (
        <p className="mt-2 text-[11px] leading-relaxed text-black/60 dark:text-slate-400">{hint}</p>
      ) : null}
    </>
  );

  const className =
    'block rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-950 p-4 transition-all';

  if (href) {
    return (
      <Link href={href} className={cn(className, 'hover:border-primary/40 hover:shadow-sm')}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
