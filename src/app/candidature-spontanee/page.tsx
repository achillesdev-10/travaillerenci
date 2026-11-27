import type { Metadata } from 'next';
import Link from 'next/link';
import SpontaneousApplicationForm from '@/components/spontaneous/SpontaneousApplicationForm';
import { getSiteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Candidature spontanée',
  description:
    "Envoyez votre CV à l'équipe TravaillerEnCi même sans offre correspondante. Votre profil pourra être étudié pour de futures opportunités en Côte d'Ivoire.",
  alternates: {
    canonical: `${getSiteUrl()}/candidature-spontanee`,
  },
};

export default function SpontaneousApplicationPage() {
  return (
    <main className="min-h-screen bg-white py-8 transition-colors dark:bg-slate-950 sm:py-12">
      <div className="container mx-auto max-w-5xl px-4">
        <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-black dark:text-white">
          <Link href="/" className="hover:text-primary">Accueil</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="font-medium text-black/70 dark:text-gray-200">Candidature spontanée</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
          <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-950 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary dark:text-brand-accent">
              Faites-vous connaître
            </p>
            <h1 className="mt-2 font-[var(--font-display)] text-2xl font-extrabold leading-tight text-black dark:text-white sm:text-3xl">
              Pas encore trouvé votre emploi idéal ? Faites-vous connaître !
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-black/70 dark:text-slate-300">
              Toutes les opportunités ne sont pas toujours publiées. Envoyez-nous votre CV et
              présentez votre profil professionnel. Nous pourrons ainsi prendre connaissance de
              votre candidature et vous considérer pour de futures opportunités correspondant à
              votre profil.
            </p>

            <div className="mt-6 border-t border-line pt-6 dark:border-slate-800">
              <SpontaneousApplicationForm />
            </div>
          </section>

          <aside className="space-y-4 rounded-3xl border border-line bg-brand-soft/40 p-5 dark:border-slate-800 dark:bg-slate-900/60 sm:p-6">
            <h2 className="font-[var(--font-display)] text-base font-bold text-black dark:text-white">
              Comment ça se passe ?
            </h2>
            <ul className="space-y-3 text-sm text-black/75 dark:text-slate-300">
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-bold text-primary">1.</span>
                Vous renseignez votre profil et joignez votre CV (PDF, DOC ou DOCX).
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-bold text-primary">2.</span>
                Notre équipe reçoit directement votre candidature et l’examine.
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="font-bold text-primary">3.</span>
                Votre profil peut être considéré pour de futures opportunités.
              </li>
            </ul>
            <p className="border-t border-line pt-4 text-[11px] leading-relaxed text-black/60 dark:border-slate-800 dark:text-slate-400">
              Votre CV n’est pas conservé sur la plateforme : il est transmis directement à
              l’équipe, qui en assure la confidentialité. Cette démarche ne garantit pas un
              recrutement ni un entretien immédiat.
            </p>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:gap-2.5 transition-all"
            >
              Parcourir les offres
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
