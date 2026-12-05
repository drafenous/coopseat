import { getLocale } from '../i18n';
import { bridge } from '../platform';
import { accountSend } from './client';

let ready = false;
let inflight: Promise<boolean> | null = null;

/** True after this browser stored a push subscription. The poll then skips the system toast. */
export function roomPushReady(): boolean {
  return ready;
}

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function subscribe(): Promise<boolean> {
  if (bridge()) return false;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted')
    return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const { publicKey } = await accountSend<{ publicKey: string | null }>('/api/party/push');
  if (!publicKey) return false;
  const registration = await navigator.serviceWorker.register('/sw.js');
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    }));
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return false;
  const locale = getLocale() === 'pt-BR' ? 'pt-BR' : 'en';
  await accountSend('/api/party/push', {
    method: 'PUT',
    body: {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      locale,
    },
  });
  ready = true;
  return true;
}

/** Subscribes this browser once permission is already granted. Failures leave the in-app toast in place. */
export function ensureRoomPush(): Promise<boolean> {
  if (ready) return Promise.resolve(true);
  if (!inflight) {
    inflight = subscribe()
      .catch(() => false)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
