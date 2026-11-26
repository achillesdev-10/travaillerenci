import type { Metadata } from 'next';
import CandidateOverview from '@/components/dashboard/candidate/CandidateOverview';

export const metadata: Metadata = {
  title: 'Tableau de bord candidat',
  description: 'Profil, CV et suivi de vos candidatures.',
};

interface CandidateDashboardPageProps {
  searchParams: Promise<{ welcome?: string }>;
}

export default async function CandidateDashboardPage({
  searchParams,
}: CandidateDashboardPageProps) {
  const params = await searchParams;
  return <CandidateOverview welcome={params.welcome === '1'} />;
}
