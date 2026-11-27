import 'server-only';

/**
 *  TravaillerEnCi — src/lib/email.ts
 *  Envoi d'emails transactionnels via l'API REST Resend (aucun SDK requis).
 *
 *  Configuration :
 *    RESEND_API_KEY          — clé API (https://resend.com/api-keys)
 *    EMAIL_FROM              — expéditeur vérifié (défaut : TravaillerEnCi <noreply@travaillerenci.ci>)
 *    NEXT_PUBLIC_SITE_URL    — URL publique du site (défaut : https://travaillerenci.vercel.app)
 */

// URL publique du site — centralisée dans src/lib/site.ts (NEXT_PUBLIC_SITE_URL
// prioritaire, repli sur le domaine Vercel actuel tant que .ci est inactif).
import { getSiteUrl } from '@/lib/site';
export { getSiteUrl };

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/** Domaine de test partagé Resend : il ne livre QUE vers l'adresse du compte
 * Resend (impossible d'envoyer aux candidats). Détecté pour ne jamais laisser
 * l'absence d'email de confirmation passer silencieusement. */
const RESEND_TEST_DOMAIN = 'resend.dev';

export type EmailConfigStatus = {
  configured: boolean;
  sender: string | null;
  senderDomain: string | null;
  /** Vrai si l'expéditeur utilise le domaine de test Resend (`@resend.dev`). */
  usingTestDomain: boolean;
  /** Message d'action clair pour l'utilisateur / les logs, null si tout va bien. */
  message: string | null;
};

/** État réel de l'expéditeur d'emails : clé présente + domaine d'expéditeur.
 * Permet de signaler avec précision la cause racine « aucun email reçu »
 * (clé absente OU domaine de test Resend qui ne livre qu'au propriétaire du
 * compte). */
export function getEmailConfigStatus(): EmailConfigStatus {
  const from = process.env.EMAIL_FROM || 'TravaillerEnCi <noreply@travaillerenci.ci>';
  const match = from.match(/<([^>]+)>/);
  const senderEmail = match ? match[1] : from;
  const senderDomain = senderEmail.includes('@')
    ? senderEmail.split('@')[1].toLowerCase()
    : null;
  const usingTestDomain = senderDomain === RESEND_TEST_DOMAIN;

  if (!process.env.RESEND_API_KEY) {
    return {
      configured: false,
      sender: null,
      senderDomain: null,
      usingTestDomain: false,
      message:
        "L'envoi d'emails n'est pas configuré : RESEND_API_KEY est absente de " +
        "l'environnement. À définir dans Vercel → Settings → Environment Variables.",
    };
  }
  if (usingTestDomain) {
    return {
      configured: true,
      sender: from,
      senderDomain,
      usingTestDomain: true,
      message:
        "L'email part du domaine de TEST Resend (onboarding@resend.dev) : il n'est " +
        'livré qu\'à l\'adresse du compte Resend, jamais aux candidats. Vérifiez le ' +
        'domaine travaillerenci.ci dans Resend (SPF/DKIM) puis mettez à jour EMAIL_FROM.',
    };
  }
  return {
    configured: true,
    sender: from,
    senderDomain,
    usingTestDomain: false,
    message: null,
  };
}

interface ResendAttachment {
  filename: string;
  /** Contenu encodé en base64 (limite Resend : 40 Mo au total par email). */
  content: string;
}

interface ResendPayload {
  from: string;
  to: string;
  subject: string;
  html: string;
  attachments?: ResendAttachment[];
}

interface ResendSendResult {
  id?: string;
}

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  attachments?: ResendAttachment[],
): Promise<ResendSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY non configuré.');
  }
  const from = process.env.EMAIL_FROM || 'TravaillerEnCi <noreply@travaillerenci.ci>';
  const payload: ResendPayload = attachments?.length
    ? { from, to, subject, html, attachments }
    : { from, to, subject, html };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Resend a répondu ${response.status} : ${body.slice(0, 300)}`);
  }
  return (await response.json()) as ResendSendResult;
}

/** Email de réinitialisation de mot de passe (HTML français, couleurs du site). */
export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  const siteUrl = getSiteUrl();
  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.08);">
          <!-- En-tête -->
          <tr>
            <td style="background:linear-gradient(135deg,#c2410c,#9a3412);padding:28px 32px;text-align:center;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                <tr>
                  <td style="background:#f77f00;border-radius:10px;width:44px;height:44px;text-align:center;vertical-align:middle;">
                    <span style="color:#ffffff;font-size:22px;font-weight:900;">T</span>
                  </td>
                </tr>
              </table>
              <p style="margin:12px 0 0;color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.3px;">
                Travailler<span style="color:#ffffff;">En</span>Ci
              </p>
            </td>
          </tr>
          <!-- Corps -->
          <tr>
            <td style="padding:32px 32px 12px;">
              <h1 style="margin:0 0 12px;color:#111827;font-size:20px;font-weight:700;">
                Réinitialisation de votre mot de passe
              </h1>
              <p style="margin:0 0 16px;color:#4b5563;font-size:14px;line-height:1.6;">
                Bonjour,<br />
                Nous avons reçu une demande de réinitialisation de mot de passe pour votre
                compte <strong>TravaillerEnCi</strong>. Cliquez sur le bouton ci-dessous pour
                choisir un nouveau mot de passe.
              </p>
              <p style="margin:0 0 20px;text-align:center;">
                <a href="${resetUrl}"
                   style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:12px;">
                  Réinitialiser mon mot de passe
                </a>
              </p>
              <p style="margin:0 0 8px;color:#4b5563;font-size:13px;line-height:1.6;">
                Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br />
                <a href="${resetUrl}" style="color:#c2410c;word-break:break-all;font-size:12px;">${resetUrl}</a>
              </p>
              <p style="margin:0;color:#9ca3af;font-size:12px;line-height:1.6;">
                Ce lien est valable <strong>1 heure</strong>. Si vous n'êtes pas à l'origine de
                cette demande, vous pouvez ignorer cet email — votre mot de passe restera inchangé.
              </p>
            </td>
          </tr>
          <!-- Pied de page -->
          <tr>
            <td style="padding:20px 32px 28px;text-align:center;border-top:1px solid #f3f4f6;">
              <p style="margin:0;color:#9ca3af;font-size:12px;">
                © ${new Date().getFullYear()} TravaillerEnCi — L'emploi en Côte d'Ivoire
              </p>
              <p style="margin:6px 0 0;color:#9ca3af;font-size:11px;">
                <a href="${siteUrl}" style="color:#6b7280;text-decoration:none;">${siteUrl.replace(/^https?:\/\//, '')}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(to, 'Réinitialisation de votre mot de passe — TravaillerEnCi', html);
}

/** Email de confirmation d'adresse (HTML français, couleurs du site). */
export async function sendVerificationEmail(to: string, verifyUrl: string): Promise<void> {
  const siteUrl = getSiteUrl();
  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#c2410c,#9a3412);padding:28px 32px;text-align:center;">
              <p style="margin:0;color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.3px;">
                Travailler<span style="color:#ffffff;">En</span>Ci
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 12px;">
              <h1 style="margin:0 0 12px;color:#111827;font-size:20px;font-weight:700;">
                Confirmez votre adresse email
              </h1>
              <p style="margin:0 0 16px;color:#4b5563;font-size:14px;line-height:1.6;">
                Bonjour,<br />
                Vous venez de créer un compte <strong>TravaillerEnCi</strong>.
                Confirmez votre adresse email pour activer toutes les fonctionnalités
                (alertes, sauvegarde d'offres…).
              </p>
              <p style="margin:0 0 20px;text-align:center;">
                <a href="${verifyUrl}"
                   style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:12px;">
                  Confirmer mon email
                </a>
              </p>
              <p style="margin:0 0 8px;color:#4b5563;font-size:13px;line-height:1.6;">
                Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br />
                <a href="${verifyUrl}" style="color:#c2410c;word-break:break-all;font-size:12px;">${verifyUrl}</a>
              </p>
              <p style="margin:0;color:#9ca3af;font-size:12px;line-height:1.6;">
                Ce lien est valable <strong>24 heures</strong>. Si vous n'êtes pas à
                l'origine de cette inscription, vous pouvez ignorer cet email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 28px;text-align:center;border-top:1px solid #f3f4f6;">
              <p style="margin:0;color:#9ca3af;font-size:12px;">
                © ${new Date().getFullYear()} TravaillerEnCi — L'emploi en Côte d'Ivoire
              </p>
              <p style="margin:6px 0 0;color:#9ca3af;font-size:11px;">
                <a href="${siteUrl}" style="color:#6b7280;text-decoration:none;">${siteUrl.replace(/^https?:\/\//, '')}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(to, 'Confirmez votre email — TravaillerEnCi', html);
}

// -----------------------------------------------------------------------------
// Candidature spontanée
// -----------------------------------------------------------------------------

/**
 * Destinataire des candidatures spontanées — UNIQUEMENT côté serveur.
 * Jamais importé par un composant client : l'adresse n'est donc jamais
 * présente dans le bundle frontend ni renvoyée par l'API.
 */
const SPONTANEOUS_RECIPIENT =
  process.env.SPONTANEOUS_APPLICATION_EMAIL || 'achillesdev10@gmail.com';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface SpontaneousApplicationEmail {
  lastName: string;
  firstName: string;
  email: string;
  phone: string;
  city: string;
  domain: string;
  desiredRole: string;
  experienceLevel: string;
  message?: string;
  fileName: string;
  /** Contenu du CV encodé en base64 (aucun stockage intermédiaire). */
  fileBase64: string;
}

/**
 * Envoie une candidature spontanée à l'équipe, CV en pièce jointe.
 * Objet uniforme pour faciliter le filtrage dans la boîte de réception :
 * `[TRAVAILLERENCI - CANDIDATURE SPONTANÉE] Nom Prénom - Domaine`.
 */
export async function sendSpontaneousApplicationEmail(
  application: SpontaneousApplicationEmail,
): Promise<{ providerMessageId: string | null }> {
  const subject =
    `[TRAVAILLERENCI - CANDIDATURE SPONTANÉE] ` +
    `${application.lastName} ${application.firstName} - ${application.domain}`;

  const rows: Array<[string, string]> = [
    ['Nom', application.lastName],
    ['Prénoms', application.firstName],
    ['Adresse e-mail', application.email],
    ['Téléphone', application.phone],
    ['Ville de résidence', application.city],
    ['Domaine professionnel', application.domain],
    ['Poste / métier souhaité', application.desiredRole],
    ["Niveau d'expérience", application.experienceLevel],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#6b7280;font-size:12px;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#111827;font-size:13px;font-weight:600;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join('');

  const messageHtml = application.message
    ? `
      <h2 style="margin:24px 0 8px;color:#111827;font-size:14px;font-weight:700;">Message de présentation</h2>
      <p style="margin:0;padding:12px 14px;background:#f9fafb;border-radius:10px;color:#374151;font-size:13px;line-height:1.6;white-space:pre-line;">${escapeHtml(application.message)}</p>`
    : '';

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#c2410c,#9a3412);padding:22px 28px;">
              <p style="margin:0;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">Nouvelle candidature spontanée</p>
              <p style="margin:6px 0 0;color:#ffffff;font-size:18px;font-weight:700;">TravaillerEnCi</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 8px;">
              <h1 style="margin:0 0 14px;color:#111827;font-size:19px;font-weight:700;">
                ${escapeHtml(application.firstName)} ${escapeHtml(application.lastName)}
              </h1>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f3f4f6;border-radius:10px;overflow:hidden;">
                ${rowsHtml}
              </table>
              ${messageHtml}
              <p style="margin:20px 0 0;color:#6b7280;font-size:12px;line-height:1.6;">
                Le CV est joint à cet e-mail : <strong style="color:#111827;">${escapeHtml(application.fileName)}</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;">
              <p style="margin:0;color:#9ca3af;font-size:11px;line-height:1.6;">
                Candidature reçue via le formulaire de candidature spontanée de TravaillerEnCi.
                À classer dans le libellé Gmail « Candidatures spontanées » (filtre sur l'objet).
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const result = await sendEmail(SPONTANEOUS_RECIPIENT, subject, html, [
    { filename: application.fileName, content: application.fileBase64 },
  ]);

  return { providerMessageId: typeof result.id === 'string' ? result.id : null };
}

// -----------------------------------------------------------------------------
// Candidature adressée à une entreprise
// -----------------------------------------------------------------------------

export interface CompanyApplicationNotificationEmail {
  /** Adresse du compte entreprise propriétaire de l'offre. */
  to: string;
  companyName: string;
  jobTitle: string;
  candidateName: string;
  appliedAt: string;
  /** URL de la boîte de réception entreprise. */
  inboxUrl: string;
}

/**
 * Prévient l'entreprise qu'une candidature vient d'être déposée sur l'une de
 * ses offres. Aucune coordonnée du candidat n'est incluse : son e-mail et son
 * téléphone ne sont consultables que dans l'espace recruteur, et uniquement
 * s'il a accepté d'être visible par les recruteurs.
 */
export async function sendCompanyApplicationNotificationEmail(
  notification: CompanyApplicationNotificationEmail,
): Promise<{ providerMessageId: string | null }> {
  const subject =
    `[TRAVAILLERENCI - NOUVELLE CANDIDATURE] ` +
    `${notification.jobTitle} — ${notification.candidateName}`;

  const appliedAt = (() => {
    const date = new Date(notification.appliedAt);
    if (Number.isNaN(date.getTime())) return 'à l’instant';
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Africa/Abidjan',
    }).format(date);
  })();

  const rowsHtml = [
    ['Offre', notification.jobTitle],
    ['Candidat', notification.candidateName],
    ['Reçue le', appliedAt],
  ]
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#6b7280;font-size:12px;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#111827;font-size:13px;font-weight:600;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join('');

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#c2410c,#9a3412);padding:22px 28px;">
              <p style="margin:0;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">Nouvelle candidature reçue</p>
              <p style="margin:6px 0 0;color:#ffffff;font-size:18px;font-weight:700;">TravaillerEnCi</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 8px;">
              <h1 style="margin:0 0 14px;color:#111827;font-size:19px;font-weight:700;">
                ${escapeHtml(notification.candidateName)} a postulé à votre offre
              </h1>
              <p style="margin:0 0 16px;color:#4b5563;font-size:14px;line-height:1.6;">
                Bonjour ${escapeHtml(notification.companyName)},
                une nouvelle candidature a été déposée depuis TravaillerEnCi.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f3f4f6;border-radius:10px;overflow:hidden;">
                ${rowsHtml}
              </table>
              <p style="margin:22px 0 0;text-align:center;">
                <a href="${notification.inboxUrl}"
                   style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:12px;">
                  Consulter la candidature
                </a>
              </p>
              <p style="margin:20px 0 0;color:#6b7280;font-size:12px;line-height:1.6;">
                Le profil complet, le CV et le message du candidat sont disponibles dans
                votre espace recruteur. Ses coordonnées n’y apparaissent que s’il a accepté
                d’être visible par les recruteurs.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;">
              <p style="margin:0;color:#9ca3af;font-size:11px;line-height:1.6;">
                Notification automatique envoyée à la suite d’une candidature déposée sur
                l’une de vos offres TravaillerEnCi.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const result = await sendEmail(notification.to, subject, html);
  return { providerMessageId: typeof result.id === 'string' ? result.id : null };
}
