import { adminDb } from '@/prisma/db';
import type { RoomListing } from '@coopseat/ui/party-protocol';
import { ApiError } from '../http';
import { isUniqueViolation } from '../profiles';
import { findOwner, getRoom } from './access';
import { isLive, liveRooms, presentCounts, toCard } from './directory';
import { getPartyPolicy } from './policy';

export type RoomSave = {
  favorite: boolean;
  notify: boolean;
  /** Start of the live session. Null while the room is closed. */
  openedAt: string | null;
  room: RoomListing;
};

/**
 * Favorites and live alerts for one member. Unlisted rooms keep their real open state.
 * Occupancy is counted only when `detail` is set; the poll does not need it.
 */
export async function listSaves(
  profileId: string,
  opts: { detail?: boolean } = {},
): Promise<RoomSave[]> {
  const db = await adminDb();
  const saves = await db.orm.public.PartyRoomSave.where({ profileId })
    .include('room', (room) => room.include('owner'))
    .all();
  if (saves.length === 0) return [];
  const roomIds = saves.map((save) => save.roomId);
  const [sessions, policy] = await Promise.all([
    db.orm.public.PartySession.where((session) => session.roomId.in(roomIds))
      .where((session) => session.endedAt.isNull())
      .all(),
    getPartyPolicy(),
  ]);
  const liveSessions = sessions.filter((session) =>
    isLive(session.startedAt, policy),
  );
  const byRoom = new Map(liveSessions.map((session) => [session.roomId, session]));
  const counts = opts.detail
    ? await presentCounts(liveSessions.map((session) => session.id))
    : new Map<string, number>();
  return saves.flatMap((save) => {
    const room = save.room;
    if (!room) return [];
    const owner = room.owner;
    if (!owner?.nickname) return [];
    const session = byRoom.get(save.roomId);
    const open = Boolean(session);
    return [
      {
        favorite: save.favorite,
        notify: save.notify,
        openedAt: open && session ? session.startedAt : null,
        room: toCard(
          owner.nickname,
          owner.avatarUrl,
          room,
          open,
          session && opts.detail ? (counts.get(session.id) ?? 0) : 0,
          policy,
          room.listed,
        ),
      },
    ];
  });
}

/**
 * Turns one flag on or off. A missing flag keeps its current value.
 * Both off deletes the row.
 */
export async function upsertSave(
  profileId: string,
  nickname: string,
  patch: { favorite?: boolean; notify?: boolean },
): Promise<RoomSave | null> {
  const owner = await findOwner(nickname);
  if (!owner) throw new ApiError(404, 'party_not_found');
  const room = await getRoom(owner.id);
  if (!room) throw new ApiError(404, 'party_not_found');
  const db = await adminDb();
  const existing = await db.orm.public.PartyRoomSave.where({
    profileId,
    roomId: owner.id,
  }).first();
  let favorite = patch.favorite ?? existing?.favorite ?? false;
  let notify = patch.notify ?? existing?.notify ?? false;
  if (!favorite && !notify) {
    if (existing) {
      await db.orm.public.PartyRoomSave.where({
        profileId,
        roomId: owner.id,
      }).deleteAll();
    }
    return null;
  }
  const values = { favorite, notify, updatedAt: new Date().toISOString() };
  const row = db.orm.public.PartyRoomSave.where({ profileId, roomId: owner.id });
  if (existing) {
    await row.updateAll(values);
  } else {
    try {
      await db.orm.public.PartyRoomSave.create({
        profileId,
        roomId: owner.id,
        favorite,
        notify,
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const raced = await row.first();
      const mergedFavorite = patch.favorite ?? raced?.favorite ?? false;
      const mergedNotify = patch.notify ?? raced?.notify ?? false;
      if (!mergedFavorite && !mergedNotify) {
        await row.deleteAll();
        return null;
      }
      await row.updateAll({
        favorite: mergedFavorite,
        notify: mergedNotify,
        updatedAt: values.updatedAt,
      });
      favorite = mergedFavorite;
      notify = mergedNotify;
    }
  }
  const described = (await liveRooms([room])).get(owner.id);
  if (!described) throw new ApiError(404, 'party_not_found');
  return {
    favorite,
    notify,
    openedAt: described.openedAt,
    room: described.card,
  };
}
