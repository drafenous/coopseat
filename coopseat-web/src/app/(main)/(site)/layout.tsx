import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteRoomAlerts } from '@/components/site/SiteRoomAlerts';
import { getLocale } from '@/i18n/server';

export default async function SiteLayout({ children }: LayoutProps<'/'>) {
  const locale = await getLocale();
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <SiteRoomAlerts locale={locale} />
      <main className="flex flex-1 flex-col">{children}</main>
      <SiteFooter />
    </div>
  );
}
