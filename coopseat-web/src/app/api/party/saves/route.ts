import { NextResponse } from 'next/server';
import { route } from '@/server/http';
import { listSaves } from '@/server/party/saves';
import { NO_STORE, partyCaller } from '@/server/party/routes';

/** Rooms this member favorited or asked to be told about. */
export const GET = route(async (req) => {
  const { viewer } = await partyCaller(req, 'party_directory');
  return NextResponse.json(
    { saves: await listSaves(viewer.profileId) },
    { headers: NO_STORE },
  );
});
