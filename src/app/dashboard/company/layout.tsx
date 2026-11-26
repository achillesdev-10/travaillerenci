'use client';

import type { ReactNode } from 'react';
import DashboardGuard from '@/components/dashboard/DashboardGuard';

export default function CompanyDashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard role="company">{children}</DashboardGuard>;
}
