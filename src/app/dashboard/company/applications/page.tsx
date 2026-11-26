import type { Metadata } from 'next';
import CompanyApplications from '@/components/dashboard/company/CompanyApplications';

export const metadata: Metadata = {
  title: 'Candidatures reçues',
};

export default function CompanyApplicationsPage() {
  return <CompanyApplications />;
}
