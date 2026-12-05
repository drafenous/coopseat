import { toPem } from '@coopseat/ui/party-protocol';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required('SUPABASE_URL').replace(/\/$/, '');
  },
  get publishableKey() {
    return required('SUPABASE_PUBLISHABLE_KEY');
  },
  get secretKey() {
    return required('SUPABASE_SECRET_KEY');
  },
  get jwksUrl() {
    return (
      process.env['SUPABASE_JWKS_URL'] ??
      `${this.supabaseUrl}/auth/v1/.well-known/jwks.json`
    );
  },
  get appUrl() {
    return (process.env['APP_URL'] ?? 'http://localhost:3000').replace(
      /\/$/,
      '',
    );
  },
  get googleClientId() {
    return required('GOOGLE_CLIENT_ID');
  },
  get googleClientSecret() {
    return required('GOOGLE_CLIENT_SECRET');
  },
  get ticketKey() {
    return required('TICKET_ENCRYPTION_KEY');
  },
  get docFingerprintSecret() {
    return required('DOC_FINGERPRINT_SECRET');
  },
  get turnstileSecret() {
    return process.env['TURNSTILE_SECRET_KEY'] ?? '';
  },
  /** Public site key. Empty in local dev, where the widget and the check are both skipped. */
  get turnstileSiteKey() {
    return process.env['NEXT_PUBLIC_TURNSTILE_SITE_KEY'] ?? '';
  },
  get kycProvider() {
    return process.env['KYC_PROVIDER'] ?? 'mock';
  },
  get diditApiKey() {
    return required('DIDIT_API_KEY');
  },
  get diditWorkflowId() {
    return required('DIDIT_WORKFLOW_ID');
  },
  get diditWebhookSecret() {
    return required('DIDIT_WEBHOOK_SECRET');
  },
  get turnKeyId() {
    return required('CLOUDFLARE_TURN_KEY_ID');
  },
  get turnApiToken() {
    return required('CLOUDFLARE_TURN_API_TOKEN');
  },
  get cloudflareAccountId() {
    return process.env['CLOUDFLARE_ACCOUNT_ID'] ?? '';
  },
  get cloudflareAnalyticsToken() {
    return process.env['CLOUDFLARE_ANALYTICS_API_TOKEN'] ?? '';
  },
  /** PEM keys may arrive with literal `\n` (single-line env vars). */
  get partyTokenPrivateKey() {
    return toPem(required('PARTY_TOKEN_PRIVATE_KEY'), 'PRIVATE KEY');
  },
  get partyTokenPublicKey() {
    return toPem(required('PARTY_TOKEN_PUBLIC_KEY'), 'PUBLIC KEY');
  },
  /** Base URL of coopseat-signal (https). Empty outside production means "no signaling configured". */
  get partySignalUrl() {
    return (process.env['PARTY_SIGNAL_URL'] ?? '').replace(/\/$/, '');
  },
  get partySignalSecret() {
    return required('PARTY_SIGNAL_SECRET');
  },
  get githubReleasesToken() {
    return required('GITHUB_RELEASES_TOKEN');
  },
  get githubReleasesRepo() {
    return process.env['GITHUB_RELEASES_REPO'] || 'drafenous/coopseat';
  },
  get resendApiKey() {
    return required('RESEND_API_KEY');
  },
  get emailFrom() {
    return process.env['EMAIL_FROM'] || 'CoopSeat <no-reply@coopseat.com>';
  },
  /** Web Push (VAPID). Empty disables push; the in-app poll keeps working. */
  get vapidPublicKey() {
    return process.env['VAPID_PUBLIC_KEY'] ?? '';
  },
  get vapidPrivateKey() {
    return process.env['VAPID_PRIVATE_KEY'] ?? '';
  },
  get vapidSubject() {
    return process.env['VAPID_SUBJECT'] || 'mailto:no-reply@coopseat.com';
  },
  /** WNS Package SID (`ms-app://S-1-15-2-...`). Empty disables Windows push. */
  get wnsPackageSid() {
    return process.env['WNS_PACKAGE_SID'] ?? '';
  },
  /** WNS client secret value. The Azure secret id is not this. */
  get wnsClientSecret() {
    return process.env['WNS_CLIENT_SECRET'] ?? '';
  },
  get gaId() {
    return process.env['NEXT_PUBLIC_GA_ID'] ?? '';
  },
  get gaApiSecret() {
    return process.env['GA_API_SECRET'] ?? '';
  },
  get isProduction() {
    return process.env['NODE_ENV'] === 'production';
  },
};
