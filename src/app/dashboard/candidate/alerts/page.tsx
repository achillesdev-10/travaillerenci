import type { Metadata } from 'next';
import AlertsSection from '@/components/dashboard/AlertsSection';

export const metadata: Metadata = {
  title: 'Mes alertes',
};

export default function CandidateAlertsPage() {
  return <AlertsSection />;
}
