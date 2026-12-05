import { NextResponse } from 'next/server';
import { ApiError, route } from '@/server/http';
import { assertNotSuspended } from '@/server/party/sanctions';
import { listSaves } from '@/server/party/saves';
import { NO_STORE } from '@/server/party/routes';
import { getAuth } from '@/server/session';

/** Rooms this member favorited or asked to be told about. `detail=1` adds occupancy. */
export const GET = route(async (req) => {
  const session = await getAuth(req);
  if (!session) throw new ApiError(401, 'unauthenticated');
  await assertNotSuspended(session.claims.sub);
  const detail = new URL(req.url).searchParams.get('detail') === '1';
  return NextResponse.json(
    { saves: await listSaves(session.claims.sub, { detail }) },
    { headers: NO_STORE },
  );
});
