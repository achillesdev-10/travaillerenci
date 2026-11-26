'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { fetchCurrentUser, type StoredUser } from '@/lib/clientAuth';
import DashboardShell, { DashboardLoading } from './DashboardShell';

interface DashboardGuardProps {
  role: 'candidate' | 'company';
  children: ReactNode;
}

/**
 * Garde cliente des espaces authentifiés : vérifie la session réelle et le
 * rôle avant d'afficher la coquille du dashboard. Le proxy serveur reste la
 * première barrière ; cette garde évite les fuites d'UI entre rôles.
 */
export default function DashboardGuard({ role, children }: DashboardGuardProps) {
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchCurrentUser()
      .then((current) => {
        if (cancelled) return;

        if (!current) {
          router.replace(`/login?next=/dashboard/${role}`);
          return;
        }

        if (current.role === 'admin') {
          router.replace('/cz7tk');
          return;
        }

        if (current.role !== role) {
          router.replace(
            current.role === 'company' ? '/dashboard/company' : '/dashboard/candidate',
          );
          return;
        }

        setUser(current);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) router.replace(`/login?next=/dashboard/${role}`);
      });

    return () => {
      cancelled = true;
    };
  }, [role, router]);

  if (!ready || !user) return <DashboardLoading />;

  return (
    <DashboardShell role={role} user={user}>
      {children}
    </DashboardShell>
  );
}
