import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LAYOUTS,
  ROOM_TOKEN_RETRY_MS,
  roomTokenRefreshDelay,
  type EndReason,
  type Layout,
  type Participant,
  type PendingUser,
  type RemovalReason,
  type Self,
  type ServerMessage,
} from '../party/protocol';
import { ApiError } from '../lib/api';
import { errorText } from '../lib/errors';
import {
  isLive,
  partyApi,
  type Access,
  type BanEntry,
  type LiveAccess,
  type RoomView,
} from '../lib/party/api';
import {
  coerceLayout,
  placeIntoSlot,
  removeFromGrid,
  reorderGridSlots,
  slotQuality,
  stageSlots,
  syncGridSlots,
  type SplitOrientation,
} from '../lib/party/layout';
import type { StreamSource } from '../lib/stream-source';
import { PARTY_LAYOUT_KEY } from '../lib/storage';
import type { EffectIndex, SmoothingLevel } from '../types';
import { useT } from '../i18n';
import { useChat } from './useChat';
import { useFilteredStream } from './useFilteredStream';
import { usePeerMesh } from './usePeerMesh';
import { useSignal } from './useSignal';
import { useStreamSource } from './useStreamSource';

export type PartyPhase =
  | 'loading'
  | 'gate'
  | 'connecting'
  | 'pending'
  | 'live'
  | 'ended'
  | 'removed'
  | 'error';
type Options = {
  nickname: string;
  enabled: boolean;
  setError(message: string): void;
  setNotice(message: string): void;
  /** Compat WebGL filters applied to the outbound + self-preview stream. */
  smoothing?: SmoothingLevel;
  effect?: EffectIndex;
  /** Keeps the Sala bans list in sync after a ban from the people tab. */
  onBansChange?(bans: BanEntry[]): void;
  /** Keeps the Sala lists in sync after a moderator or access change. */
  onRoomChange?(room: RoomView): void;
};

const OFFLINE_POLL_MS = 30_000;
type RefreshResult = 'renewed' | 'retry' | 'lost';
/** Server errors that mean our stream_start was refused. */
const STREAM_REFUSED = new Set([
  'owner_not_live',
  'stream_full',
  'stream_forbidden',
]);

function savedLayout(): Layout | null {
  try {
    const v = localStorage.getItem(PARTY_LAYOUT_KEY);
    if (v == null) return null;
    if ((LAYOUTS as readonly string[]).includes(v)) return v as Layout;
    // Legacy split/focus → stage
    if (v === 'split' || v === 'focus') return 'stage';
    return null;
  } catch {
    return null;
  }
}

/** Everything a Gaming-Party client needs: admission, the signaling socket, presence, chat, streams and moderation. */
export function useParty({
  nickname,
  enabled,
  setError,
  setNotice,
  smoothing = 0,
  effect = 0,
  onBansChange,
  onRoomChange,
}: Options) {
  const t = useT().party;
  const tRef = useRef(t);
  tRef.current = t;
  const onBansChangeRef = useRef(onBansChange);
  onBansChangeRef.current = onBansChange;
  const onRoomChangeRef = useRef(onRoomChange);
  onRoomChangeRef.current = onRoomChange;
  const [access, setAccessState] = useState<Access | null>(null);
  const accessRef = useRef<Access | null>(null);
  const [phase, setPhase] = useState<PartyPhase>('loading');
  const [failure, setFailure] = useState('');
  const [self, setSelf] = useState<Self | null>(null);
  const [peers, setPeers] = useState<Record<string, Participant>>({});
  const [pending, setPending] = useState<PendingUser[]>([]);
  const [requests, setRequests] = useState<PendingUser[]>([]);
  const [chatEnabled, setChatEnabled] = useState(true);
  const [requested, setRequested] = useState(false);
  const [endReason, setEndReason] = useState<EndReason | null>(null);
  const [removedReason, setRemovedReason] = useState<RemovalReason | null>(
    null,
  );
  const [endsAt, setEndsAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [layout, setLayoutState] = useState<Layout | null>(savedLayout);
  const [focus, setFocus] = useState<string | null>(null);
  const [gridSlots, setGridSlots] = useState<(string | null)[]>([]);
  const [splitOrientation, setSplitOrientation] =
    useState<SplitOrientation>('horizontal');
  const [stale, setStale] = useState(false);
  /** A stream_start waiting for this session's socket to be authenticated. */
  const [pendingStart, setPendingStart] = useState(false);
  const chat = useChat();
  /** Profile ids whose approve/deny request is already in flight. */
  const deciding = useRef(new Set<string>());
  const refreshFlight = useRef<Promise<RefreshResult> | null>(null);
  /** Set when a failed refresh already moved the phase (error or gate). */
  const refreshClosed = useRef(false);
  const renewRef = useRef<() => Promise<boolean>>(async () => false);
  const resetSessionRef = useRef<() => void>(() => {});
  const scheduleRefresh = useRef<(ms: number) => void>(() => {});

  const setAccess = useCallback((a: Access | null) => {
    accessRef.current = a;
    setAccessState(a);
  }, []);
  const live = access && isLive(access) ? access : null;
  const ownerId = access?.room.ownerId ?? '';
  const isOwner = Boolean(
    self?.role === 'owner' || (access?.state === 'offline' && access.isOwner),
  );

  const fail = useCallback(
    (e: unknown) => {
      setError(errorText(e));
    },
    [setError],
  );

  // ── admission ──

  const enter = useCallback(
    (a: Access) => {
      setAccess(a);
      if (isLive(a)) {
        setPhase((p) => (p === 'live' || p === 'pending' ? p : 'connecting'));
        setEndsAt(a.endsAt);
      } else setPhase('gate');
    },
    [setAccess],
  );

  const load = useCallback(
    async (body: { password?: string } = {}) => {
      if (!enabled) return;
      try {
        setFailure('');
        const joined = await partyApi.join(nickname, body);
        enter(joined);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'party_password_invalid')
          throw e;
        setFailure(errorText(e));
        setPhase('error');
      }
    },
    [enabled, nickname, enter],
  );

  useEffect(() => {
    setPhase('loading');
    void load();
  }, [load]);

  /**
   * Renews the room token for this session. `retry` keeps the current token and tries again soon;
   * a network failure must not wait out the rest of the token's life.
   */
  const refresh = useCallback(async (): Promise<RefreshResult> => {
    const existing = refreshFlight.current;
    if (existing) return existing;
    const flight = (async (): Promise<RefreshResult> => {
      refreshClosed.current = false;
      const a = accessRef.current;
      if (!a || !isLive(a)) return 'lost';
      try {
        const next = await partyApi.refresh(nickname, a.sessionId);
        if (isLive(next) && next.sessionId === a.sessionId) {
          setAccess(next);
          return 'renewed';
        }
        refreshClosed.current = true;
        enter(next);
        return 'lost';
      } catch (e) {
        if (
          e instanceof ApiError &&
          e.status >= 400 &&
          e.status < 500 &&
          e.status !== 408 &&
          e.status !== 429
        ) {
          refreshClosed.current = true;
          fail(e);
          setPhase('error');
          setFailure(errorText(e));
          return 'lost';
        }
        return 'retry';
      }
    })();
    refreshFlight.current = flight;
    try {
      return await flight;
    } finally {
      if (refreshFlight.current === flight) refreshFlight.current = null;
    }
  }, [nickname, enter, fail, setAccess]);

  // Offline rooms are re-checked now and then so viewers drop in when the owner goes live.
  useEffect(() => {
    if (phase !== 'gate' || access?.state !== 'offline' || access.isOwner)
      return;
    const id = setInterval(() => void load(), OFFLINE_POLL_MS);
    return () => clearInterval(id);
  }, [phase, access, load]);

  // ── signaling ──

  const tokenNow = useCallback(() => {
    const a = accessRef.current;
    return a && isLive(a) ? a.token : null;
  }, []);
  const signal = useSignal({
    url: live?.signalUrl ?? null,
    token: async () => tokenNow(),
    onMessage: (msg) => onMessageRef.current(msg),
    onInvalid: async () => {
      const ok = await renewRef.current();
      if (!ok) {
        resetSessionRef.current();
        if (!refreshClosed.current) {
          setRemovedReason((current) => current ?? 'token_expired');
          setPhase('removed');
        }
      }
      return ok;
    },
    onEnded: (reason) => {
      setEndReason(
        reason === 'owner_ended' ||
          reason === 'owner_timeout' ||
          reason === 'empty' ||
          reason === 'max_duration' ||
          reason === 'sanction' ||
          reason === 'operator'
          ? reason
          : 'empty',
      );
      setPhase('ended');
    },
  });
  const meshActive = phase === 'live' && Boolean(self);
  const mesh = usePeerMesh({
    selfId: self?.id ?? null,
    active: meshActive,
    token: tokenNow,
    send: signal.send,
  });
  // A source ending on its own (share stopped, capture stopped) must not end the session: the owner is
  // asked to pick a source again, members just stop.
  const stream = useStreamSource(() => {
    if (isOwner) setStale(true);
    else signal.send({ t: 'stream_stop' });
  });

  const resetSession = useCallback(() => {
    stream.stop();
    chat.reset();
    setPeers({});
    setPending([]);
    setRequests([]);
    setRequested(false);
    setSelf(null);
    setFocus(null);
    setGridSlots([]);
    setSplitOrientation('horizontal');
    setStale(false);
    setPendingStart(false);
  }, [stream, chat]);
  resetSessionRef.current = resetSession;

  /** Asks for a new room token and, when one arrives, authenticates the open socket again. */
  const renew = useCallback(async (): Promise<boolean> => {
    const result = await refresh();
    if (result === 'lost') return false;
    if (result === 'renewed') void signal.reauth();
    const a = accessRef.current;
    const due =
      result === 'renewed' && a && isLive(a)
        ? roomTokenRefreshDelay(a.expiresAt)
        : ROOM_TOKEN_RETRY_MS;
    scheduleRefresh.current(due > 0 ? due : ROOM_TOKEN_RETRY_MS);
    return true;
  }, [refresh, signal.reauth]);
  renewRef.current = renew;

  const onMessage = (msg: ServerMessage) => {
    mesh.handle(msg);
    switch (msg.t) {
      case 'welcome':
        setSelf(msg.you);
        setEndsAt(msg.session.endsAt);
        setChatEnabled(msg.chatEnabled);
        setPeers(Object.fromEntries(msg.peers.map((p) => [p.id, p])));
        chat.reset(msg.chat);
        setPending(msg.pending);
        setRequests(msg.requests);
        setPhase(msg.you.status === 'pending' ? 'pending' : 'live');
        {
          const serverStreaming = msg.peers.some(
            (p) => p.id === msg.you.id && p.streaming,
          );
          // Live on the server but nothing to send (page reloaded): members just stop; the owner is asked
          // to pick a source again, since stopping would end the session.
          if (serverStreaming && !stream.source) {
            if (msg.you.role === 'owner') setStale(true);
            else signal.send({ t: 'stream_stop' });
          }
          // Sending locally but the server forgot it (reconnected after the grace window): announce again.
          else if (
            !serverStreaming &&
            stream.source &&
            msg.you.status === 'admitted'
          )
            setPendingStart(true);
        }
        break;
      case 'presence':
        setPeers((x) => ({ ...x, [msg.peer.id]: msg.peer }));
        if (msg.peer.id === self?.id)
          setSelf((s) => s && { ...s, canStream: msg.peer.canStream });
        break;
      case 'left':
        setPeers((x) => {
          const n = { ...x };
          delete n[msg.id];
          return n;
        });
        break;
      case 'chat':
        chat.add(msg.msg, msg.msg.from === self?.id);
        break;
      case 'chat_deleted':
        chat.remove(msg.id);
        break;
      case 'pending':
        setPending((x) => [...x.filter((p) => p.id !== msg.user.id), msg.user]);
        break;
      case 'pending_removed':
        setPending((x) => x.filter((p) => p.id !== msg.id));
        break;
      case 'stream_request':
        setRequests((x) => [
          ...x.filter((p) => p.id !== msg.user.id),
          msg.user,
        ]);
        break;
      case 'stream_request_removed':
        setRequests((x) => x.filter((p) => p.id !== msg.id));
        break;
      case 'approved':
      case 'refresh_token':
        void renew();
        break;
      case 'stream_granted':
        setRequested(false);
        setNotice(tRef.current.granted);
        break;
      case 'stream_revoked':
        setRequested(false);
        stream.stop();
        setNotice(tRef.current.revoked);
        break;
      case 'removed':
        // The socket close renews the token and reconnects. Other removals are final.
        if (msg.reason === 'token_expired') break;
        resetSession();
        setRemovedReason(msg.reason);
        setPhase('removed');
        break;
      case 'session_end':
        resetSession();
        setEndReason(msg.reason);
        setPhase('ended');
        break;
      case 'error':
        if (STREAM_REFUSED.has(msg.code)) stream.stop();
        if (msg.code !== 'not_subscribed' && msg.code !== 'invalid_target')
          setError(
            tRef.current.errors[msg.code as keyof typeof t.errors] ??
              tRef.current.errors.generic,
          );
        break;
    }
  };
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  // Renew from the token's own expiry, not from a fixed interval. A late timer runs
  // immediately; a failed attempt retries in a few seconds instead of after another full window.
  useEffect(() => {
    const current = accessRef.current;
    if (!current || !isLive(current)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const arm = (ms: number) => {
      if (stopped) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        void renewRef.current();
      }, ms);
    };
    scheduleRefresh.current = arm;
    arm(roomTokenRefreshDelay(current.expiresAt));
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (scheduleRefresh.current === arm) scheduleRefresh.current = () => {};
    };
  }, [live?.sessionId]);

  // ── streams ──

  const selfPeer = self ? peers[self.id] : undefined;
  const streaming = Boolean(selfPeer?.streaming);
  const ownerLive = Boolean(peers[ownerId]?.streaming);
  const canStream = Boolean(
    self && !self.streamBlocked && (selfPeer?.canStream ?? self.canStream),
  );

  const capture = stream.source?.stream ?? null;
  const localStream = useFilteredStream(capture, smoothing, effect);
  useEffect(() => {
    if (meshActive) mesh.setCapture(capture);
  }, [meshActive, capture, mesh.setCapture]);
  useEffect(() => {
    if (meshActive) void mesh.setLocalStream(localStream);
  }, [meshActive, localStream, mesh.setLocalStream]);

  const startStreaming = useCallback(
    async (source: StreamSource) => {
      setBusy(true);
      try {
        const a = accessRef.current;
        const closed = !a || !isLive(a);
        if (closed) {
          const mayOpen = a?.state === 'offline' && (a.isOwner || a.canOpen);
          if (!mayOpen) {
            source.stop();
            return;
          }
          const next = await partyApi.startSession(nickname);
          enter(next);
          if (!isLive(next)) {
            source.stop();
            return;
          }
        }
        stream.use(source);
        setStale(false);
        // Not sent here: when this call just opened the session, its socket doesn't exist yet.
        setPendingStart(true);
      } catch (e) {
        source.stop();
        fail(e);
      } finally {
        setBusy(false);
      }
    },
    [nickname, enter, stream, fail],
  );

  useEffect(() => {
    if (!pendingStart || phase !== 'live' || !self || signal.status !== 'open')
      return;
    setPendingStart(false);
    if (!stream.source) return;
    mesh.resetOutgoing();
    signal.send({ t: 'stream_start' });
  }, [
    pendingStart,
    phase,
    self,
    signal.status,
    signal.send,
    stream.source,
    mesh.resetOutgoing,
  ]);

  /** Swaps what is being sent without stopping the stream (tracks are replaced on every link). */
  const switchSource = useCallback(
    (source: StreamSource) => {
      stream.use(source);
    },
    [stream],
  );

  const stopStreaming = useCallback(() => {
    signal.send({ t: 'stream_stop' });
    stream.stop();
  }, [signal, stream]);

  const requestStream = useCallback(() => {
    signal.send({ t: 'stream_request' });
    setRequested(true);
  }, [signal]);

  // ── layout and visibility ──

  const roomLayout = coerceLayout(access?.room.defaultLayout);
  const currentLayout = coerceLayout(layout ?? roomLayout);
  const setLayout = useCallback((l: Layout) => {
    const next = coerceLayout(l);
    setLayoutState(next);
    try {
      localStorage.setItem(PARTY_LAYOUT_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const streamers = useMemo(
    () =>
      Object.values(peers)
        .filter((p) => p.streaming)
        .map((p) => p.id),
    [peers],
  );
  useEffect(() => {
    setGridSlots((prev) => syncGridSlots(prev, streamers, ownerId));
  }, [streamers, ownerId]);
  const slots = useMemo(
    () => stageSlots(currentLayout, streamers, focus, ownerId, gridSlots),
    [currentLayout, streamers, focus, ownerId, gridSlots],
  );
  const hideFromGrid = useCallback((id: string) => {
    setGridSlots((prev) => removeFromGrid(prev, id));
  }, []);
  const showInGrid = useCallback(
    (id: string) => {
      setGridSlots((prev) => {
        if (prev.includes(id)) return prev;
        return syncGridSlots([...prev, id], streamers, ownerId);
      });
    },
    [streamers, ownerId],
  );
  const moveGridSlot = useCallback((fromIndex: number, toIndex: number) => {
    setGridSlots((prev) => reorderGridSlots(prev, fromIndex, toIndex));
  }, []);
  const dropIntoGrid = useCallback((sourceId: string, toIndex: number) => {
    setGridSlots((prev) => placeIntoSlot(prev, sourceId, toIndex));
  }, []);
  const toggleGridMember = useCallback(
    (id: string) => {
      setGridSlots((prev) => {
        if (prev.includes(id)) return removeFromGrid(prev, id);
        return syncGridSlots([...prev, id], streamers, ownerId);
      });
    },
    [streamers, ownerId],
  );
  useEffect(() => {
    if (!meshActive || !self) return;
    const wanted = slotQuality(currentLayout, slots);
    delete wanted[self.id];
    mesh.applyVisibility(wanted);
  }, [meshActive, self, currentLayout, slots, mesh.applyVisibility]);

  // ── moderation ──

  const perms = self?.mod ?? null;
  const act = useCallback(
    async (fn: () => Promise<unknown>, done?: string) => {
      try {
        await fn();
        if (done) setNotice(done);
      } catch (e) {
        fail(e);
      }
    },
    [fail, setNotice],
  );
  const moderation = {
    approve: (id: string, ok: boolean) => {
      if (deciding.current.has(id)) return;
      deciding.current.add(id);
      let removed: PendingUser | undefined;
      setPending((list) => {
        removed = list.find((p) => p.id === id);
        return list.filter((p) => p.id !== id);
      });
      return act(async () => {
        try {
          await partyApi.approve(nickname, id, ok);
        } catch (e) {
          if (removed) {
            const person = removed;
            setPending((list) =>
              list.some((p) => p.id === person.id) ? list : [...list, person],
            );
          }
          throw e;
        } finally {
          deciding.current.delete(id);
        }
      });
    },
    grant: (id: string) => signal.send({ t: 'stream_grant', to: id }),
    revoke: (id: string) => signal.send({ t: 'stream_revoke', to: id }),
    kill: (id: string) => signal.send({ t: 'stream_kill', to: id }),
    kick: (id: string) => signal.send({ t: 'kick', to: id }),
    ban: (id: string, hours?: number) =>
      act(async () => {
        const r = await partyApi.ban(nickname, id, hours ? { hours } : {});
        onBansChangeRef.current?.(r.bans);
      }, tRef.current.banned),
    deleteMessage: (id: string) => signal.send({ t: 'chat_delete', id }),
    appointModerator: (nickname: string) =>
      act(async () => {
        onRoomChangeRef.current?.(
          await partyApi.addModerator({ nickname }),
        );
      }),
    dismissModerator: (id: string) =>
      act(async () => {
        onRoomChangeRef.current?.(await partyApi.removeModerator(id));
      }),
    grantAccess: (nickname: string) =>
      act(async () => {
        onRoomChangeRef.current?.(await partyApi.allow(nickname, false));
      }),
    revokeAccess: (id: string) =>
      act(async () => {
        onRoomChangeRef.current?.(await partyApi.disallow(id));
      }),
  };

  const sendChat = useCallback(
    (text: string) => signal.send({ t: 'chat', text }),
    [signal],
  );
  const endSession = useCallback(async () => {
    signal.send({ t: 'end' });
    stream.stop();
    await partyApi.endSession().catch(fail);
  }, [signal, stream, fail]);
  const leave = useCallback(() => {
    resetSession();
    setAccess(null);
    setPhase('loading');
  }, [resetSession, setAccess]);
  const rejoin = useCallback(() => {
    setEndReason(null);
    setRemovedReason(null);
    setPhase('loading');
    void load();
  }, [load]);

  return {
    nickname,
    phase,
    failure,
    access,
    live: live as LiveAccess | null,
    self,
    peers,
    pending,
    requests,
    chat,
    chatEnabled,
    endsAt,
    isOwner,
    ownerId,
    ownerLive,
    streaming,
    canStream,
    requested,
    busy,
    perms,
    stale,
    signalStatus: signal.status,
    endReason,
    removedReason,
    layout: currentLayout,
    setLayout,
    focus,
    setFocus,
    splitOrientation,
    setSplitOrientation,
    hideFromGrid,
    showInGrid,
    toggleGridMember,
    moveGridSlot,
    dropIntoGrid,
    slots,
    source: stream.source,
    /** Capture, or the filtered picture while the page is visible. Hidden pages get the capture: the canvas frame callback stops in the background. */
    localStream,
    remoteStreams: mesh.streams,
    links: mesh.links,
    metrics: mesh.metrics,
    outbound: mesh.outbound,
    join: load,
    rejoin,
    leave,
    startStreaming,
    switchSource,
    stopStreaming,
    requestStream,
    sendChat,
    endSession,
    moderation,
  };
}

export type Party = ReturnType<typeof useParty>;
