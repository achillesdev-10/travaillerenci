'use client';

import { useState, useRef, useEffect, useTransition, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { REGIONS_CI, JOB_TYPES } from '@/lib/constants';
import { cn, debounce } from '@/lib/utils';
import { trackEvent } from '@/lib/analyticsClient';

interface SearchBarProps {
  compact?: boolean;
  className?: string;
  initialKeyword?: string;
  initialLocation?: string;
  initialContract?: string;
  /** Query string actuelle de l'URL (pour préserver les autres params). */
  searchQuery?: string;
  /** Chemin de destination des recherches (défaut : page courante). La
   * page d'accueil passe '/jobs' pour rester statique/ISR — la recherche
   * canonique du site est /jobs?q=… (JSON-LD SearchAction). */
  targetPath?: string;
  /** Variante 2 lignes (mot-clé puis filtres + bouton), pour les zones étroites. */
  stacked?: boolean;
  onSearch?: (filters: { q: string; city: string; contract: string }) => void;
}

const CITY_OPTIONS = [
  { value: '', label: 'Toutes villes' },
  ...REGIONS_CI.map((r) => ({ value: r.name, label: r.name })),
];

const CONTRACT_OPTIONS = [
  { value: '', label: 'Tous contrats' },
  ...JOB_TYPES.map((t) => ({ value: t.value, label: t.label })),
];

/** Ancre de la liste de résultats sur /jobs et /stages. */
const RESULTS_ANCHOR = '#resultats';

function resultsDestination(url: string, targetPath: string, hasFilters: boolean) {
  if (!hasFilters) return url;
  if (targetPath !== '/jobs' && targetPath !== '/stages') return url;
  return `${url}${RESULTS_ANCHOR}`;
}

/**
 * Émet l'événement analytics `search` (§22) — libellé structuré
 * `motclé|ville|contrat`, jamais de donnée personnelle.
 */
function trackSearchOnce(
  lastRef: { current: string | null },
  q: string,
  c: string,
  ct: string,
) {
  const label = [q.trim(), c, ct].filter(Boolean).join('|');
  if (lastRef.current === label) return;
  lastRef.current = label;
  trackEvent('search', { label: label || undefined });
}

export default function SearchBar({
  compact = false,
  className,
  initialKeyword = '',
  initialLocation = '',
  initialContract = '',
  searchQuery = '',
  targetPath,
  stacked = false,
  onSearch,
}: SearchBarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [keyword, setKeyword] = useState(initialKeyword);
  const [location, setLocation] = useState(initialLocation);
  const [contract, setContract] = useState(initialContract);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const focusFromHash = () => {
      if (window.location.hash !== '#search-keyword') return;
      const input = document.getElementById('search-keyword');
      if (input instanceof HTMLInputElement) input.focus();
    };

    focusFromHash();
    window.addEventListener('hashchange', focusFromHash);
    return () => window.removeEventListener('hashchange', focusFromHash);
  }, []);

  // ── Latest-values ref for the debounced callback ───────────────────────
  // On stocke les valeurs "fraîches" dans un seul ref, mis à jour via
  // useEffect (jamais pendant le render). Le debounce ne lit le ref que
  // lorsqu'il se déclenche (setTimeout), donc hors render.
  // NB : useSearchParams est évité ici (il suspendrait le rendu SSR et
  // retarderait l'affichage de la barre, élément LCP). Les params courants
  // sont passés par le serveur via `searchQuery`.
  const latestRef = useRef({ searchQuery, pathname, compact, onSearch, targetPath });
  useEffect(() => {
    latestRef.current = { searchQuery, pathname, compact, onSearch, targetPath };
  });

  // ── Événement analytics `search` (§22) ──────────────────────────────────
  // Une recherche = une navigation vers une nouvelle combinaison de filtres.
  // On déduplique pour ne pas compter deux fois le submit après un debounce.
  const lastTrackedRef = useRef<string | null>(null);
  // ── Navigation debouncée pour les listes déroulantes ───────────────────
  // Le mot-clé est validé via le bouton/Entrée : une navigation SSR par
  // frappe générait trop de requêtes et de pages inutiles.
  const pushFilters = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      debounce((q: string, c: string, ct: string) => {
        const { searchQuery: sq, pathname: pn, compact: cp, onSearch: os, targetPath: tp } = latestRef.current;
        const params = new URLSearchParams(sq);
        if (q) params.set('q', q); else params.delete('q');
        if (c) params.set('city', c); else params.delete('city');
        if (ct) params.set('contract', ct); else params.delete('contract');
        params.delete('page');
        const target = tp || pn;
        const next = `${target}${params.toString() ? `?${params.toString()}` : ''}`;
        const hasFilters = params.toString().length > 0;
        const destination = cp ? next : resultsDestination(next, target, hasFilters);
        startTransition(() => router.push(destination, { scroll: cp ? false : true }));
        if (os) os({ q, city: c, contract: ct });
        trackSearchOnce(lastTrackedRef, q, c, ct);
      }, 350),
    [router, startTransition],
  );

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    // Annule la navigation debounced en attente pour éviter une double
    // navigation (le submit gère lui-même l'URL avec les valeurs actuelles).
    pushFilters.cancel();
    const params = new URLSearchParams(latestRef.current.searchQuery);
    if (keyword) params.set('q', keyword); else params.delete('q');
    if (location) params.set('city', location); else params.delete('city');
    if (contract) params.set('contract', contract); else params.delete('contract');
    params.delete('page');
    const target = targetPath || pathname;
    const next = `${target}${params.toString() ? `?${params.toString()}` : ''}`;
    const hasFilters = params.toString().length > 0;
    const destination = compact ? next : resultsDestination(next, target, hasFilters);
    startTransition(() => router.push(destination, { scroll: !compact }));
    if (onSearch) onSearch({ q: keyword, city: location, contract });
    trackSearchOnce(lastTrackedRef, keyword, location, contract);
  };

  return (
    <form
      onSubmit={submit}
      role="search"
      className={cn(
        'w-full bg-white border border-gray-100 rounded-2xl shadow-md shadow-black/5',
        compact ? 'p-3 sm:p-4' : 'p-4 sm:p-6',
        isPending && 'opacity-70 pointer-events-none',
        className
      )}
    >
      <div className={cn(
        'grid gap-3',
        stacked ? 'grid-cols-1 sm:grid-cols-3' : (compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12')
      )}>
        <div className={cn(
          'relative flex min-w-0 items-stretch',
          stacked ? 'sm:col-span-3' : (compact ? '' : 'md:col-span-5')
        )}>
          <label htmlFor="search-keyword" className="sr-only">Mot-clé (poste, compétence, entreprise)</label>
          <span className="flex items-center justify-center pl-3 sm:pl-4 text-black/50 pointer-events-none">
            <svg className="w-5 h-5 sm:w-[22px] sm:h-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            id="search-keyword"
            name="q"
            type="search"
            enterKeyHint="search"
            inputMode="search"
            placeholder={compact ? 'Poste, compétence…' : 'Ex: Développeur, Marketing, Data…'}
            autoComplete="off"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-2 pr-3 sm:pl-3 sm:pr-4 py-3 sm:py-3.5 rounded-xl bg-brand-soft/60 border border-transparent focus:bg-white focus:border-primary/40 focus:ring-2 focus:ring-primary/15 outline-none text-sm sm:text-base placeholder:text-black/40 transition-colors"
          />
        </div>

        <div className={cn(
          'grid min-w-0 grid-cols-2 gap-2 sm:gap-3',
          stacked ? 'sm:col-span-2' : (compact ? '' : 'md:col-span-4')
        )}>
          <div className="relative">
            <label htmlFor="search-city" className="sr-only">Ville / Localisation</label>
            <select
              id="search-city"
              name="city"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                pushFilters(keyword, e.target.value, contract);
              }}
              className="w-full appearance-none pl-9 sm:pl-11 pr-7 sm:pr-8 py-3 sm:py-3.5 rounded-xl bg-brand-soft/60 border border-transparent focus:bg-white focus:border-primary/40 focus:ring-2 focus:ring-primary/15 outline-none text-[13px] sm:text-sm text-black"
            >
              {CITY_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/50">
              <svg className="w-[18px] h-[18px] sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/50">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </div>

          <div className="relative">
            <label htmlFor="search-contract" className="sr-only">Type de contrat</label>
            <select
              id="search-contract"
              name="contract"
              value={contract}
              onChange={(e) => {
                setContract(e.target.value);
                pushFilters(keyword, location, e.target.value);
              }}
              className="w-full appearance-none pl-9 sm:pl-11 pr-7 sm:pr-8 py-3 sm:py-3.5 rounded-xl bg-brand-soft/60 border border-transparent focus:bg-white focus:border-primary/40 focus:ring-2 focus:ring-primary/15 outline-none text-[13px] sm:text-sm text-black"
            >
              {CONTRACT_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/50">
              <svg className="w-[18px] h-[18px] sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M8 3v4" />
                <path d="M16 3v4" />
                <path d="M3 11h18" />
              </svg>
            </span>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/50">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </div>
        </div>

        <div className={cn('min-w-0', stacked ? 'sm:col-span-1' : (compact ? '' : 'md:col-span-3'))}>
          <button
            type="submit"
            disabled={isPending}
            className="relative w-full inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-3 sm:py-3.5 rounded-xl bg-primary hover:bg-primary-dark active:bg-primary-dark/95 text-white font-semibold text-sm sm:text-base whitespace-nowrap shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 transition-all disabled:opacity-60"
          >
            {isPending ? (
              <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            ) : (
              <svg className="hidden h-5 w-5 lg:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            )}
            {isPending ? 'Recherche…' : (compact ? 'OK' : 'Rechercher')}
          </button>
        </div>
      </div>
    </form>
  );
}
