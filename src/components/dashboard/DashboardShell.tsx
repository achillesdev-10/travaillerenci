'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { logoutCurrentUser, type StoredUser } from '@/lib/clientAuth';

type DashboardRole = 'candidate' | 'company';

const DashboardUserContext = createContext<StoredUser | null>(null);

export function useDashboardUser(): StoredUser | null {
  return useContext(DashboardUserContext);
}

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

function Icon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const common = {
    className,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="m3 10 9-7 9 7" />
          <path d="M5 9.5V21h14V9.5" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      );
    case 'file':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      );
    case 'send':
      return (
        <svg {...common}>
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        </svg>
      );
    case 'bookmark':
      return (
        <svg {...common}>
          <path d="M19 21 12 16l-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...common}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
      );
    case 'inbox':
      return (
        <svg {...common}>
          <path d="M22 12h-6l-2 3h-4l-2-3H2" />
          <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.12.6.65 1 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
        </svg>
      );
    case 'building':
      return (
        <svg {...common}>
          <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
          <path d="M16 9h2a2 2 0 0 1 2 2v10" />
          <path d="M8 7h4M8 11h4M8 15h4M8 19h4" />
          <path d="M2 21h20" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg {...common}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          <path d="M2 13h20" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
  }
}

const CANDIDATE_NAV: NavItem[] = [
  { href: '/dashboard/candidate', label: "Vue d'ensemble", icon: <Icon name="home" /> },
  { href: '/dashboard/candidate/profile', label: 'Mon profil', icon: <Icon name="user" /> },
  { href: '/dashboard/candidate/cv', label: 'Mon CV', icon: <Icon name="file" /> },
  { href: '/dashboard/candidate/applications', label: 'Candidatures', icon: <Icon name="send" /> },
  { href: '/dashboard/candidate/saved', label: 'Sauvegardes', icon: <Icon name="bookmark" /> },
  { href: '/dashboard/candidate/alerts', label: 'Alertes', icon: <Icon name="bell" /> },
  { href: '/dashboard/candidate/notifications', label: 'Notifications', icon: <Icon name="inbox" /> },
  { href: '/dashboard/candidate/settings', label: 'Paramètres', icon: <Icon name="settings" /> },
];

const COMPANY_NAV: NavItem[] = [
  { href: '/dashboard/company', label: "Vue d'ensemble", icon: <Icon name="home" /> },
  { href: '/dashboard/company/profile', label: 'Profil entreprise', icon: <Icon name="building" /> },
  { href: '/dashboard/company/jobs', label: 'Mes offres', icon: <Icon name="briefcase" /> },
  { href: '/dashboard/company/jobs/new', label: 'Nouvelle offre', icon: <Icon name="plus" /> },
  { href: '/dashboard/company/applications', label: 'Candidatures', icon: <Icon name="inbox" /> },
  { href: '/dashboard/company/settings', label: 'Paramètres', icon: <Icon name="settings" /> },
];

const ROLE_CONFIG: Record<
  DashboardRole,
  { label: string; title: string; description: string; nav: NavItem[] }
> = {
  candidate: {
    label: 'Espace candidat',
    title: 'Mon espace candidat',
    description: 'Profil, CV et suivi de vos candidatures au même endroit.',
    nav: CANDIDATE_NAV,
  },
  company: {
    label: 'Espace entreprise',
    title: 'Mon espace entreprise',
    description: 'Votre vitrine, vos offres et les candidatures reçues.',
    nav: COMPANY_NAV,
  },
};

function initials(name: string, email: string): string {
  const source = (name || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-56 rounded-xl bg-line dark:bg-slate-800" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-line dark:bg-slate-800" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl bg-line dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-64 rounded-3xl bg-line dark:bg-slate-800" />
      </div>
    </div>
  );
}

interface DashboardShellProps {
  role: DashboardRole;
  user: StoredUser;
  children: ReactNode;
}

/**
 * Coquille commune des tableaux de bord : sidebar desktop, navigation mobile,
 * carte utilisateur et déconnexion. Le contexte expose l'utilisateur aux pages
 * enfants sans refaire d'appel réseau.
 */
export default function DashboardShell({ role, user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const config = ROLE_CONFIG[role];
  const avatar = user.avatar_url ?? null;
  const displayName = user.name || user.email.split('@')[0];

  async function handleLogout() {
    setLoggingOut(true);
    await logoutCurrentUser();
    router.push('/');
    router.refresh();
  }

  return (
    <DashboardUserContext.Provider value={user}>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-8">
          {/* Sidebar desktop */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <div className="rounded-3xl border border-line bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center gap-3">
                  {avatar ? (
                    <Image
                      src={avatar}
                      alt=""
                      width={44}
                      height={44}
                      className="h-11 w-11 rounded-full object-cover ring-2 ring-primary/20"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary dark:text-brand-accent">
                      {initials(user.name, user.email)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-black dark:text-white">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-black/50 dark:text-slate-400">
                      {user.email}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary dark:text-brand-accent">
                    {config.label}
                  </span>
                  {user.email_verified === false ? (
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                      Email à vérifier
                    </span>
                  ) : null}
                </div>
              </div>

              <nav
                aria-label={`Navigation ${config.label}`}
                className="rounded-3xl border border-line bg-white p-2 dark:border-slate-800 dark:bg-slate-950"
              >
                <ul className="space-y-0.5">
                  {config.nav.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors',
                            active
                              ? 'bg-primary/10 text-primary dark:text-brand-accent'
                              : 'text-black/70 hover:bg-surface hover:text-black dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white',
                          )}
                        >
                          <span className={active ? 'text-primary dark:text-brand-accent' : 'text-black/40 dark:text-slate-500'}>
                            {item.icon}
                          </span>
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="rounded-3xl border border-line bg-white p-2 dark:border-slate-800 dark:bg-slate-950">
                <Link
                  href="/"
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-black/70 transition-colors hover:bg-surface hover:text-black dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                >
                  <svg className="h-5 w-5 text-black/40 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m3 10 9-7 9 7" />
                    <path d="M5 9.5V21h14V9.5" />
                  </svg>
                  Retour au site
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-300"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <path d="m16 17 5-5-5-5" />
                    <path d="M21 12H9" />
                  </svg>
                  {loggingOut ? 'Déconnexion…' : 'Déconnexion'}
                </button>
              </div>
            </div>
          </aside>

          {/* Contenu */}
          <div className="min-w-0">
            <div className="mb-5 lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary dark:text-brand-accent">
                    {config.label}
                  </p>
                  <h1 className="truncate text-xl font-bold font-[var(--font-display)] text-black dark:text-white">
                    {displayName}
                  </h1>
                </div>
                {avatar ? (
                  <Image
                    src={avatar}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-primary/20"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary dark:text-brand-accent">
                    {initials(user.name, user.email)}
                  </span>
                )}
              </div>

              <nav
                aria-label={`Navigation ${config.label}`}
                className="-mx-4 mt-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <ul className="flex w-max gap-1.5">
                  {config.nav.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold transition-colors',
                            active
                              ? 'border-primary bg-primary/10 text-primary dark:border-brand-accent dark:text-brand-accent'
                              : 'border-line bg-white text-black/70 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300',
                          )}
                        >
                          <span className="[&>svg]:h-4 [&>svg]:w-4">{item.icon}</span>
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            <div className="mb-5 hidden lg:block">
              <h1 className="text-2xl font-bold font-[var(--font-display)] text-black dark:text-white">
                {config.title}
              </h1>
              <p className="mt-1 text-sm text-black/60 dark:text-slate-400">{config.description}</p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </DashboardUserContext.Provider>
  );
}
