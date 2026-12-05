import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyRoomOpened } from '@/server/party/push';
import { createFakeDb, type FakeDb } from './fake-db';

const fake = vi.hoisted(() => ({ current: null as unknown as FakeDb }));
vi.mock('@/prisma/db', () => ({
  adminDb: async () => fake.current.db,
}));

const tables = () => fake.current.db.orm.public;

describe('notifyRoomOpened', () => {
  beforeEach(() => {
    fake.current = createFakeDb();
    process.env['VAPID_PUBLIC_KEY'] = 'public';
    process.env['VAPID_PRIVATE_KEY'] = 'private';
    process.env['APP_URL'] = 'https://coopseat.com';
  });

  async function saved(profileId: string, notify = true) {
    await tables().Profile.create({
      id: profileId,
      nickname: profileId,
      nicknameKey: profileId,
    });
    await tables().PartyRoomSave.create({
      profileId,
      roomId: 'room-1',
      notify,
      favorite: false,
    });
  }

  it('pushes to subscribers whose bell is on and skips the person who opened the room', async () => {
    await saved('opener');
    await saved('watcher');
    await tables().PushSubscription.create({
      profileId: 'opener',
      endpoint: 'https://push.example/opener',
      p256dh: 'p256',
      auth: 'auth',
      locale: 'en',
    });
    await tables().PushSubscription.create({
      profileId: 'watcher',
      endpoint: 'https://push.example/watcher',
      p256dh: 'p256',
      auth: 'auth',
      locale: 'pt-BR',
    });
    const sent: string[] = [];
    await notifyRoomOpened(
      { roomId: 'room-1', nickname: 'Host', excludeProfileId: 'opener' },
      async (message) => {
        sent.push(message.payload);
      },
    );
    expect(sent).toEqual([
      JSON.stringify({
        title: 'Host está ao vivo',
        body: 'A sala abriu.',
        url: 'https://coopseat.com/pt-BR/party/Host',
        tag: 'Host',
      }),
    ]);
  });

  it('drops a subscription the push service has forgotten', async () => {
    await saved('watcher');
    await tables().PushSubscription.create({
      profileId: 'watcher',
      endpoint: 'https://push.example/gone',
      p256dh: 'p256',
      auth: 'auth',
      locale: 'en',
    });
    await notifyRoomOpened(
      { roomId: 'room-1', nickname: 'Host', excludeProfileId: 'opener' },
      async () => {
        throw Object.assign(new Error('gone'), { statusCode: 410 });
      },
    );
    expect(await tables().PushSubscription.all()).toEqual([]);
  });
});
