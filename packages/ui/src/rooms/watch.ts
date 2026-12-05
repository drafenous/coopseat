export type WatchedRoom = {
  nickname: string;
  notify: boolean;
  open: boolean;
  openedAt: string | null;
};

/**
 * Rooms that are open and have not been announced for this session yet.
 * `pending` means the member just turned the bell on; adopt the real
 * session start without announcing a second time.
 * The room the member is inside is left out of `next`, so leaving it can still alert.
 */
export function roomsJustOpened(
  previous: Map<string, string>,
  rooms: WatchedRoom[],
  skip?: string | null,
): { opened: WatchedRoom[]; next: Map<string, string> } {
  const skipKey = skip?.toLowerCase() ?? '';
  const next = new Map<string, string>();
  const opened: WatchedRoom[] = [];
  for (const room of rooms) {
    if (!room.notify || !room.open || !room.openedAt) continue;
    const key = room.nickname.toLowerCase();
    const prior = previous.get(key);
    if (key === skipKey) {
      if (prior) next.set(key, prior === 'pending' ? room.openedAt : prior);
      continue;
    }
    if (prior === 'pending') {
      next.set(key, room.openedAt);
      continue;
    }
    next.set(key, room.openedAt);
    if (prior !== room.openedAt) opened.push(room);
  }
  return { opened, next };
}
