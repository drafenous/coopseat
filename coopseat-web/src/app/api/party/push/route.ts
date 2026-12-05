import { NextResponse } from 'next/server';
import { pushEndpointSchema, pushSubscriptionSchema } from '@/lib/validation/party';
import { env } from '@/server/env';
import { readJson, route } from '@/server/http';
import { deletePushSubscription, savePushSubscription } from '@/server/party/push';
import { NO_STORE, partyCaller } from '@/server/party/routes';

/** Public VAPID key. Empty when push is not configured. */
export const GET = route(async (req) => {
  await partyCaller(req, 'party_directory');
  return NextResponse.json(
    { publicKey: env.vapidPublicKey || null },
    { headers: NO_STORE },
  );
});

/** Remembers this browser so a room opening can wake it while the tab is closed. */
export const PUT = route(async (req) => {
  const body = await readJson(req, pushSubscriptionSchema);
  const { viewer } = await partyCaller(req);
  await savePushSubscription(viewer.profileId, body);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
});

export const DELETE = route(async (req) => {
  const body = await readJson(req, pushEndpointSchema);
  const { viewer } = await partyCaller(req);
  await deletePushSubscription(viewer.profileId, body.endpoint);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
});
