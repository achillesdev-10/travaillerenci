import type { Metadata } from 'next';
import CompanyProfileSection from '@/components/dashboard/company/CompanyProfileSection';

export const metadata: Metadata = {
  title: 'Profil entreprise',
};

export default function CompanyProfilePage() {
  return <CompanyProfileSection />;
}
