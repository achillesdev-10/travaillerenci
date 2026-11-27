import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';
import { isEmailConfigured, sendSpontaneousApplicationEmail } from '@/lib/email';
import { recordSpontaneousApplication } from '@/services/spontaneousApplicationService';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo
const MAX_MESSAGE_LENGTH = 1500;
const MAX_FIELD_LENGTH = 160;

/** Formats acceptés (aucun exécutable, aucun format inconnu). */
const ALLOWED_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

/** 5 candidatures / heure et par IP : freine le spam sans gêner un candidat. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

function text(value: FormDataEntryValue | null, max = MAX_FIELD_LENGTH): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
}

/**
 * Journalisation structurée, sans donnée sensible : jamais de nom, d'e-mail,
 * de téléphone ni de contenu de CV. L'identifiant permet de recouper avec la
 * ligne de suivi et l'e-mail Resend.
 */
function logSpontaneous(
  level: 'info' | 'error',
  event: string,
  fields: Record<string, string | number | null | undefined> = {},
): void {
  const line = `[spontaneous] ${JSON.stringify({ event, ...fields })}`;
  if (level === 'error') console.error(line);
  else console.info(line);
}

/**
 * Vérifie la signature réelle du fichier (pas seulement son extension) :
 * un exécutable renommé en .pdf est ainsi rejeté.
 */
function hasValidSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 8) return false;
  if (ext === 'pdf') {
    return buffer.subarray(0, 5).toString('latin1') === '%PDF-';
  }
  if (ext === 'docx') {
    // Archive ZIP : PK\x03\x04
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  if (ext === 'doc') {
    // OLE2 : D0 CF 11 E0 A1 B1 1A E1
    return (
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    );
  }
  return false;
}

/**
 * POST /api/spontaneous — candidature spontanée avec CV en pièce jointe.
 *
 * Le fichier n'est jamais stocké : il est transmis directement au service
 * d'email (Resend). L'adresse du destinataire reste exclusivement côté serveur.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(`spontaneous:${ip}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'Trop de candidatures envoyées. Réessayez dans une heure.' },
      { status: 429 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  // Piège anti-robot : un humain ne remplit jamais ce champ masqué.
  if (text(formData.get('website'))) {
    return NextResponse.json({ ok: true });
  }

  const lastName = text(formData.get('lastName'));
  const firstName = text(formData.get('firstName'));
  const email = text(formData.get('email'));
  const phone = text(formData.get('phone'));
  const city = text(formData.get('city'));
  const domain = text(formData.get('domain'));
  const desiredRole = text(formData.get('desiredRole'));
  const experienceLevel = text(formData.get('experienceLevel'));
  const message = text(formData.get('message'), MAX_MESSAGE_LENGTH);
  const consent = text(formData.get('consent'));

  if (!lastName || !firstName || !email || !phone || !city || !domain || !desiredRole || !experienceLevel) {
    return NextResponse.json(
      { error: 'Merci de renseigner tous les champs obligatoires.' },
      { status: 400 },
    );
  }
  if (!isEmail(email)) {
    return NextResponse.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
  }
  if (consent !== 'true') {
    return NextResponse.json(
      { error: 'Vous devez accepter la mention de confidentialité pour envoyer votre candidature.' },
      { status: 400 },
    );
  }

  const file = formData.get('cv');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Votre CV est obligatoire (PDF, DOC ou DOCX).' },
      { status: 400 },
    );
  }

  const extension = /\.([a-z0-9]+)$/i.exec(file.name.trim())?.[1]?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return NextResponse.json(
      { error: 'Format de CV non accepté. Utilisez un fichier PDF, DOC ou DOCX.' },
      { status: 400 },
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'Le CV doit faire moins de 5 Mo.' },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidSignature(buffer, extension)) {
    return NextResponse.json(
      { error: "Le fichier ne correspond pas à un document valide. Vérifiez votre CV." },
      { status: 400 },
    );
  }

  const applicationId = randomUUID();
  logSpontaneous('info', 'received', {
    id: applicationId,
    domain,
    cvExtension: extension,
    cvBytes: file.size,
  });

  if (!isEmailConfigured()) {
    logSpontaneous('error', 'email_not_configured', { id: applicationId });
    await recordSpontaneousApplication({
      id: applicationId,
      firstName,
      lastName,
      email,
      phone,
      city,
      domain,
      desiredRole,
      experienceLevel,
      status: 'failed',
      errorCode: 'email_not_configured',
    });
    return NextResponse.json(
      { error: "L'envoi des candidatures n'est pas disponible pour le moment. Réessayez plus tard." },
      { status: 503 },
    );
  }

  const safeFileBase = `${lastName}-${firstName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'candidat';

  try {
    const { providerMessageId } = await sendSpontaneousApplicationEmail({
      lastName,
      firstName,
      email,
      phone,
      city,
      domain,
      desiredRole,
      experienceLevel,
      message: message || undefined,
      fileName: `${safeFileBase}-CV.${extension}`,
      fileBase64: buffer.toString('base64'),
    });

    await recordSpontaneousApplication({
      id: applicationId,
      firstName,
      lastName,
      email,
      phone,
      city,
      domain,
      desiredRole,
      experienceLevel,
      status: 'sent',
      providerMessageId,
    });
    logSpontaneous('info', 'sent', { id: applicationId, providerMessageId });

    // Aucune adresse de destination dans la réponse : seule la référence de
    // suivi est exposée au candidat.
    return NextResponse.json({ ok: true, reference: applicationId });
  } catch (error) {
    logSpontaneous('error', 'send_failed', {
      id: applicationId,
      reason:
        error instanceof Error
          ? error.message.replace(/[\w.+-]+@[\w.-]+/g, '[email]').slice(0, 300)
          : 'unknown',
    });
    await recordSpontaneousApplication({
      id: applicationId,
      firstName,
      lastName,
      email,
      phone,
      city,
      domain,
      desiredRole,
      experienceLevel,
      status: 'failed',
      errorCode: 'email_send_failed',
    });
    return NextResponse.json(
      { error: "L'envoi a échoué. Réessayez dans quelques instants.", reference: applicationId },
      { status: 502 },
    );
  }
}
