import type { Metadata } from 'next';
import CompanyOverview from '@/components/dashboard/company/CompanyOverview';

export const metadata: Metadata = {
  title: 'Tableau de bord entreprise',
  description: 'Votre vitrine, vos offres et vos canaux de candidature.',
};

export default function CompanyDashboardPage() {
  return <CompanyOverview />;
}
