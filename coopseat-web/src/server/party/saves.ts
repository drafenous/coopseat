import { adminDb } from '@/prisma/db';
import type { RoomListing } from '@coopseat/ui/party-protocol';
import { ApiError } from '../http';
import { isUniqueViolation } from '../profiles';
import { findOwner, getRoom } from './access';
import { liveRooms } from './directory';

export type RoomSave = {
  favorite: boolean;
  notify: boolean;
  /** Start of the live session. Null while the room is closed. */
  openedAt: string | null;
  room: RoomListing;
};

/** Favorites and live alerts for one member. Unlisted rooms keep their real open state. */
export async function listSaves(profileId: string): Promise<RoomSave[]> {
  const db = await adminDb();
  const saves = await db.orm.public.PartyRoomSave.where({ profileId }).all();
  if (saves.length === 0) return [];
  const rooms = await db.orm.public.PartyRoom.where((room) =>
    room.ownerId.in(saves.map((save) => save.roomId)),
  ).all();
  const live = await liveRooms(rooms);
  return saves.flatMap((save) => {
    const described = live.get(save.roomId);
    if (!described) return [];
    return [
      {
        favorite: save.favorite,
        notify: save.notify,
        openedAt: described.openedAt,
        room: described.card,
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
