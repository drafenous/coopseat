'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, ListFilter, ListX, Loader2 } from 'lucide-react';
import { I18nProvider, useT, type UiLocale } from '../i18n';
import { ApiError } from '../lib/api';
import type { RoomListing } from '../party/room-query';
import { accountSend, publicGet } from './client';
import { MultiSelect } from './MultiSelect';
import { downloadPath, partyPath } from './paths';
import { RoomCard } from './RoomCard';
import type { RoomSave } from './useRoomSave';

type Relation = 'moderator' | 'access';

type Props = {
  locale?: UiLocale;
  onOpenRoom?: (nickname: string) => void;
  partyHref?: (nickname: string) => string;
  downloadHref?: string;
  onBack?: () => void;
  onSignIn?: () => void;
  signInHref?: string;
};

export function RoomDirectory(props: Props) {
  const { locale, partyHref, downloadHref, ...rest } = props;
  const body = (
    <Directory
      {...rest}
      partyHref={
        partyHref ??
        (locale && !rest.onOpenRoom
          ? (nickname) => partyPath(nickname, locale)
          : undefined)
      }
      downloadHref={
        downloadHref ??
        (locale && !rest.onOpenRoom ? downloadPath(locale) : undefined)
      }
    />
  );
  return locale ? <I18nProvider locale={locale}>{body}</I18nProvider> : body;
}

function Directory({
  onOpenRoom,
  partyHref,
  downloadHref,
  onBack,
  onSignIn,
  signInHref,
}: Omit<Props, 'locale'>) {
  const t = useT().directory;
  const [status, setStatus] = useState<Array<'open' | 'closed'>>(['open']);
  const [password, setPassword] = useState<Array<'yes' | 'no'>>([]);
  const [visibility, setVisibility] = useState<
    Array<'protected' | 'private' | 'public'>
  >([]);
  const [relation, setRelation] = useState<Relation[]>([]);
  const [favorites, setFavorites] = useState<RoomListing[]>([]);
  const [page, setPage] = useState(1);
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error' | 'auth'>(
    'loading',
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const filtersRef = useRef<HTMLDivElement>(null);
  const narrowed =
    status.length !== 1 ||
    status[0] !== 'open' ||
    password.length === 1 ||
    (visibility.length > 0 && visibility.length < 3) ||
    relation.length > 0;

  useEffect(() => {
    let cancel = false;
    setPhase('loading');
    const query = directoryQuery(page, status, password, visibility, relation);
    const load =
      relation.length > 0
        ? accountSend<{
            rooms: RoomListing[];
            total: number;
            page: number;
            pageSize: number;
          }>(query)
        : publicGet<{
            rooms: RoomListing[];
            total: number;
            page: number;
            pageSize: number;
          }>(query);
    load
      .then((data) => {
        if (cancel) return;
        setRooms(data.rooms);
        setTotal(data.total);
        setPageSize(data.pageSize);
        setPhase('ready');
      })
      .catch((error) => {
        if (cancel) return;
        setPhase(
          error instanceof ApiError && error.status === 401 ? 'auth' : 'error',
        );
      });
    return () => {
      cancel = true;
    };
  }, [status, password, visibility, relation, page]);

  useEffect(() => {
    let cancel = false;
    accountSend<{ saves: RoomSave[] }>('/api/party/saves?detail=1')
      .then((data) => {
        if (cancel) return;
        setFavorites(
          data.saves
            .filter((save) => save.favorite)
            .map((save) => save.room)
            .sort((a, b) => {
              if (a.open !== b.open) return a.open ? -1 : 1;
              return a.nickname.localeCompare(b.nickname);
            }),
        );
      })
      .catch(() => {
        if (!cancel) setFavorites([]);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!filtersOpen) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || filtersRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('[role="listbox"]')) return;
      setFiltersOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [filtersOpen]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const hrefFor = (nickname: string) =>
    partyHref?.(nickname) ?? (onOpenRoom ? undefined : partyPath(nickname));
  const favoriteNicks = new Set(
    favorites.map((room) => room.nickname.toLowerCase()),
  );
  const listed = rooms.filter(
    (room) => !favoriteNicks.has(room.nickname.toLowerCase()),
  );
  const card = (room: RoomListing, live: boolean) => (
    <RoomCard
      layout="row"
      room={room}
      showLive={live}
      partyHref={onOpenRoom ? undefined : hrefFor(room.nickname)}
      onEnter={onOpenRoom ? () => onOpenRoom(room.nickname) : undefined}
      downloadHref={downloadHref}
    />
  );

  return (
    <section className="flex min-h-[420px] flex-1 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {onBack && (
            <button
              type="button"
              className="mb-3 text-[13px] font-semibold text-muted hover:text-strong"
              onClick={onBack}
            >
              {t.back}
            </button>
          )}
          <h1 className="text-3xl font-bold tracking-[-0.04em] text-strong">
            {t.title}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">{t.intro}</p>
        </div>
        <div ref={filtersRef} className="relative">
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls={filtersId}
            onClick={() => setFiltersOpen((open) => !open)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong px-3 text-[13px] font-semibold text-[#d4dee8] hover:bg-white/5"
          >
            <ListFilter size={15} />
            {t.filter}
            {narrowed && (
              <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            )}
          </button>
          {filtersOpen && (
            <div
              id={filtersId}
              className="absolute top-[calc(100%+8px)] right-0 z-30 flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 shadow-[0_16px_40px_#000000a0]"
            >
              <MultiSelect
                label={t.filters}
                placeholder={t.all}
                options={[
                  { value: 'open', label: t.open },
                  { value: 'closed', label: t.closed },
                ]}
                value={status}
                onChange={(next) => {
                  setStatus(next);
                  setPage(1);
                }}
              />
              <MultiSelect
                label={t.passwordFilter}
                placeholder={t.passwordAny}
                options={[
                  { value: 'yes', label: t.passwordYes },
                  { value: 'no', label: t.passwordNo },
                ]}
                value={password}
                onChange={(next) => {
                  setPassword(next);
                  setPage(1);
                }}
              />
              <MultiSelect
                label={t.visibilityFilter}
                placeholder={t.visibilityAny}
                options={[
                  { value: 'protected', label: t.visibilityProtected },
                  { value: 'private', label: t.visibilityPrivate },
                  { value: 'public', label: t.visibilityPublic },
                ]}
                value={visibility}
                onChange={(next) => {
                  setVisibility(next);
                  setPage(1);
                }}
              />
              <MultiSelect
                label={t.relation}
                placeholder={t.relationAny}
                options={[
                  { value: 'moderator', label: t.relationModerator },
                  { value: 'access', label: t.relationAccess },
                ]}
                value={relation}
                onChange={(next) => {
                  setRelation(next);
                  setPage(1);
                }}
              />
            </div>
          )}
        </div>
      </div>
      {phase === 'loading' && (
        <DirectoryNotice
          icon={
            <Loader2
              size={26}
              className="animate-spin motion-reduce:animate-none"
            />
          }
          title={t.loading}
          status
        />
      )}
      {phase === 'error' && (
        <DirectoryNotice
          icon={<CircleAlert size={26} className="text-danger" />}
          title={t.error}
          alert
        />
      )}
      {phase === 'auth' && (
        <DirectoryNotice
          icon={<CircleAlert size={26} />}
          title={t.signInToFilter}
          alert
        >
          {onSignIn ? (
            <button
              type="button"
              className="mt-4 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-ink"
              onClick={onSignIn}
            >
              {t.signIn}
            </button>
          ) : (
            signInHref && (
              <a
                className="mt-4 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-ink"
                href={signInHref}
              >
                {t.signIn}
              </a>
            )
          )}
        </DirectoryNotice>
      )}
      {phase === 'ready' && listed.length === 0 && favorites.length === 0 && (
        <DirectoryNotice
          icon={<ListX size={26} />}
          title={t.empty}
          hint={t.emptyHint}
        />
      )}
      {favorites.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">
            {t.favorites}
          </h2>
          <ul className="divide-y divide-line-soft overflow-hidden rounded-xl border border-line bg-surface">
            {favorites.map((room) => (
              <li key={room.nickname}>{card(room, !room.listed)}</li>
            ))}
          </ul>
        </section>
      )}
      {phase === 'ready' && listed.length > 0 && (
        <ul
          className={`${favorites.length > 0 ? 'mt-6' : 'mt-8'} divide-y divide-line-soft overflow-hidden rounded-xl border border-line bg-surface`}
        >
          {listed.map((room) => (
            <li key={room.nickname}>{card(room, !room.listed)}</li>
          ))}
        </ul>
      )}
      {phase === 'ready' && total > pageSize && (
        <nav
          aria-label={t.pages}
          className="mt-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-muted">{t.pageLabel(page, pageCount)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-lg border border-line-strong px-3 py-1.5 text-[13px] font-semibold text-[#d4dee8] hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              {t.previous}
            </button>
            <button
              type="button"
              className="rounded-lg border border-line-strong px-3 py-1.5 text-[13px] font-semibold text-[#d4dee8] hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40"
              disabled={page >= pageCount}
              onClick={() => setPage((current) => current + 1)}
            >
              {t.next}
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}

function DirectoryNotice({
  icon,
  title,
  hint,
  status,
  alert,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  status?: boolean;
  alert?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center"
      role={alert ? 'alert' : status ? 'status' : undefined}
    >
      <div className="mb-4 flex size-16 items-center justify-center rounded-2xl border border-line bg-surface text-muted">
        {icon}
      </div>
      <p className="text-[16px] font-semibold text-strong">{title}</p>
      {hint && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}

function directoryQuery(
  page: number,
  status: Array<'open' | 'closed'>,
  password: Array<'yes' | 'no'>,
  visibility: Array<'protected' | 'private' | 'public'>,
  relation: Relation[],
) {
  const params = new URLSearchParams({
    page: String(page),
    status: status.length === 1 ? status[0] : 'all',
  });
  if (password.length === 1) params.set('password', password[0]);
  if (visibility.length > 0 && visibility.length < 3)
    for (const item of visibility) params.append('visibility', item);
  for (const item of relation) params.append('relation', item);
  return `/api/party/rooms?${params}`;
}
