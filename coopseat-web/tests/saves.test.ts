import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/server/http';
import { listSaves, upsertSave } from '@/server/party/saves';
import { createFakeDb, type FakeDb } from './fake-db';

const fake = vi.hoisted(() => ({ current: null as unknown as FakeDb }));
vi.mock('@/prisma/db', () => ({
  adminDb: async () => fake.current.db,
  getDb: async () => fake.current.db,
  tryLockedRateLimit: async () => 'unsupported' as const,
}));

const tables = () => fake.current.db.orm.public;

describe('room saves', () => {
  beforeEach(() => {
    fake.current = createFakeDb();
  });

  async function room(listed = false) {
    await tables().Profile.create({
      id: 'host-1',
      nickname: 'Host',
      nicknameKey: 'host',
    });
    await tables().Profile.create({
      id: 'viewer',
      nickname: 'Viewer',
      nicknameKey: 'viewer',
    });
    await tables().PartyRoom.create({
      ownerId: 'host-1',
      listed,
      requireApproval: false,
      whitelistEnabled: true,
    });
    await tables().PartySession.create({ roomId: 'host-1' });
  }

  it('keeps a row only while a flag is on, including an unlisted live room', async () => {
    await room(false);
    const saved = await upsertSave('viewer', 'Host', { favorite: true });
    expect(saved).toMatchObject({
      favorite: true,
      notify: false,
      room: { nickname: 'Host', listed: false, open: true },
    });
    expect(saved?.openedAt).toEqual(expect.any(String));

    const both = await upsertSave('viewer', 'host', { notify: true });
    expect(both).toMatchObject({ favorite: true, notify: true });

    const alerts = await upsertSave('viewer', 'Host', { favorite: false });
    expect(alerts).toMatchObject({ favorite: false, notify: true });
    expect(await listSaves('viewer')).toEqual([
      expect.objectContaining({ favorite: false, notify: true }),
    ]);

    expect(await upsertSave('viewer', 'Host', { notify: false })).toBeNull();
    expect(await listSaves('viewer')).toEqual([]);
    expect(await tables().PartyRoomSave.all()).toEqual([]);
  });

  it('counts occupants only when detail is asked', async () => {
    await room(false);
    await upsertSave('viewer', 'Host', { notify: true });
    const light = await listSaves('viewer');
    expect(light[0]?.room).toMatchObject({
      nickname: 'Host',
      open: true,
      people: 0,
      listed: false,
    });
    expect(light[0]?.openedAt).toEqual(expect.any(String));

    const session = (
      await tables().PartySession.where({ roomId: 'host-1' }).all()
    )[0];
    await tables().PartySessionParticipant.create({
      sessionId: session?.id,
      profileId: 'host-1',
    });
    await tables().PartySessionParticipant.create({
      sessionId: session?.id,
      profileId: 'viewer',
      leftAt: new Date().toISOString(),
    });
    const detailed = await listSaves('viewer', { detail: true });
    expect(detailed[0]?.room.people).toBe(1);
  });

  it('rejects a nickname with no room', async () => {
    await tables().Profile.create({
      id: 'new-1',
      nickname: 'New_User',
      nicknameKey: 'new_user',
    });
    await expect(
      upsertSave('viewer', 'New_User', { favorite: true }),
    ).rejects.toMatchObject({ status: 404, code: 'party_not_found' });
    await expect(upsertSave('viewer', 'Missing', { notify: true })).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});
