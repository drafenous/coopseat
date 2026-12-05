'use client';

import { useRouter } from 'next/navigation';
import { partyPath, RoomAlerts } from '@coopseat/ui/rooms';
import type { Locale } from '@/i18n/config';

/** Live-room alerts on marketing pages, just under the site header. */
export function SiteRoomAlerts({ locale }: { locale: Locale }) {
  const router = useRouter();
  return (
    <RoomAlerts
      enabled
      top={76}
      onOpen={(nickname) => router.push(partyPath(nickname, locale))}
    />
  );
}
