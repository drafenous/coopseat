import { adminDb } from '@/prisma/db';
import {
  parseRoomQuery,
  roomVisibility,
  type RoomListing,
  type RoomPasswordFilter,
  type RoomStatusFilter,
  type RoomVisibilityFilter,
} from '@coopseat/ui/party-protocol';
import { ApiError } from '../http';
import { findOwner, getRoom, sessionEndsAt } from './access';
import { getPartyPolicy, roomCapacity, type PartyPolicy } from './policy';

/** Rows on one directory page. Open rooms still sort first, across pages. */
export const ROOM_PAGE_SIZE = 20;

type RoomShape = {
  passwordHash: string | null;
  requireApproval: boolean;
  whitelistEnabled: boolean;
  maxParticipants: number | null;
};

export function isLive(startedAt: string, policy: PartyPolicy): boolean {
  return sessionEndsAt(startedAt, policy) * 1000 > Date.now();
}

export function toCard(
  nickname: string,
  avatarUrl: string | null,
  room: RoomShape | null,
  open: boolean,
  people: number,
  policy: PartyPolicy,
  listed = true,
): RoomListing {
  const inviteOnly = Boolean(room?.whitelistEnabled && !room.requireApproval);
  return {
    nickname,
    avatarUrl,
    listed,
    open,
    people: open ? people : 0,
    capacity: roomCapacity(policy, room),
    hasPassword: room?.passwordHash != null,
    requireApproval: room?.requireApproval ?? true,
    inviteOnly,
  };
}

/** A direct lookup of a room the owner did not list. Enough to open it, nothing about the live session. */
function unlistedCard(nickname: string, policy: PartyPolicy): RoomListing {
  return {
    nickname,
    avatarUrl: null,
    listed: false,
    open: false,
    people: 0,
    capacity: roomCapacity(policy, null),
    hasPassword: false,
    requireApproval: false,
    inviteOnly: false,
  };
}

export async function presentCounts(sessionIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (sessionIds.length === 0) return counts;
  const db = await adminDb();
  const rows = await db.orm.public.PartySessionParticipant.where((p) =>
    p.sessionId.in(sessionIds),
  )
    .where((p) => p.leftAt.isNull())
    .where((p) => p.removal.isNull())
    .all();
  for (const row of rows)
    counts.set(row.sessionId, (counts.get(row.sessionId) ?? 0) + 1);
  return counts;
}

/**
 * One room by nickname or link. Reads only: a public lookup must not end sessions or create rooms.
 * Unlisted rooms, and nicknames with no room row, stay findable, without occupancy or protections.
 */
export async function lookupRoom(raw: string): Promise<RoomListing> {
  const nickname = parseRoomQuery(raw);
  if (!nickname) throw new ApiError(400, 'invalid_input');
  const owner = await findOwner(nickname);
  if (!owner) throw new ApiError(404, 'party_not_found');
  const db = await adminDb();
  const [room, policy] = await Promise.all([
    getRoom(owner.id),
    getPartyPolicy(),
  ]);
  if (room?.listed !== true) return unlistedCard(owner.nickname, policy);
  const session = await db.orm.public.PartySession.where({ roomId: owner.id })
    .where((s) => s.endedAt.isNull())
    .first();
  const open = Boolean(session && isLive(session.startedAt, policy));
  const people =
    open && session ? ((await presentCounts([session.id])).get(session.id) ?? 0) : 0;
  return toCard(owner.nickname, owner.avatarUrl, room, open, people, policy);
}

export type RoomPage = {
  rooms: RoomListing[];
  total: number;
  page: number;
  pageSize: number;
};

export type RoomRelation = 'moderator' | 'access';

export type RoomListRestrictions = {
  password?: RoomPasswordFilter;
  /** One mode, or several. Missing and `any` leave visibility out of the filter. */
  visibility?: RoomVisibilityFilter | Exclude<RoomVisibilityFilter, 'any'>[];
  /** Signed-in member. With `relation`, the page is their rooms instead of the public list. */
  viewerId?: string;
  relation?: RoomRelation[];
};

function matchesRestrictions(
  card: RoomListing,
  restrictions: RoomListRestrictions,
): boolean {
  const password = restrictions.password ?? 'any';
  if (password === 'yes' && !card.hasPassword) return false;
  if (password === 'no' && card.hasPassword) return false;
  const visibility = restrictions.visibility;
  if (visibility == null || visibility === 'any') return true;
  const allowed = Array.isArray(visibility) ? visibility : [visibility];
  return allowed.length === 0 || allowed.includes(roomVisibility(card));
}

export type LiveRoom = { card: RoomListing; openedAt: string | null };

/** One card per room row, with the live session start when the room is open. */
export async function liveRooms(
  rooms: Array<RoomShape & { ownerId: string; listed: boolean }>,
): Promise<Map<string, LiveRoom>> {
  const out = new Map<string, LiveRoom>();
  if (rooms.length === 0) return out;
  const db = await adminDb();
  const ownerIds = rooms.map((room) => room.ownerId);
  const [profiles, sessions, policy] = await Promise.all([
    db.orm.public.Profile.where((p) => p.id.in(ownerIds)).all(),
    db.orm.public.PartySession.where((s) => s.roomId.in(ownerIds))
      .where((s) => s.endedAt.isNull())
      .all(),
    getPartyPolicy(),
  ]);
  const owners = new Map(
    profiles.flatMap((profile) =>
      profile.nickname
        ? [
            [
              profile.id,
              { nickname: profile.nickname, avatarUrl: profile.avatarUrl },
            ] as const,
          ]
        : [],
    ),
  );
  const liveSessions = sessions.filter((session) =>
    isLive(session.startedAt, policy),
  );
  const byRoom = new Map(liveSessions.map((session) => [session.roomId, session]));
  const counts = await presentCounts(liveSessions.map((session) => session.id));
  for (const room of rooms) {
    const owner = owners.get(room.ownerId);
    if (!owner) continue;
    const session = byRoom.get(room.ownerId);
    const open = Boolean(session);
    out.set(room.ownerId, {
      openedAt: open && session ? session.startedAt : null,
      card: toCard(
        owner.nickname,
        owner.avatarUrl,
        room,
        open,
        session ? (counts.get(session.id) ?? 0) : 0,
        policy,
        room.listed,
      ),
    });
  }
  return out;
}

async function relatedRoomIds(
  viewerId: string,
  relation: RoomRelation[],
): Promise<string[]> {
  const db = await adminDb();
  const [mods, access] = await Promise.all([
    relation.includes('moderator')
      ? db.orm.public.PartyRoomModerator.where({ profileId: viewerId }).all()
      : Promise.resolve([]),
    relation.includes('access')
      ? db.orm.public.PartyRoomWhitelist.where({ profileId: viewerId }).all()
      : Promise.resolve([]),
  ]);
  return [...new Set([...mods, ...access].map((row) => row.roomId))];
}

/** Rooms whose owner turned on `listed`. Unlisted rooms stay reachable by name. */
export async function listRooms(
  status: RoomStatusFilter,
  page = 1,
  restrictions: RoomListRestrictions = {},
): Promise<RoomPage> {
  const db = await adminDb();
  const relation = restrictions.relation ?? [];
  const personal = relation.length > 0;
  const roomIds = personal
    ? await relatedRoomIds(restrictions.viewerId ?? '', relation)
    : [];
  const rooms = personal
    ? roomIds.length === 0
      ? []
      : await db.orm.public.PartyRoom.where((room) =>
          room.ownerId.in(roomIds),
        ).all()
    : await db.orm.public.PartyRoom.where({ listed: true }).all();
  if (rooms.length === 0) {
    return { rooms: [], total: 0, page, pageSize: ROOM_PAGE_SIZE };
  }
  const described = await liveRooms(rooms);
  const cards = rooms.flatMap((room) => {
    const live = described.get(room.ownerId);
    return live ? [live.card] : [];
  });
  const filtered = cards.filter((card) => {
    const statusOk =
      status === 'all' ? true : status === 'open' ? card.open : !card.open;
    return statusOk && matchesRestrictions(card, restrictions);
  });
  filtered.sort((a, b) => {
    if (a.open !== b.open) return a.open ? -1 : 1;
    if (a.people !== b.people) return b.people - a.people;
    return a.nickname.localeCompare(b.nickname);
  });
  const start = (page - 1) * ROOM_PAGE_SIZE;
  return {
    rooms: filtered.slice(start, start + ROOM_PAGE_SIZE),
    total: filtered.length,
    page,
    pageSize: ROOM_PAGE_SIZE,
  };
}
