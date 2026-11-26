import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/userSession';
import { CompanyProfileService } from '@/services/companyProfileService';

export const runtime = 'nodejs';

/**
 * GET /api/company/profile — profil public de l'entreprise connectée.
 * `available: false` signale que la migration 0041 n'est pas appliquée.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'company') {
    return NextResponse.json({ error: 'Réservé aux entreprises.' }, { status: 403 });
  }

  const available = await CompanyProfileService.isAvailable();
  if (!available) {
    return NextResponse.json({ profile: null, available: false });
  }

  const profile = await CompanyProfileService.get(user.id);
  return NextResponse.json({ profile, available: true });
}

/**
 * PUT /api/company/profile — met à jour la vitrine entreprise (patch partiel).
 * Le nom de l'entreprise (users.name) n'est pas modifiable ici.
 */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'company') {
    return NextResponse.json({ error: 'Réservé aux entreprises.' }, { status: 403 });
  }

  const available = await CompanyProfileService.isAvailable();
  if (!available) {
    return NextResponse.json(
      {
        error:
          "Le profil entreprise n'est pas encore activé sur ce serveur. Contactez l'administrateur.",
      },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  const profile = await CompanyProfileService.upsert(user.id, {
    description: typeof body.description === 'string' ? body.description : undefined,
    website_url: typeof body.website_url === 'string' ? body.website_url : undefined,
    industry: typeof body.industry === 'string' ? body.industry : undefined,
    company_size: typeof body.company_size === 'string' ? body.company_size : undefined,
    location: typeof body.location === 'string' ? body.location : undefined,
    phone: typeof body.phone === 'string' ? body.phone : undefined,
    linkedin_url: typeof body.linkedin_url === 'string' ? body.linkedin_url : undefined,
  });

  if (!profile) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le profil entreprise pour le moment." },
      { status: 500 },
    );
  }

  return NextResponse.json({ profile, available: true });
}
