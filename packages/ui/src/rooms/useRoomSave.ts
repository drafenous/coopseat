'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomListing } from '../party/room-query';
import { accountSend } from './client';

export type RoomSave = {
  favorite: boolean;
  notify: boolean;
  openedAt: string | null;
  room: RoomListing;
};

const empty = { favorite: false, notify: false };

/** Favorite and live-alert flags for the room the member is in. */
export function useRoomSave(nickname: string | null, enabled: boolean) {
  const [flags, setFlags] = useState(empty);
  const flagsRef = useRef(flags);
  useEffect(() => {
    flagsRef.current = flags;
  }, [flags]);

  useEffect(() => {
    if (!enabled || !nickname) {
      setFlags(empty);
      return;
    }
    let cancel = false;
    const nick = nickname.toLowerCase();
    accountSend<{ saves: RoomSave[] }>('/api/party/saves')
      .then((data) => {
        if (cancel) return;
        const row = data.saves.find(
          (save) => save.room.nickname.toLowerCase() === nick,
        );
        setFlags(
          row
            ? { favorite: row.favorite, notify: row.notify }
            : empty,
        );
      })
      .catch(() => {
        if (!cancel) setFlags(empty);
      });
    return () => {
      cancel = true;
    };
  }, [enabled, nickname]);

  const update = useCallback(
    async (patch: { favorite?: boolean; notify?: boolean }) => {
      if (!nickname) return;
      const previous = flagsRef.current;
      const optimistic = { ...previous, ...patch };
      flagsRef.current = optimistic;
      setFlags(optimistic);
      try {
        const data = await accountSend<{ save: RoomSave | null }>(
          `/api/party/saves/${encodeURIComponent(nickname)}`,
          { method: 'PUT', body: patch },
        );
        setFlags(
          data.save
            ? { favorite: data.save.favorite, notify: data.save.notify }
            : empty,
        );
      } catch (error) {
        flagsRef.current = previous;
        setFlags(previous);
        throw error;
      }
    },
    [nickname],
  );

  return { ...flags, update };
}
