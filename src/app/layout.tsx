import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { appearanceScript, paletteStyles } from '@/app/settings/appearance';
import { localeCookie, resolveLocale, translator } from '@/shared/i18n/config.mjs';
import { Toaster } from 'sonner';
import { LocaleProvider } from './i18n/LocaleProvider';

import { WorkbenchViewport } from './workspaces/WorkbenchViewport';
import { SettingsDialog } from './settings/components/SettingsDialog';

import './globals.css';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export async function generateMetadata(): Promise<Metadata> {
  const t = translator(resolveLocale((await cookies()).get(localeCookie)?.value));
  return {
    title: 'hxaxd-research', description: t('app.description'),
    appleWebApp: { capable: true, title: 'hxaxd-research', statusBarStyle: 'default' },
  };
}
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = resolveLocale((await cookies()).get(localeCookie)?.value);
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <style>{paletteStyles}</style>
        <script
          dangerouslySetInnerHTML={{
            __html: appearanceScript,
          }}
        />
      </head>
      <body>
        <LocaleProvider locale={locale}>
          <WorkbenchViewport><SettingsDialog>{children}</SettingsDialog></WorkbenchViewport>
        </LocaleProvider>
        <Toaster position="bottom-center" closeButton duration={3500} toastOptions={{ className: 'app-toast' }} />
      </body>
    </html>
  );
}
