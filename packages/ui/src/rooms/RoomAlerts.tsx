'use client';

import { useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { getT, useT } from '../i18n';
import { ApiError } from '../lib/api';
import { bridge } from '../platform';
import { Toast } from '../components/molecules';
import { accountSend } from './client';
import { ensureRoomPush, roomPushReady } from './push';
import type { RoomSave } from './useRoomSave';
import { roomsJustOpened, type WatchedRoom } from './watch';

const POLL_MS = 30_000;
const SEEN_KEY = 'coopseat.room-alerts';

function readSeen(): Map<string, string> {
  try {
    const raw = sessionStorage.getItem(SEEN_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as Record<string, string>;
    return new Map(Object.entries(parsed));
  } catch {
    return new Map();
  }
}

function writeSeen(seen: Map<string, string>) {
  try {
    const stored: Record<string, string> = {};
    for (const [key, value] of seen) stored[key] = value;
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(stored));
  } catch {
    // Private mode can reject storage. The toast still shows for this page.
  }
}

const listeners = new Set<(room: WatchedRoom) => void>();

/** Shows the live-room toast now. The poll will not repeat it for this session. */
export function announceOpenRoom(room: WatchedRoom) {
  const key = room.nickname.toLowerCase();
  const seen = readSeen();
  if (!seen.has(key)) seen.set(key, 'pending');
  writeSeen(seen);
  for (const listener of listeners) listener(room);
}

type Props = {
  enabled: boolean;
  /** Room the member is already in. That one does not alert. */
  here?: string | null;
  onOpen(nickname: string): void;
  /** Pixels from the top of the viewport, just under the header. */
  top?: number;
};

function watched(save: RoomSave): WatchedRoom {
  return {
    nickname: save.room.nickname,
    notify: save.notify,
    open: save.room.open,
    openedAt: save.openedAt,
  };
}

function nativeAlert(room: WatchedRoom, title: string, body: string, onOpen: (nickname: string) => void) {
  if (roomPushReady()) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted')
    return;
  const notice = new Notification(title, { body, tag: room.nickname });
  notice.onclick = () => {
    void bridge()?.window('show');
    window.focus();
    onOpen(room.nickname);
    notice.close();
  };
}

/** Polls saved rooms and tells the member when one opens. */
export function RoomAlerts({ enabled, here, onOpen, top = 80 }: Props) {
  const t = useT().party.alerts;
  const [open, setOpen] = useState<WatchedRoom[]>([]);
  const hereRef = useRef(here);
  const onOpenRef = useRef(onOpen);
  hereRef.current = here;
  onOpenRef.current = onOpen;

  useEffect(() => {
    const show = (room: WatchedRoom) => {
      const key = room.nickname.toLowerCase();
      setOpen((list) =>
        [room, ...list.filter((item) => item.nickname.toLowerCase() !== key)].slice(0, 4),
      );
      const alerts = getT().party.alerts;
      nativeAlert(room, alerts.title(room.nickname), alerts.body, (nickname) =>
        onOpenRef.current(nickname),
      );
    };
    listeners.add(show);
    return () => {
      listeners.delete(show);
    };
  }, []);

  useEffect(() => {
    if (!enabled || bridge()) return;
    void ensureRoomPush();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancel = false;
    let busy = false;
    let timer = 0;
    const tick = () => {
      if (busy) return;
      busy = true;
      accountSend<{ saves: RoomSave[] }>('/api/party/saves')
        .then((data) => {
          if (cancel) return;
          const result = roomsJustOpened(
            readSeen(),
            data.saves.map(watched),
            hereRef.current,
          );
          const latest = readSeen();
          for (const [key, value] of latest) {
            if (value === 'pending' && !result.next.has(key)) result.next.set(key, value);
          }
          writeSeen(result.next);
          if (result.opened.length === 0) return;
          const alerts = getT().party.alerts;
          setOpen((list) => [...result.opened, ...list].slice(0, 4));
          for (const room of result.opened) {
            nativeAlert(room, alerts.title(room.nickname), alerts.body, (nickname) =>
              onOpenRef.current(nickname),
            );
          }
        })
        .catch((error) => {
          if (
            error instanceof ApiError &&
            (error.status === 401 || error.status === 403)
          ) {
            cancel = true;
            window.clearInterval(timer);
          }
        })
        .finally(() => {
          busy = false;
        });
    };
    tick();
    timer = window.setInterval(tick, POLL_MS);
    return () => {
      cancel = true;
      window.clearInterval(timer);
    };
  }, [enabled]);

  if (open.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed right-[clamp(16px,2.5vw,48px)] z-[35] flex w-[min(420px,calc(100vw-32px))] flex-col items-end gap-2.5"
      style={{ top }}
    >
      {open.map((room) => (
        <Toast
          key={`${room.nickname}:${room.openedAt}`}
          role="status"
          icon={<Radio size={16} />}
          onClose={() =>
            setOpen((list) => list.filter((item) => item.nickname !== room.nickname))
          }
        >
          {t.title(room.nickname)}
          <span className="mt-0.5 block text-[12px] text-[#93b3a5]">{t.body}</span>
          <span className="mt-2.5 flex">
            <button
              type="button"
              className="rounded-md border border-accent bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-ink hover:brightness-110"
              onClick={() => {
                onOpen(room.nickname);
                setOpen((list) =>
                  list.filter((item) => item.nickname !== room.nickname),
                );
              }}
            >
              {t.open}
            </button>
          </span>
        </Toast>
      ))}
    </div>
  );
}
