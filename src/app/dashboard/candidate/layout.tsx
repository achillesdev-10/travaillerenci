'use client';

import type { ReactNode } from 'react';
import DashboardGuard from '@/components/dashboard/DashboardGuard';

export default function CandidateDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="candidate">{children}</DashboardGuard>;
}
