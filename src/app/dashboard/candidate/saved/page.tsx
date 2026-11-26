import type { Metadata } from 'next';
import SavedItemsSection from '@/components/dashboard/SavedItemsSection';

export const metadata: Metadata = {
  title: 'Mes sauvegardes',
};

export default function CandidateSavedPage() {
  return <SavedItemsSection />;
}
