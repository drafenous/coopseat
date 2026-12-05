import { describe, expect, it } from 'vitest';
import { roomsJustOpened, type WatchedRoom } from '../../packages/ui/src/rooms/watch';

const room = (patch: Partial<WatchedRoom> = {}): WatchedRoom => ({
  nickname: 'Host',
  notify: true,
  open: true,
  openedAt: '2026-12-05T00:00:00.000Z',
  ...patch,
});

describe('roomsJustOpened', () => {
  it('alerts the first time a watched room is open, then only on a new session', () => {
    const first = roomsJustOpened(new Map(), [room()]);
    expect(first.opened.map((item) => item.nickname)).toEqual(['Host']);
    expect(first.next.get('host')).toBe('2026-12-05T00:00:00.000Z');

    const same = roomsJustOpened(first.next, [room()]);
    expect(same.opened).toEqual([]);

    const closed = roomsJustOpened(same.next, [room({ open: false, openedAt: null })]);
    expect(closed.opened).toEqual([]);
    expect(closed.next.has('host')).toBe(false);

    const again = roomsJustOpened(closed.next, [
      room({ openedAt: '2026-12-05T01:00:00.000Z' }),
    ]);
    expect(again.opened.map((item) => item.nickname)).toEqual(['Host']);
  });

  it('stays quiet inside the room, then alerts after the member leaves', () => {
    const inside = roomsJustOpened(new Map(), [room()], 'Host');
    expect(inside.opened).toEqual([]);
    expect(inside.next.has('host')).toBe(false);

    const left = roomsJustOpened(inside.next, [room()]);
    expect(left.opened.map((item) => item.nickname)).toEqual(['Host']);
  });

  it('adopts a bell that was just turned on without announcing twice', () => {
    const pending = new Map([['host', 'pending']]);
    const adopted = roomsJustOpened(pending, [room()]);
    expect(adopted.opened).toEqual([]);
    expect(adopted.next.get('host')).toBe('2026-12-05T00:00:00.000Z');
  });

  it('ignores alerts that are off', () => {
    const next = roomsJustOpened(new Map(), [
      room({ nickname: 'Other', notify: false, openedAt: 'later' }),
    ]);
    expect(next.opened).toEqual([]);
    expect(next.next.has('other')).toBe(false);
  });
});
