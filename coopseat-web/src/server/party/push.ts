import { createRequire } from 'node:module';
import { adminDb } from '@/prisma/db';
import { env } from '../env';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as {
  setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
  ): Promise<unknown>;
  generateVAPIDKeys(): { publicKey: string; privateKey: string };
};

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: string;
};

export type PushSender = (message: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  payload: string;
}) => Promise<void>;

const copy = {
  en: {
    title: (nick: string) => `${nick} is live`,
    body: 'The room opened.',
  },
  'pt-BR': {
    title: (nick: string) => `${nick} está ao vivo`,
    body: 'A sala abriu.',
  },
} as const;

function configured(): boolean {
  return Boolean(env.vapidPublicKey && env.vapidPrivateKey);
}

function roomUrl(nickname: string, locale: string): string {
  const prefix = locale === 'pt-BR' ? '/pt-BR' : '';
  return `${env.appUrl}${prefix}/party/${encodeURIComponent(nickname)}`;
}

async function deliverWebPush(message: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  payload: string;
}): Promise<void> {
  webpush.setVapidDetails(
    env.vapidSubject,
    env.vapidPublicKey,
    env.vapidPrivateKey,
  );
  await webpush.sendNotification(
    { endpoint: message.endpoint, keys: message.keys },
    message.payload,
  );
}

/** Stores or replaces the browser subscription for this member. */
export async function savePushSubscription(
  profileId: string,
  input: { endpoint: string; p256dh: string; auth: string; locale: 'en' | 'pt-BR' },
): Promise<void> {
  const db = await adminDb();
  const subs = db.orm.public.PushSubscription;
  const existing = await subs.where({ endpoint: input.endpoint }).first();
  const values = {
    profileId,
    p256dh: input.p256dh,
    auth: input.auth,
    locale: input.locale,
    updatedAt: new Date().toISOString(),
  };
  if (existing) {
    await subs.where({ id: existing.id }).updateAll(values);
    return;
  }
  await subs.create({ endpoint: input.endpoint, ...values });
}

export async function deletePushSubscription(
  profileId: string,
  endpoint: string,
): Promise<void> {
  const db = await adminDb();
  await db.orm.public.PushSubscription.where({ profileId, endpoint }).deleteAll();
}

/**
 * Tells every subscribed device whose bell is on that this room just opened.
 * The member who opened it is skipped. Dead endpoints are removed.
 */
export async function notifyRoomOpened(
  input: { roomId: string; nickname: string; excludeProfileId: string },
  send: PushSender = deliverWebPush,
): Promise<void> {
  if (!configured()) return;
  const db = await adminDb();
  const saves = await db.orm.public.PartyRoomSave.where({
    roomId: input.roomId,
    notify: true,
  }).all();
  const profileIds = saves
    .map((save) => save.profileId)
    .filter((id) => id !== input.excludeProfileId);
  if (profileIds.length === 0) return;
  const subs = (await db.orm.public.PushSubscription.where((row) =>
    row.profileId.in(profileIds),
  ).all()) as SubscriptionRow[];
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (sub) => {
      const text = sub.locale === 'pt-BR' ? copy['pt-BR'] : copy.en;
      try {
        await send({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
          payload: JSON.stringify({
            title: text.title(input.nickname),
            body: text.body,
            url: roomUrl(input.nickname, sub.locale),
            tag: input.nickname,
          }),
        });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(sub.id);
        else console.error('room push failed', err);
      }
    }),
  );
  if (gone.length === 0) return;
  await db.orm.public.PushSubscription.where((row) => row.id.in(gone)).deleteAll();
}
