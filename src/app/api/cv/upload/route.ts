import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getCurrentUser } from '@/lib/userSession';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { CandidateProfileService } from '@/services/candidateProfileService';
import { recordEvent } from '@/services/analyticsService';

export const runtime = 'nodejs';

const BUCKET = 'candidate-cvs';
const MAX_SIZE = 5 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const ALLOWED_MIME = Object.values(MIME_BY_EXT);

function extensionOf(name: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  const ext = match?.[1]?.toLowerCase();
  return ext && ext in MIME_BY_EXT ? ext : null;
}

async function ensureBucket(supabase: SupabaseClient): Promise<void> {
  try {
    const { data: buckets, error } = await supabase.storage.listBuckets();
    if (error) return;
    if (buckets?.some((bucket) => bucket.name === BUCKET)) return;
    await supabase.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_SIZE,
      allowedMimeTypes: ALLOWED_MIME,
    });
  } catch {
    // Non bloquant : l'upload ci-dessous remontera une erreur explicite si le
    // bucket est réellement absent et que la création n'est pas autorisée.
  }
}

async function uploadToBucket(
  supabase: SupabaseClient,
  path: string,
  data: Buffer,
  contentType: string,
): Promise<string | null> {
  const first = await supabase.storage.from(BUCKET).upload(path, data, {
    contentType,
    upsert: false,
  });
  if (!first.error) return null;

  if (first.error.message.toLowerCase().includes('bucket')) {
    await ensureBucket(supabase);
    const second = await supabase.storage.from(BUCKET).upload(path, data, {
      contentType,
      upsert: false,
    });
    return second.error ? second.error.message : null;
  }

  return first.error.message;
}

/**
 * POST /api/cv/upload — import d'un CV PDF/DOC/DOCX (5 Mo max) dans un bucket
 * privé. Retourne une URL signée de 7 jours (calculée, jamais persistée),
 * jamais l'URL publique du fichier.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'candidate') {
    return NextResponse.json({ error: 'Réservé aux candidats.' }, { status: 403 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "L'import de fichier nécessite le stockage cloud. En local, ajoutez plutôt un lien vers votre CV depuis votre profil.",
      },
      { status: 501 },
    );
  }

  const supported = await CandidateProfileService.supportsCvStorage();
  if (!supported) {
    return NextResponse.json(
      {
        error:
          "Le stockage des CV n'est pas encore activé sur ce serveur. Contactez l'administrateur.",
      },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Aucun fichier reçu.' }, { status: 400 });
  }

  const ext = extensionOf(file.name);
  if (!ext) {
    return NextResponse.json(
      { error: 'Format non supporté. Utilisez un PDF, DOC ou DOCX.' },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: 'Fichier trop lourd (5 Mo maximum).' },
      { status: 400 },
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Stockage indisponible pour le moment." },
      { status: 503 },
    );
  }

  await ensureBucket(supabase);

  const unique = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `${user.id}/${Date.now()}-${unique}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const uploadError = await uploadToBucket(supabase, path, buffer, MIME_BY_EXT[ext]);

  if (uploadError) {
    console.error('cv.upload error:', uploadError);
    return NextResponse.json(
      { error: "Impossible d'importer le CV pour le moment." },
      { status: 500 },
    );
  }

  const previous = await CandidateProfileService.get(user.id);
  if (previous?.resume_storage_path && previous.resume_storage_path !== path) {
    await supabase.storage.from(BUCKET).remove([previous.resume_storage_path]);
  }

  // On ne persiste JAMAIS d'URL signée : `resume_url` reste le lien externe
  // éventuel du candidat, l'URL du fichier est régénérée à chaque lecture.
  const profile = await CandidateProfileService.upsert(user.id, {
    resume_storage_path: path,
  });

  if (!profile) {
    await supabase.storage.from(BUCKET).remove([path]);
    return NextResponse.json(
      { error: "Le CV a été reçu mais le profil n'a pas pu être mis à jour." },
      { status: 500 },
    );
  }

  await recordEvent({
    event: 'cv_upload',
    userId: user.id,
    path: '/dashboard/candidate/cv',
  });

  const withCv = await CandidateProfileService.withFreshResumeUrl(profile);
  return NextResponse.json({ ok: true, profile: withCv });
}

/**
 * DELETE /api/cv/upload — supprime le CV importé (fichier privé + références).
 */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  }
  if (user.role !== 'candidate') {
    return NextResponse.json({ error: 'Réservé aux candidats.' }, { status: 403 });
  }

  const existing = await CandidateProfileService.get(user.id);

  if (isSupabaseConfigured() && existing?.resume_storage_path) {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.storage.from(BUCKET).remove([existing.resume_storage_path]);
    }
  }

  // Supprimer le fichier ne doit pas effacer le lien externe saisi par le
  // candidat, et inversement.
  const profile = await CandidateProfileService.upsert(
    user.id,
    existing?.resume_storage_path
      ? { resume_storage_path: null }
      : { resume_url: null, resume_storage_path: null },
  );

  if (!profile) {
    return NextResponse.json(
      { error: 'Impossible de supprimer le CV pour le moment.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, profile });
}
