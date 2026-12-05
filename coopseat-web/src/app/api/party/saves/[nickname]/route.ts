import { NextResponse } from 'next/server';
import { roomSaveSchema } from '@/lib/validation/party';
import { readJson, route } from '@/server/http';
import { upsertSave } from '@/server/party/saves';
import { NO_STORE, partyCaller } from '@/server/party/routes';

type Ctx = { params: Promise<{ nickname: string }> };

/** Sets favorite and live-alert flags for one room. Both off removes the row. */
export const PUT = route<Ctx>(async (req, ctx) => {
  const patch = await readJson(req, roomSaveSchema);
  const { viewer } = await partyCaller(req);
  const nickname = (await ctx.params).nickname;
  const save = await upsertSave(viewer.profileId, nickname, patch);
  return NextResponse.json({ save }, { headers: NO_STORE });
});
