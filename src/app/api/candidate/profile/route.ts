import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/userSession';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { CandidateProfileService } from '@/services/candidateProfileService';
import { recordEvent } from '@/services/analyticsService';
import { computeProfileCompletion } from '@/lib/profileCompletion';
import { PROFILE_COMPLETE_THRESHOLD } from '@/lib/analyticsEvents';

export const runtime = 'nodejs';

/**
 * GET /api/candidate/profile — profil du candidat connecté (ou { profile: null }).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'candidate') {
    return NextResponse.json({ error: 'Réservé aux candidats.' }, { status: 403 });
  }
  const profile = await CandidateProfileService.get(user.id);
  const withCv = await CandidateProfileService.withFreshResumeUrl(profile);
  return NextResponse.json({ profile: withCv });
}

/**
 * PUT /api/candidate/profile { city?, diploma?, sectors?, phone? }
 * Met à jour le mini-profil (champs optionnels, patch partiel).
 */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'candidate') {
    return NextResponse.json({ error: 'Réservé aux candidats.' }, { status: 403 });
  }

  const body = (await request.json()) as {
    city?: string;
    diploma?: string;
    sectors?: string[];
    phone?: string;
    job_title?: string;
    experience_level?: string;
    skills?: string[];
    contract_types?: string[];
    bio?: string;
    resume_url?: string;
    experiences?: Array<{
      id?: string;
      title?: string;
      company?: string;
      period?: string;
      description?: string;
    }>;
    educations?: Array<{
      id?: string;
      degree?: string;
      school?: string;
      year?: string;
    }>;
    certifications?: string[];
    languages?: string[];
    /** Consentement de visibilité : 'private' (défaut) | 'recruiters' (§30). */
    profile_visibility?: string;
  };

  const wantsExtendedSections =
    body.experiences !== undefined ||
    body.educations !== undefined ||
    body.certifications !== undefined ||
    body.languages !== undefined;

  if (wantsExtendedSections) {
    const supported = await CandidateProfileService.supportsExtendedSections();
    if (!supported) {
      return NextResponse.json(
        {
          error:
            "Les nouvelles sections du profil ne sont pas encore disponibles sur ce serveur. Contactez l'administrateur.",
        },
        { status: 503 },
      );
    }
  }

  // Les whitelists (secteurs, niveaux, contrats) sont appliquées dans
  // CandidateProfileService.upsert (source unique, commune avec l'inscription).
  const before = await CandidateProfileService.get(user.id);

  // Un lien externe saisi remplace le fichier importé : on supprime le fichier
  // privé et sa référence pour éviter deux CV concurrents et un fichier orphelin.
  const hasExternalLink =
    typeof body.resume_url === 'string' && body.resume_url.trim().length > 0;
  const dropStoredResume = hasExternalLink && Boolean(before?.resume_storage_path);
  if (dropStoredResume && before?.resume_storage_path && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.storage.from('candidate-cvs').remove([before.resume_storage_path]);
    }
  }

  const profile = await CandidateProfileService.upsert(user.id, {
    city: typeof body.city === 'string' ? body.city : undefined,
    diploma: typeof body.diploma === 'string' ? body.diploma : undefined,
    sectors: Array.isArray(body.sectors) ? body.sectors : undefined,
    phone: typeof body.phone === 'string' ? body.phone : undefined,
    job_title: typeof body.job_title === 'string' ? body.job_title : undefined,
    experience_level: typeof body.experience_level === 'string' ? body.experience_level : undefined,
    skills: Array.isArray(body.skills) ? body.skills : undefined,
    contract_types: Array.isArray(body.contract_types) ? body.contract_types : undefined,
    bio: typeof body.bio === 'string' ? body.bio : undefined,
    resume_url: typeof body.resume_url === 'string' ? body.resume_url : undefined,
    resume_storage_path: dropStoredResume ? null : undefined,
    experiences: Array.isArray(body.experiences)
      ? body.experiences.map((item) => ({
          id: typeof item.id === 'string' ? item.id : '',
          title: typeof item.title === 'string' ? item.title : '',
          company: typeof item.company === 'string' ? item.company : '',
          period: typeof item.period === 'string' ? item.period : '',
          description: typeof item.description === 'string' ? item.description : '',
        }))
      : undefined,
    educations: Array.isArray(body.educations)
      ? body.educations.map((item) => ({
          id: typeof item.id === 'string' ? item.id : '',
          degree: typeof item.degree === 'string' ? item.degree : '',
          school: typeof item.school === 'string' ? item.school : '',
          year: typeof item.year === 'string' ? item.year : '',
        }))
      : undefined,
    certifications: Array.isArray(body.certifications)
      ? body.certifications.filter((value): value is string => typeof value === 'string')
      : undefined,
    languages: Array.isArray(body.languages)
      ? body.languages.filter((value): value is string => typeof value === 'string')
      : undefined,
    profile_visibility:
      typeof body.profile_visibility === 'string' ? body.profile_visibility : undefined,
  });

  if (!profile) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le profil pour le moment." },
      { status: 500 },
    );
  }

  // ── Mesures (§22) ──────────────────────────────────────────────────────
  const completion = computeProfileCompletion({
    email: user.email,
    city: profile.city,
    jobTitle: profile.job_title,
    sectors: profile.sectors,
    diploma: profile.diploma,
    experienceLevel: profile.experience_level,
    skills: profile.skills,
    contractTypes: profile.contract_types,
    phone: profile.phone,
    bio: profile.bio,
    resumeUrl: profile.resume_url,
    hasResumeFile: Boolean(profile.resume_storage_path),
  });

  // Profil jugé exploitable (recommandations + alertes) — enregistré une seule fois.
  if (completion.percent >= PROFILE_COMPLETE_THRESHOLD) {
    await recordEvent({
      event: 'profile_complete',
      label: String(completion.percent),
      userId: user.id,
      path: '/dashboard/candidate',
    });
  }

  // Ajout d'un CV (lien) : le champ était vide, il ne l'est plus.
  if (!before?.resume_url && profile.resume_url) {
    await recordEvent({
      event: 'cv_upload',
      userId: user.id,
      path: '/dashboard/candidate',
    });
  }

  const withCv = await CandidateProfileService.withFreshResumeUrl(profile);
  return NextResponse.json({ profile: withCv });
}
