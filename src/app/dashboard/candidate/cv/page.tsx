import type { Metadata } from 'next';
import CVManager from '@/components/dashboard/CVManager';

export const metadata: Metadata = {
  title: 'Mon CV',
};

export default function CandidateCvPage() {
  return <CVManager />;
}
