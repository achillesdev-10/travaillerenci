import type { Metadata } from 'next';
import CandidaturesSection from '@/components/dashboard/CandidaturesSection';

export const metadata: Metadata = {
  title: 'Mes candidatures',
};

export default function CandidateApplicationsPage() {
  return <CandidaturesSection />;
}
